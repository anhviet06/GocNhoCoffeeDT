import { dialog } from 'electron';
import { getDb } from './index';
import fs from 'fs/promises';

/**
 * Backup file SQLite hiện tại sang file `.db` mà user chọn.
 * Phase 6 sẽ mở rộng: backup tự động daily + giữ 7 bản gần nhất.
 */
export async function backupData() {
   const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Backup dữ liệu gocnho',
      defaultPath: `gocnho-backup-${new Date().toISOString().slice(0, 10)}.db`,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
   });

   if (canceled || !filePath) return { canceled: true };

   try {
      const db = getDb();
      // better-sqlite3 cung cấp method backup() native
      await db.backup(filePath);
      return { success: true };
   } catch (error) {
      console.error('[backup] Lỗi:', error);
      return {
         success: false,
         error: error instanceof Error ? error.message : String(error),
      };
   }
}

/**
 * Restore từ 1 file `.db` user chọn.
 * Phase 6 sẽ thêm xác nhận 2 lần + auto restart app sau restore.
 */
export async function restoreData() {
   const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Restore dữ liệu gocnho',
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
      properties: ['openFile'],
   });

   if (canceled || !filePaths[0]) return { canceled: true };

   try {
      // TODO Phase 6: thực thi restore an toàn (xác nhận, đóng DB, copy file, restart app)
      console.warn('[restore] Chưa implement đầy đủ, chỉ stub Phase 0:', filePaths[0]);
      await fs.access(filePaths[0]);
      return { success: false, error: 'Restore chưa implement (Phase 6)' };
   } catch (error) {
      return {
         success: false,
         error: error instanceof Error ? error.message : String(error),
      };
   }
}
