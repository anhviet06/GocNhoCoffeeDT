import { getDb } from '../database';

/**
 * One-shot cleanup để chuẩn bị ship installer cho quán khác.
 *
 *  - Xóa hết transaction data (HĐ, đơn, phiên bida, nhập, điều chỉnh)
 *  - Reset tồn kho về 0, bàn về trống
 *  - Hard-delete các test items hardcoded (Cafe đen (test), bánh, danh mục Cà phê)
 *
 *  KHÔNG khôi phục được — bấm "Backup ngay" trước khi chạy nếu cần.
 */
export function cleanForShipping(): {
   success: boolean;
   stats: {
      invoices_deleted: number;
      orders_deleted: number;
      imports_deleted: number;
      adjustments_deleted: number;
      sessions_deleted: number;
      products_deleted: number;
      categories_deleted: number;
   };
} {
   const db = getDb();

   const trx = db.transaction(() => {
      const countBefore = {
         invoices: (db.prepare('SELECT COUNT(*) AS n FROM invoices').get() as { n: number }).n,
         orders: (db.prepare('SELECT COUNT(*) AS n FROM orders').get() as { n: number }).n,
         imports: (db.prepare('SELECT COUNT(*) AS n FROM stock_imports').get() as { n: number })
            .n,
         adjustments: (db.prepare('SELECT COUNT(*) AS n FROM stock_adjustments').get() as {
            n: number;
         }).n,
         sessions: (db.prepare('SELECT COUNT(*) AS n FROM bida_sessions').get() as { n: number })
            .n,
      };

      // 1. Wipe transactions (theo thứ tự để không phạm FK)
      db.exec(`
         DELETE FROM order_details;
         DELETE FROM bida_sessions;
         DELETE FROM invoices;
         DELETE FROM orders;
         DELETE FROM invoice_sequence;
         DELETE FROM stock_import_details;
         DELETE FROM stock_imports;
         DELETE FROM stock_adjustments;
      `);

      // 2. Reset
      db.exec(`UPDATE products SET stock_qty = 0;`);
      db.exec(`UPDATE tables SET is_occupied = 0;`);

      // 3. Hard delete test products theo tên
      const delProd = db
         .prepare(`DELETE FROM products WHERE name IN ('Cafe đen (test)', 'bánh')`)
         .run();

      // 4. Hard delete category 'Cà phê' chỉ khi không còn sản phẩm thuộc nó
      const delCat = db
         .prepare(
            `DELETE FROM categories
             WHERE name = 'Cà phê'
               AND id NOT IN (SELECT DISTINCT category_id FROM products)`
         )
         .run();

      return {
         invoices_deleted: countBefore.invoices,
         orders_deleted: countBefore.orders,
         imports_deleted: countBefore.imports,
         adjustments_deleted: countBefore.adjustments,
         sessions_deleted: countBefore.sessions,
         products_deleted: delProd.changes,
         categories_deleted: delCat.changes,
      };
   });

   const stats = trx();
   return { success: true, stats };
}
