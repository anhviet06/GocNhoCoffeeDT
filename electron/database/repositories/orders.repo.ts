import { getDb } from '../index';
import { nowLocalSqlString } from '../../services/invoice-no';
import { OrderStatus } from '../../../src/shared/types';
import type {
   Order,
   OrderDetail,
   OrderWithDetails,
   AddOrderItemInput,
   UpdateOrderItemInput,
   CancelOrderInput,
} from '../../../src/shared/types';

export const OrdersRepo = {
   /** Trả về order Pending của 1 bàn, null nếu không có. */
   getPendingByTable(tableId: number): Order | null {
      const row = getDb()
         .prepare('SELECT * FROM orders WHERE table_id = ? AND status = 0')
         .get(tableId) as Order | undefined;
      return row ?? null;
   },

   /** Lấy order Pending hoặc tạo mới. Auto set bàn = occupied. */
   getOrCreatePending(tableId: number): Order {
      const db = getDb();
      const trx = db.transaction(() => {
         const existing = db
            .prepare('SELECT * FROM orders WHERE table_id = ? AND status = 0')
            .get(tableId) as Order | undefined;
         if (existing) return existing;

         const result = db
            .prepare('INSERT INTO orders (table_id, status) VALUES (?, 0)')
            .run(tableId);

         db.prepare('UPDATE tables SET is_occupied = 1 WHERE id = ?').run(tableId);

         return db
            .prepare('SELECT * FROM orders WHERE id = ?')
            .get(result.lastInsertRowid) as Order;
      });
      return trx();
   },

   getById(id: number): Order | undefined {
      return getDb().prepare('SELECT * FROM orders WHERE id = ?').get(id) as Order | undefined;
   },

   getWithDetails(orderId: number): OrderWithDetails | null {
      const db = getDb();
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as
         | Order
         | undefined;
      if (!order) return null;

      const details = db
         .prepare(
            `SELECT od.*, p.name AS product_name
             FROM order_details od
             JOIN products p ON p.id = od.product_id
             WHERE od.order_id = ?
             ORDER BY od.created_at`
         )
         .all(orderId) as (OrderDetail & { product_name: string })[];

      const sessions = db
         .prepare('SELECT * FROM bida_sessions WHERE order_id = ? ORDER BY started_at')
         .all(orderId) as OrderWithDetails['bida_sessions'];

      return { ...order, details, bida_sessions: sessions };
   },

   /**
    * Thêm món vào order. Nếu product_id đã tồn tại trong order → tăng quantity.
    * Snapshot giá hiện tại của product (Pending sẽ cascade nếu sửa giá).
    */
   addItem(input: AddOrderItemInput): OrderDetail {
      const db = getDb();
      const trx = db.transaction(() => {
         const product = db
            .prepare('SELECT id, price FROM products WHERE id = ?')
            .get(input.product_id) as { id: number; price: number } | undefined;
         if (!product) throw new Error(`Product ${input.product_id} không tồn tại`);

         const existing = db
            .prepare(
               'SELECT * FROM order_details WHERE order_id = ? AND product_id = ?'
            )
            .get(input.order_id, input.product_id) as OrderDetail | undefined;

         let detailId: number;
         if (existing) {
            const newQty = existing.quantity + input.quantity;
            const newLine = newQty * existing.unit_price;
            db.prepare(
               'UPDATE order_details SET quantity = ?, line_total = ? WHERE id = ?'
            ).run(newQty, newLine, existing.id);
            detailId = existing.id;
         } else {
            const line = product.price * input.quantity;
            const result = db
               .prepare(
                  `INSERT INTO order_details (order_id, product_id, quantity, unit_price, line_total)
                   VALUES (?, ?, ?, ?, ?)`
               )
               .run(input.order_id, input.product_id, input.quantity, product.price, line);
            detailId = Number(result.lastInsertRowid);
         }

         OrdersRepo._recomputeTotals(input.order_id);
         return db
            .prepare('SELECT * FROM order_details WHERE id = ?')
            .get(detailId) as OrderDetail;
      });
      return trx();
   },

   updateItemQuantity(input: UpdateOrderItemInput): OrderDetail {
      const db = getDb();
      const trx = db.transaction(() => {
         const detail = db
            .prepare('SELECT * FROM order_details WHERE id = ?')
            .get(input.detail_id) as OrderDetail | undefined;
         if (!detail) throw new Error(`OrderDetail ${input.detail_id} không tồn tại`);

         if (input.quantity <= 0) {
            db.prepare('DELETE FROM order_details WHERE id = ?').run(input.detail_id);
            OrdersRepo._recomputeTotals(detail.order_id);
            return detail; // trả về snapshot trước khi xóa
         }

         const newLine = input.quantity * detail.unit_price;
         db.prepare(
            'UPDATE order_details SET quantity = ?, line_total = ? WHERE id = ?'
         ).run(input.quantity, newLine, input.detail_id);

         OrdersRepo._recomputeTotals(detail.order_id);
         return db
            .prepare('SELECT * FROM order_details WHERE id = ?')
            .get(input.detail_id) as OrderDetail;
      });
      return trx();
   },

   removeItem(detailId: number): void {
      const db = getDb();
      const trx = db.transaction(() => {
         const detail = db
            .prepare('SELECT order_id FROM order_details WHERE id = ?')
            .get(detailId) as { order_id: number } | undefined;
         if (!detail) return;
         db.prepare('DELETE FROM order_details WHERE id = ?').run(detailId);
         OrdersRepo._recomputeTotals(detail.order_id);
      });
      trx();
   },

   clearItems(orderId: number): void {
      const db = getDb();
      const trx = db.transaction(() => {
         db.prepare('DELETE FROM order_details WHERE order_id = ?').run(orderId);
         OrdersRepo._recomputeTotals(orderId);
      });
      trx();
   },

   /**
    * Hủy order Pending. Block nếu có phiên bida đang chạy (theo SPEC M2.8).
    * Không trừ/hoàn tồn kho (Pending chưa trừ).
    */
   cancel(input: CancelOrderInput): { success: boolean; error?: string } {
      const db = getDb();
      const trx = db.transaction((): { success: boolean; error?: string } => {
         const order = db
            .prepare('SELECT * FROM orders WHERE id = ?')
            .get(input.order_id) as Order | undefined;
         if (!order) return { success: false, error: 'Order không tồn tại' };
         if (order.status !== OrderStatus.Pending)
            return { success: false, error: 'Order không ở trạng thái Pending' };

         const runningSession = db
            .prepare(
               'SELECT id FROM bida_sessions WHERE order_id = ? AND ended_at IS NULL'
            )
            .get(input.order_id);
         if (runningSession) {
            return {
               success: false,
               error: 'Có phiên bida đang chạy. Kết thúc phiên trước khi hủy.',
            };
         }

         db.prepare(
            `UPDATE orders SET status = ?, cancel_reason = ?, closed_at = ? WHERE id = ?`
         ).run(OrderStatus.Cancelled, input.reason ?? null, nowLocalSqlString(), input.order_id);

         db.prepare('UPDATE tables SET is_occupied = 0 WHERE id = ?').run(order.table_id);
         return { success: true };
      });
      return trx();
   },

   /** Tính lại food_amount, bida_amount, total_amount. Internal — gọi sau khi đổi details/sessions. */
   _recomputeTotals(orderId: number): void {
      const db = getDb();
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
      db.prepare(
         'UPDATE orders SET food_amount = ?, bida_amount = ?, total_amount = ? WHERE id = ?'
      ).run(food, bida, food + bida, orderId);
   },
};
