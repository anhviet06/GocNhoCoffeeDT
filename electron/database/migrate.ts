import fs from 'fs';
import path from 'path';
import { app } from 'electron';
import type { Database as DatabaseInstanceType } from 'better-sqlite3';

/**
 * Resolve đường dẫn file DB trong userData folder.
 * userData = %APPDATA%/gocnho/ (Windows)
 */
export function getDatabasePath(): string {
   const userDataDir = app.getPath('userData');
   if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
   }
   return path.join(userDataDir, 'gocnho.db');
}

/**
 * Resolve thư mục chứa file migration SQL (`migrations/`).
 * - Dev: <project>/migrations/
 * - Prod (packed): <resourcesPath>/migrations/ (qua extraResources electron-builder)
 */
function getMigrationsDir(): string {
   if (app.isPackaged) {
      return path.join(process.resourcesPath, 'migrations');
   }
   return path.join(app.getAppPath(), 'migrations');
}

/**
 * Chạy mọi migration SQL chưa apply, theo thứ tự alphabet của filename.
 * Migration format: `001_init.sql`, `002_add_xxx.sql`, ...
 * Tracking qua bảng `_migrations(name TEXT PRIMARY KEY, applied_at TEXT)`.
 */
export function runMigrations(db: DatabaseInstanceType): void {
   db.exec(`
      CREATE TABLE IF NOT EXISTS _migrations (
         name TEXT PRIMARY KEY,
         applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
   `);

   const dir = getMigrationsDir();
   if (!fs.existsSync(dir)) {
      console.log('[migrate] Không có folder migrations, skip.');
      return;
   }

   const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

   const appliedRows = db.prepare('SELECT name FROM _migrations').all() as { name: string }[];
   const applied = new Set(appliedRows.map((r) => r.name));

   const insertStmt = db.prepare('INSERT INTO _migrations(name) VALUES(?)');

   for (const file of files) {
      if (applied.has(file)) continue;

      const sql = fs.readFileSync(path.join(dir, file), 'utf-8');
      const trx = db.transaction(() => {
         db.exec(sql);
         insertStmt.run(file);
      });
      try {
         trx();
         console.log(`[migrate] Applied: ${file}`);
      } catch (err) {
         console.error(`[migrate] FAILED: ${file}`, err);
         throw err;
      }
   }
}
