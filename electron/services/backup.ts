import { app, dialog, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { closeDb, getDb, getDbPath } from '../database';

/**
 * Backup service cho gocnho.
 *
 *  - Backup file: %APPDATA%/gocnho/backups/gocnho-yyyyMMdd-HHmm.db
 *  - Auto daily 03:00 (1 backup/ngày)
 *  - Retention:
 *      • 7 bản gần nhất (bất kể ngày)
 *      • + 1 bản đầu tiên mỗi tháng (giữ 6 tháng)
 *  - Restore: copy file đè gocnho.db rồi restart
 */

const BACKUP_FILENAME_RE = /^gocnho-(\d{8})-(\d{4})\.db$/;

interface BackupFileInfo {
   name: string;
   path: string;
   size: number;
   /** ISO local string: YYYY-MM-DD HH:MM */
   timestamp: string;
   /** YYYY-MM-DD */
   date: string;
   /** YYYY-MM */
   month: string;
}

function pad2(n: number): string {
   return String(n).padStart(2, '0');
}

function getBackupDir(): string {
   const dir = path.join(app.getPath('userData'), 'backups');
   if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
   return dir;
}

function parseFilename(name: string): BackupFileInfo | null {
   const m = name.match(BACKUP_FILENAME_RE);
   if (!m) return null;
   const dateStr = m[1]; // yyyyMMdd
   const timeStr = m[2]; // HHmm
   const date = `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`;
   const time = `${timeStr.slice(0, 2)}:${timeStr.slice(2, 4)}`;
   const full = path.join(getBackupDir(), name);
   let size = 0;
   try {
      size = fs.statSync(full).size;
   } catch {
      // ignore
   }
   return {
      name,
      path: full,
      size,
      timestamp: `${date} ${time}`,
      date,
      month: date.slice(0, 7),
   };
}

export function listBackups(): BackupFileInfo[] {
   const dir = getBackupDir();
   const items: BackupFileInfo[] = [];
   for (const name of fs.readdirSync(dir)) {
      const info = parseFilename(name);
      if (info) items.push(info);
   }
   // newest first
   items.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
   return items;
}

/** Áp retention theo SPEC 7.1. */
function applyRetention(): { deleted: string[] } {
   const all = listBackups();
   if (all.length <= 7) return { deleted: [] };

   const keep = new Set<string>();
   for (const f of all.slice(0, 7)) keep.add(f.name);

   // Monthly anchors: trong mỗi tháng, GIỮ bản đầu tiên trong tháng đó
   const byMonth = new Map<string, BackupFileInfo>();
   for (const f of all) {
      const existing = byMonth.get(f.month);
      if (!existing || f.timestamp < existing.timestamp) {
         byMonth.set(f.month, f);
      }
   }

   const monthsDesc = [...byMonth.keys()].sort().reverse();
   for (const m of monthsDesc.slice(0, 6)) {
      const f = byMonth.get(m);
      if (f) keep.add(f.name);
   }

   const deleted: string[] = [];
   for (const f of all) {
      if (!keep.has(f.name)) {
         try {
            fs.unlinkSync(f.path);
            deleted.push(f.name);
         } catch (err) {
            console.warn('[backup] Không xóa được', f.name, err);
         }
      }
   }
   return { deleted };
}

function buildBackupName(now: Date = new Date()): string {
   return (
      `gocnho-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}` +
      `-${pad2(now.getHours())}${pad2(now.getMinutes())}.db`
   );
}

/**
 * Tạo backup ngay. Sau khi backup xong, apply retention.
 * @param trigger 'manual' | 'auto' (chỉ để log)
 */
export async function backupNow(
   trigger: 'manual' | 'auto' = 'manual'
): Promise<{ success: boolean; filename?: string; error?: string; retention?: { deleted: string[] } }> {
   try {
      const filename = buildBackupName();
      const target = path.join(getBackupDir(), filename);
      const db = getDb();
      // better-sqlite3 backup() — chạy non-blocking ở native side
      await db.backup(target);
      const retention = applyRetention();
      console.log(`[backup] ${trigger} → ${filename} (deleted ${retention.deleted.length} cũ)`);
      return { success: true, filename, retention };
   } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[backup] Lỗi:', msg);
      return { success: false, error: msg };
   }
}

// ============ Auto scheduler ============

let timer: NodeJS.Timeout | null = null;
const CHECK_INTERVAL_MS = 30 * 60 * 1000; // 30 phút
const BACKUP_HOUR = 3; // 03:00

async function tickAutoBackup() {
   try {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
      const all = listBackups();
      const haveTodayAuto = all.some((b) => b.date === todayStr);

      if (now.getHours() >= BACKUP_HOUR && !haveTodayAuto) {
         await backupNow('auto');
      }
   } catch (err) {
      console.warn('[backup] tick failed:', err);
   }
}

export function startAutoBackup() {
   if (timer) return;
   // Chạy check lần đầu sau 5 giây (cho app stabilize), rồi mỗi 30 phút
   setTimeout(() => {
      void tickAutoBackup();
   }, 5000);
   timer = setInterval(() => {
      void tickAutoBackup();
   }, CHECK_INTERVAL_MS);
   console.log('[backup] Auto scheduler started.');
}

export function stopAutoBackup() {
   if (timer) {
      clearInterval(timer);
      timer = null;
   }
}

// ============ Restore + folder ops ============

export async function pickAndRestore(): Promise<{
   success?: boolean;
   canceled?: boolean;
   error?: string;
}> {
   const dir = getBackupDir();
   const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Chọn file backup .db để restore',
      defaultPath: fs.existsSync(dir) ? dir : undefined,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
      properties: ['openFile'],
   });
   if (canceled || !filePaths[0]) return { canceled: true };

   try {
      const src = filePaths[0];
      await fs.promises.access(src, fs.constants.R_OK);

      // Backup an toàn file hiện tại trước khi đè
      const safetyName = `pre-restore-${Date.now()}.db`;
      const safetyPath = path.join(getBackupDir(), safetyName);
      try {
         const db = getDb();
         await db.backup(safetyPath);
      } catch (err) {
         console.warn('[restore] Pre-restore backup failed, vẫn tiếp tục:', err);
      }

      // Đóng DB rồi copy file đè
      closeDb();
      await fs.promises.copyFile(src, getDbPath());

      // Restart app
      app.relaunch();
      app.exit(0);
      return { success: true };
   } catch (err) {
      return {
         success: false,
         error: err instanceof Error ? err.message : String(err),
      };
   }
}

export function openBackupFolder(): { success: boolean; error?: string } {
   try {
      const dir = getBackupDir();
      void shell.openPath(dir);
      return { success: true };
   } catch (err) {
      return {
         success: false,
         error: err instanceof Error ? err.message : String(err),
      };
   }
}
