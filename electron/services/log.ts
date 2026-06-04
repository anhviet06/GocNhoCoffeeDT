import { app, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

/**
 * File logger với rotation. SPEC 7.5:
 *   - File: %APPDATA%/gocnho/logs/app.log
 *   - Rotate khi >5MB → app.log.1 .. app.log.5
 *   - Hook console.log/warn/error + uncaughtException
 */

const MAX_BYTES = 5 * 1024 * 1024;   // 5MB
const ROTATE_KEEP = 5;
const LOG_DIR_NAME = 'logs';
const LOG_FILE_NAME = 'app.log';

function getLogDir(): string {
   const dir = path.join(app.getPath('userData'), LOG_DIR_NAME);
   if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
   return dir;
}

export function getLogFilePath(): string {
   return path.join(getLogDir(), LOG_FILE_NAME);
}

function nowIso(): string {
   const d = new Date();
   const pad = (n: number) => String(n).padStart(2, '0');
   return (
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
      `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${String(
         d.getMilliseconds()
      ).padStart(3, '0')}`
   );
}

function rotateIfNeeded() {
   const main = getLogFilePath();
   try {
      const st = fs.statSync(main);
      if (st.size < MAX_BYTES) return;
   } catch {
      return; // file chưa có
   }
   const dir = getLogDir();

   // Xóa file cũ nhất nếu có (app.log.<KEEP>)
   const oldest = path.join(dir, `${LOG_FILE_NAME}.${ROTATE_KEEP}`);
   if (fs.existsSync(oldest)) {
      try {
         fs.unlinkSync(oldest);
      } catch {
         // ignore
      }
   }
   // Shift: app.log.(i) → app.log.(i+1) for i from KEEP-1 down to 1
   for (let i = ROTATE_KEEP - 1; i >= 1; i--) {
      const from = path.join(dir, `${LOG_FILE_NAME}.${i}`);
      const to = path.join(dir, `${LOG_FILE_NAME}.${i + 1}`);
      if (fs.existsSync(from)) {
         try {
            fs.renameSync(from, to);
         } catch {
            // ignore
         }
      }
   }
   // app.log → app.log.1
   try {
      fs.renameSync(main, path.join(dir, `${LOG_FILE_NAME}.1`));
   } catch {
      // ignore
   }
}

function safeWrite(line: string) {
   try {
      rotateIfNeeded();
      fs.appendFileSync(getLogFilePath(), line, { encoding: 'utf-8' });
   } catch {
      // Không để log crash app
   }
}

function fmtArgs(args: unknown[]): string {
   return args
      .map((a) => {
         if (a instanceof Error) return `${a.message}\n${a.stack ?? ''}`;
         if (typeof a === 'string') return a;
         try {
            return JSON.stringify(a);
         } catch {
            return String(a);
         }
      })
      .join(' ');
}

let installed = false;

export function installFileLogger() {
   if (installed) return;
   installed = true;

   const origLog = console.log.bind(console);
   const origInfo = console.info.bind(console);
   const origWarn = console.warn.bind(console);
   const origError = console.error.bind(console);

   console.log = (...args: unknown[]) => {
      safeWrite(`[${nowIso()}] LOG  ${fmtArgs(args)}\n`);
      origLog(...args);
   };
   console.info = (...args: unknown[]) => {
      safeWrite(`[${nowIso()}] INFO ${fmtArgs(args)}\n`);
      origInfo(...args);
   };
   console.warn = (...args: unknown[]) => {
      safeWrite(`[${nowIso()}] WARN ${fmtArgs(args)}\n`);
      origWarn(...args);
   };
   console.error = (...args: unknown[]) => {
      safeWrite(`[${nowIso()}] ERR  ${fmtArgs(args)}\n`);
      origError(...args);
   };

   process.on('uncaughtException', (err) => {
      safeWrite(`[${nowIso()}] FATAL uncaughtException: ${err.message}\n${err.stack ?? ''}\n`);
   });
   process.on('unhandledRejection', (reason) => {
      safeWrite(`[${nowIso()}] FATAL unhandledRejection: ${fmtArgs([reason])}\n`);
   });

   safeWrite(`\n========== ${nowIso()} App start ==========\n`);
}

export function openLogFolder(): { success: boolean; error?: string } {
   try {
      void shell.openPath(getLogDir());
      return { success: true };
   } catch (err) {
      return {
         success: false,
         error: err instanceof Error ? err.message : String(err),
      };
   }
}
