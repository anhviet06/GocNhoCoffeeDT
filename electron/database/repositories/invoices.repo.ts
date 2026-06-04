import { getDb } from '../index';
import { nowLocalSqlString } from '../../services/invoice-no';
import { calculateBidaFee, diffMinutes } from '../../services/bida-fee';
import { OrderStatus } from '../../../src/shared/types';
import type {
   Invoice,
   InvoiceWithItems,
   OrderDetail,
   BidaSession,
   EditInvoiceInput,
} from '../../../src/shared/types';

export const InvoicesRepo = {
   /** List theo khoảng ngày (paid_at). fromDate/toDate dạng 'YYYY-MM-DD'. */
   listByDateRange(fromDate: string, toDate: string): Invoice[] {
      return getDb()
         .prepare(
            `SELECT * FROM invoices
             WHERE paid_at >= ? AND paid_at < datetime(?, '+1 day')
             ORDER BY paid_at DESC`
         )
         .all(fromDate, toDate) as Invoice[];
   },

   listToday(): Invoice[] {
      const today = nowLocalSqlString().slice(0, 10);
      return InvoicesRepo.listByDateRange(today, today);
   },

   getById(id: number): Invoice | undefined {
      return getDb().prepare('SELECT * FROM invoices WHERE id = ?').get(id) as
         | Invoice
         | undefined;
   },

   getWithItems(invoiceId: number): InvoiceWithItems | null {
      const db = getDb();
      const inv = db.prepare('SELECT * FROM invoices WHERE id = ?').get(invoiceId) as
         | Invoice
         | undefined;
      if (!inv) return null;

      const details = db
         .prepare(
            `SELECT od.*, p.name AS product_name
             FROM order_details od
             JOIN products p ON p.id = od.product_id
             WHERE od.order_id = ?
             ORDER BY od.created_at`
         )
         .all(inv.order_id) as (OrderDetail & { product_name: string })[];

      const sessions = db
         .prepare(
            'SELECT * FROM bida_sessions WHERE order_id = ? ORDER BY started_at'
         )
         .all(inv.order_id) as BidaSession[];

      return { ...inv, details, bida_sessions: sessions };
   },

   /**
    * Hủy HĐ Paid:
    *   - Mark `is_voided = 1`
    *   - Revert tồn kho (cộng lại stock_qty cho sản phẩm track_stock=1)
    *   - Đổi order sang Cancelled
    *   - Bàn KHÔNG mở lại (khách đã đi)
    */
   void(invoiceId: number, reason?: string): { success: boolean; error?: string } {
      const db = getDb();
      const trx = db.transaction((): { success: boolean; error?: string } => {
         const inv = db
            .prepare('SELECT * FROM invoices WHERE id = ?')
            .get(invoiceId) as Invoice | undefined;
         if (!inv) return { success: false, error: 'HĐ không tồn tại' };
         if (inv.is_voided)
            return { success: false, error: 'HĐ đã hủy trước đó' };

         // Revert tồn cho sản phẩm track_stock=1
         const items = db
            .prepare(
               `SELECT od.product_id, od.quantity
                FROM order_details od
                JOIN products p ON p.id = od.product_id
                WHERE od.order_id = ? AND p.track_stock = 1`
            )
            .all(inv.order_id) as { product_id: number; quantity: number }[];

         const incStockStmt = db.prepare(
            'UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ?'
         );
         const nowStr = nowLocalSqlString();
         for (const it of items) {
            incStockStmt.run(it.quantity, nowStr, it.product_id);
         }

         db.prepare(
            'UPDATE invoices SET is_voided = 1, voided_at = ?, void_reason = ? WHERE id = ?'
         ).run(nowStr, reason ?? null, invoiceId);

         db.prepare(
            'UPDATE orders SET status = ?, cancel_reason = ? WHERE id = ?'
         ).run(OrderStatus.Cancelled, reason ?? 'HĐ đã bị hủy', inv.order_id);

         return { success: true };
      });
      return trx();
   },

   /**
    * Sửa HĐ sau khi Paid (SPEC M5.7a).
    *  - Revert tồn cho items hiện tại (track_stock=1)
    *  - Cập nhật ended_at cho session nếu input.sessions truyền vào → recompute fee
    *  - Xóa toàn bộ order_details cũ → insert lại theo input.items
    *  - Recompute food / bida / total
    *  - Block nếu tồn không đủ cho items mới
    *  - Trừ tồn mới
    *  - UPDATE invoice (amounts + updated_at), UPDATE order (amounts)
    *  - KHÔNG đổi is_voided, KHÔNG đổi paid_at
    */
   editPaid(
      input: EditInvoiceInput
   ): { success: boolean; error?: string } {
      const db = getDb();
      const trx = db.transaction((): { success: boolean; error?: string } => {
         const inv = db
            .prepare('SELECT * FROM invoices WHERE id = ?')
            .get(input.invoice_id) as Invoice | undefined;
         if (!inv) return { success: false, error: 'HĐ không tồn tại' };
         if (inv.is_voided) return { success: false, error: 'HĐ đã hủy, không sửa được' };

         const orderId = inv.order_id;
         const nowStr = nowLocalSqlString();

         // 1. Revert tồn cũ cho items track_stock=1
         const oldItems = db
            .prepare(
               `SELECT od.product_id, od.quantity
                FROM order_details od
                JOIN products p ON p.id = od.product_id
                WHERE od.order_id = ? AND p.track_stock = 1`
            )
            .all(orderId) as { product_id: number; quantity: number }[];

         const incStockStmt = db.prepare(
            'UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ? AND track_stock = 1'
         );
         for (const it of oldItems) {
            incStockStmt.run(it.quantity, nowStr, it.product_id);
         }

         // 2. Update sessions (nếu có)
         if (input.sessions && input.sessions.length > 0) {
            const getSessStmt = db.prepare(
               'SELECT * FROM bida_sessions WHERE id = ? AND order_id = ?'
            );
            const updSessStmt = db.prepare(
               'UPDATE bida_sessions SET ended_at = ?, duration_minutes = ?, fee = ? WHERE id = ?'
            );
            for (const s of input.sessions) {
               const row = getSessStmt.get(s.id, orderId) as BidaSession | undefined;
               if (!row) {
                  return { success: false, error: `Phiên bida ${s.id} không thuộc HĐ này` };
               }
               const minutes = diffMinutes(row.started_at, s.ended_at);
               const fee = calculateBidaFee(minutes, row.hourly_rate);
               updSessStmt.run(s.ended_at, Math.round(minutes), fee, s.id);
            }
         }

         // 3. Xóa order_details cũ, insert lại
         db.prepare('DELETE FROM order_details WHERE order_id = ?').run(orderId);

         const insertDetailStmt = db.prepare(
            `INSERT INTO order_details (order_id, product_id, quantity, unit_price, line_total)
             VALUES (?, ?, ?, ?, ?)`
         );
         const getProductStmt = db.prepare(
            'SELECT id, price FROM products WHERE id = ?'
         );
         for (const item of input.items) {
            if (item.quantity <= 0) continue;
            const product = getProductStmt.get(item.product_id) as
               | { id: number; price: number }
               | undefined;
            if (!product) {
               return { success: false, error: `Sản phẩm ${item.product_id} không tồn tại` };
            }
            const unitPrice = item.unit_price ?? product.price;
            const line = unitPrice * item.quantity;
            insertDetailStmt.run(orderId, item.product_id, item.quantity, unitPrice, line);
         }

         // 4. Check stock cho items mới (track_stock=1)
         const newItems = db
            .prepare(
               `SELECT od.product_id, od.quantity, p.track_stock, p.stock_qty, p.name
                FROM order_details od
                JOIN products p ON p.id = od.product_id
                WHERE od.order_id = ?`
            )
            .all(orderId) as {
            product_id: number;
            quantity: number;
            track_stock: number;
            stock_qty: number;
            name: string;
         }[];

         for (const it of newItems) {
            if (it.track_stock !== 1) continue;
            if (it.stock_qty < it.quantity) {
               return {
                  success: false,
                  error: `Tồn kho "${it.name}" không đủ (còn ${it.stock_qty}, cần ${it.quantity})`,
               };
            }
         }

         // 5. Trừ tồn mới
         const decStockStmt = db.prepare(
            'UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ? AND track_stock = 1'
         );
         for (const it of newItems) {
            if (it.track_stock !== 1) continue;
            decStockStmt.run(it.quantity, nowStr, it.product_id);
         }

         // 6. Recompute amounts
         const foodRow = db
            .prepare(
               'SELECT COALESCE(SUM(line_total), 0) AS total FROM order_details WHERE order_id = ?'
            )
            .get(orderId) as { total: number };
         const bidaRow = db
            .prepare(
               'SELECT COALESCE(SUM(fee), 0) AS total FROM bida_sessions WHERE order_id = ? AND ended_at IS NOT NULL'
            )
            .get(orderId) as { total: number };
         const food = foodRow.total;
         const bida = bidaRow.total;
         const total = food + bida;

         if (input.payment_method) {
            db.prepare(
               `UPDATE invoices
                SET food_amount = ?, bida_amount = ?, total_amount = ?,
                    payment_method = ?, updated_at = ?
                WHERE id = ?`
            ).run(food, bida, total, input.payment_method, nowStr, input.invoice_id);
         } else {
            db.prepare(
               `UPDATE invoices
                SET food_amount = ?, bida_amount = ?, total_amount = ?, updated_at = ?
                WHERE id = ?`
            ).run(food, bida, total, nowStr, input.invoice_id);
         }

         db.prepare(
            `UPDATE orders
             SET food_amount = ?, bida_amount = ?, total_amount = ?
             WHERE id = ?`
         ).run(food, bida, total, orderId);

         return { success: true };
      });
      return trx();
   },
};
