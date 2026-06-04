import type { Database as DatabaseInstanceType } from 'better-sqlite3';
import { calculateBidaFee, diffMinutes } from './bida-fee';
import { generateInvoiceNo, nowLocalSqlString } from './invoice-no';
import {
   OrderStatus,
   PaymentMethod,
   type CheckoutResult,
} from '../../src/shared/types';

export class CheckoutError extends Error {
   constructor(
      message: string,
      public readonly code: 'ORDER_NOT_FOUND' | 'ORDER_NOT_PENDING' | 'INSUFFICIENT_STOCK'
   ) {
      super(message);
   }
}

/**
 * Hoàn thành đơn (Paid):
 *   1. Force-end mọi phiên bida đang chạy thuộc order
 *   2. Tính bida_amount = SUM(fee các phiên)
 *   3. Tính food_amount = SUM(line_total order_details)
 *   4. Tính total = food + bida
 *   5. Trừ tồn kho cho sản phẩm `track_stock=1` — BLOCK nếu thiếu
 *   6. Sinh số HĐ atomic
 *   7. INSERT invoice (snapshot tên bàn)
 *   8. UPDATE order: status=Paid, snapshot amounts, closed_at
 *   9. UPDATE table: is_occupied=0
 * Toàn bộ nằm trong 1 transaction.
 */
export function checkoutOrder(
   db: DatabaseInstanceType,
   orderId: number,
   paymentMethod: PaymentMethod = PaymentMethod.Cash
): CheckoutResult {
   const trx = db.transaction(() => {
      // 1. Lấy order
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
         | {
              id: number;
              table_id: number;
              status: number;
           }
         | undefined;

      if (!order) {
         throw new CheckoutError(`Order ${orderId} không tồn tại`, 'ORDER_NOT_FOUND');
      }
      if (order.status !== OrderStatus.Pending) {
         throw new CheckoutError(
            `Order ${orderId} không ở trạng thái Pending (status=${order.status})`,
            'ORDER_NOT_PENDING'
         );
      }

      const nowStr = nowLocalSqlString();

      // 2. Force-end phiên bida đang chạy (nếu có)
      const runningSessions = db
         .prepare(
            'SELECT id, hourly_rate, started_at FROM bida_sessions WHERE order_id = ? AND ended_at IS NULL'
         )
         .all(orderId) as { id: number; hourly_rate: number; started_at: string }[];

      const endSessionStmt = db.prepare(
         'UPDATE bida_sessions SET ended_at = ?, duration_minutes = ?, fee = ? WHERE id = ?'
      );

      for (const s of runningSessions) {
         const minutes = diffMinutes(s.started_at, nowStr);
         const fee = calculateBidaFee(minutes, s.hourly_rate);
         endSessionStmt.run(nowStr, Math.round(minutes), fee, s.id);
      }

      // 3. Tính bida_amount = SUM(fee) all sessions of order
      const bidaRow = db
         .prepare('SELECT COALESCE(SUM(fee), 0) AS total FROM bida_sessions WHERE order_id = ?')
         .get(orderId) as { total: number };
      const bidaAmount = bidaRow.total;

      // 4. Tính food_amount = SUM(line_total) order_details
      const foodRow = db
         .prepare(
            'SELECT COALESCE(SUM(line_total), 0) AS total FROM order_details WHERE order_id = ?'
         )
         .get(orderId) as { total: number };
      const foodAmount = foodRow.total;

      const totalAmount = foodAmount + bidaAmount;

      // 5. Trừ tồn kho — BLOCK nếu thiếu
      const orderItems = db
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

      for (const it of orderItems) {
         if (it.track_stock !== 1) continue;
         if (it.stock_qty < it.quantity) {
            throw new CheckoutError(
               `Tồn kho "${it.name}" không đủ (còn ${it.stock_qty}, cần ${it.quantity})`,
               'INSUFFICIENT_STOCK'
            );
         }
      }

      const decStockStmt = db.prepare(
         'UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ? AND track_stock = 1'
      );
      for (const it of orderItems) {
         if (it.track_stock !== 1) continue;
         decStockStmt.run(it.quantity, nowStr, it.product_id);
      }

      // 6. Sinh số HĐ atomic
      const invoiceNo = generateInvoiceNo(db);

      // 7. Snapshot table name + INSERT invoice
      const tableRow = db.prepare('SELECT name FROM tables WHERE id = ?').get(order.table_id) as {
         name: string;
      };

      const invoiceResult = db
         .prepare(
            `INSERT INTO invoices
             (invoice_no, order_id, table_id, table_name_snap, food_amount, bida_amount, total_amount, payment_method, paid_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
         )
         .run(
            invoiceNo,
            orderId,
            order.table_id,
            tableRow.name,
            foodAmount,
            bidaAmount,
            totalAmount,
            paymentMethod,
            nowStr
         );

      // 8. UPDATE order
      db.prepare(
         `UPDATE orders
          SET status = ?, food_amount = ?, bida_amount = ?, total_amount = ?, closed_at = ?
          WHERE id = ?`
      ).run(OrderStatus.Paid, foodAmount, bidaAmount, totalAmount, nowStr, orderId);

      // 9. Giải phóng bàn
      db.prepare('UPDATE tables SET is_occupied = 0 WHERE id = ?').run(order.table_id);

      return {
         invoice_id: Number(invoiceResult.lastInsertRowid),
         invoice_no: invoiceNo,
      };
   });

   return trx();
}
