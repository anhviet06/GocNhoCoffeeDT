import type { Database as DatabaseInstanceType } from 'better-sqlite3';

/**
 * Sinh số HĐ atomic theo format `HD-yyyyMMdd-XXX`.
 * Phải được gọi BÊN TRONG 1 transaction để đảm bảo atomic.
 *
 * Cách hoạt động:
 *   - INSERT OR IGNORE vào invoice_sequence(date_key, 0) → tạo row nếu chưa có
 *   - UPDATE last_seq += 1 RETURNING last_seq → lấy số mới
 *   - Format `HD-{date_key}-{seq:03d}`
 */
export function generateInvoiceNo(db: DatabaseInstanceType, now: Date = new Date()): string {
   const y = now.getFullYear();
   const m = String(now.getMonth() + 1).padStart(2, '0');
   const d = String(now.getDate()).padStart(2, '0');
   const dateKey = `${y}${m}${d}`;

   db.prepare('INSERT OR IGNORE INTO invoice_sequence(date_key, last_seq) VALUES(?, 0)').run(
      dateKey
   );

   const row = db
      .prepare(
         'UPDATE invoice_sequence SET last_seq = last_seq + 1 WHERE date_key = ? RETURNING last_seq'
      )
      .get(dateKey) as { last_seq: number };

   const seq = String(row.last_seq).padStart(3, '0');
   return `HD-${dateKey}-${seq}`;
}

/** Format local time `YYYY-MM-DD HH:MM:SS` (cho SQL CURRENT_TIMESTAMP-like). */
export function nowLocalSqlString(now: Date = new Date()): string {
   const pad = (n: number) => String(n).padStart(2, '0');
   return (
      `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ` +
      `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
   );
}
