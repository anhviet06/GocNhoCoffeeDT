import { getDb } from '../index';
import { nowLocalSqlString } from '../../services/invoice-no';
import type {
   StockImport,
   StockImportDetail,
   StockAdjustment,
   CreateStockImportInput,
   AdjustStockInput,
} from '../../../src/shared/types';

export const StockRepo = {
   // ============ Phiếu nhập ============

   /** Tạo 1 phiếu nhập với nhiều dòng, cộng tồn kho cho mỗi sản phẩm trong transaction. */
   createImport(input: CreateStockImportInput): StockImport {
      const db = getDb();
      const trx = db.transaction(() => {
         const result = db
            .prepare('INSERT INTO stock_imports (note) VALUES (?)')
            .run(input.note ?? null);
         const importId = Number(result.lastInsertRowid);

         const insertDetail = db.prepare(
            'INSERT INTO stock_import_details (import_id, product_id, quantity) VALUES (?, ?, ?)'
         );
         const incStock = db.prepare(
            'UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ? AND track_stock = 1'
         );
         const nowStr = nowLocalSqlString();

         for (const item of input.items) {
            insertDetail.run(importId, item.product_id, item.quantity);
            incStock.run(item.quantity, nowStr, item.product_id);
         }

         return db
            .prepare('SELECT * FROM stock_imports WHERE id = ?')
            .get(importId) as StockImport;
      });
      return trx();
   },

   listImports(opts?: { fromDate?: string; toDate?: string }): StockImport[] {
      const db = getDb();
      if (opts?.fromDate && opts?.toDate) {
         return db
            .prepare(
               `SELECT * FROM stock_imports
                WHERE imported_at >= ? AND imported_at < datetime(?, '+1 day')
                ORDER BY imported_at DESC`
            )
            .all(opts.fromDate, opts.toDate) as StockImport[];
      }
      return db
         .prepare('SELECT * FROM stock_imports ORDER BY imported_at DESC LIMIT 200')
         .all() as StockImport[];
   },

   getImportWithDetails(importId: number): {
      header: StockImport;
      details: (StockImportDetail & { product_name: string })[];
   } | null {
      const db = getDb();
      const header = db
         .prepare('SELECT * FROM stock_imports WHERE id = ?')
         .get(importId) as StockImport | undefined;
      if (!header) return null;

      const details = db
         .prepare(
            `SELECT sid.*, p.name AS product_name
             FROM stock_import_details sid
             JOIN products p ON p.id = sid.product_id
             WHERE sid.import_id = ?`
         )
         .all(importId) as (StockImportDetail & { product_name: string })[];

      return { header, details };
   },

   /** Sửa qty 1 dòng phiếu nhập → auto adjust tồn theo delta. */
   updateImportDetail(detailId: number, newQty: number): void {
      const db = getDb();
      const trx = db.transaction(() => {
         const detail = db
            .prepare('SELECT * FROM stock_import_details WHERE id = ?')
            .get(detailId) as StockImportDetail | undefined;
         if (!detail) throw new Error('Dòng phiếu nhập không tồn tại');

         const delta = newQty - detail.quantity;
         db.prepare(
            'UPDATE stock_import_details SET quantity = ? WHERE id = ?'
         ).run(newQty, detailId);
         db.prepare(
            'UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ? AND track_stock = 1'
         ).run(delta, nowLocalSqlString(), detail.product_id);
      });
      trx();
   },

   /** Xóa nguyên phiếu nhập → revert tồn cho mọi dòng. */
   deleteImport(importId: number): void {
      const db = getDb();
      const trx = db.transaction(() => {
         const details = db
            .prepare(
               'SELECT product_id, quantity FROM stock_import_details WHERE import_id = ?'
            )
            .all(importId) as { product_id: number; quantity: number }[];

         const decStock = db.prepare(
            'UPDATE products SET stock_qty = stock_qty - ?, updated_at = ? WHERE id = ? AND track_stock = 1'
         );
         const nowStr = nowLocalSqlString();
         for (const d of details) {
            decStock.run(d.quantity, nowStr, d.product_id);
         }

         db.prepare('DELETE FROM stock_imports WHERE id = ?').run(importId); // CASCADE xóa details
      });
      trx();
   },

   // ============ Điều chỉnh tồn thủ công (kiểm kê) ============

   adjustStock(input: AdjustStockInput): StockAdjustment {
      const db = getDb();
      const trx = db.transaction(() => {
         const product = db
            .prepare('SELECT id, stock_qty, track_stock FROM products WHERE id = ?')
            .get(input.product_id) as
            | { id: number; stock_qty: number; track_stock: number }
            | undefined;
         if (!product) throw new Error('Sản phẩm không tồn tại');
         if (product.track_stock !== 1)
            throw new Error('Sản phẩm này không theo dõi tồn kho');

         const qtyBefore = product.stock_qty;
         const qtyAfter = input.qty_after;
         const delta = qtyAfter - qtyBefore;
         const nowStr = nowLocalSqlString();

         const result = db
            .prepare(
               `INSERT INTO stock_adjustments (product_id, qty_before, qty_after, qty_delta, reason)
                VALUES (?, ?, ?, ?, ?)`
            )
            .run(input.product_id, qtyBefore, qtyAfter, delta, input.reason ?? null);

         db.prepare(
            'UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?'
         ).run(qtyAfter, nowStr, input.product_id);

         return db
            .prepare('SELECT * FROM stock_adjustments WHERE id = ?')
            .get(result.lastInsertRowid) as StockAdjustment;
      });
      return trx();
   },

   listAdjustments(productId?: number): StockAdjustment[] {
      const db = getDb();
      if (productId !== undefined) {
         return db
            .prepare(
               'SELECT * FROM stock_adjustments WHERE product_id = ? ORDER BY adjusted_at DESC'
            )
            .all(productId) as StockAdjustment[];
      }
      return db
         .prepare('SELECT * FROM stock_adjustments ORDER BY adjusted_at DESC LIMIT 200')
         .all() as StockAdjustment[];
   },
};
