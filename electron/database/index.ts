import { createRequire } from 'module';
import { Database as DatabaseInstanceType } from 'better-sqlite3';
import { getDatabasePath, runMigrations } from './migrate';

const require = createRequire(import.meta.url);
const Database = require('better-sqlite3') as unknown as typeof import('better-sqlite3');

let db: DatabaseInstanceType | null = null;
let dbPath: string;

export function initDb() {
   dbPath = getDatabasePath();

   // Tự tạo file nếu chưa có. Migrations sẽ build schema sau.
   db = new Database(dbPath, {
      // verbose: console.log,
   });

   db.pragma('foreign_keys = ON');
   db.pragma('journal_mode = WAL');
   db.pragma('synchronous = NORMAL');
   db.pragma('temp_store = MEMORY');
   db.pragma('cache_size = -2000');

   runMigrations(db);

   return { db, dbPath };
}

export function getDb() {
   if (!db) throw new Error('DB chưa init');
   return db;
}

export function getDbPath(): string {
   return dbPath;
}

export function closeDb(): void {
   if (db) {
      try {
         db.close();
      } catch (err) {
         console.warn('[db] Lỗi đóng:', err);
      }
      db = null;
   }
}
