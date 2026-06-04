import { getDb } from '../index';
import { nowLocalSqlString } from '../../services/invoice-no';
import type {
   Product,
   CreateProductInput,
   UpdateProductInput,
   ProductWithCategory,
} from '../../../src/shared/types';

/**
 * Bỏ dấu tiếng Việt (NFD normalize + strip combining marks + xử lý 'đ'/'Đ').
 * Dùng cho search insensitive.
 */
function removeDiacritics(s: string): string {
   return s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
}

export const ProductsRepo = {
   /**
    * Xóa vĩnh viễn sản phẩm.
    * Block nếu sản phẩm còn được tham chiếu trong order_details / stock_import_details /
    * stock_adjustments (FK không có CASCADE).
    */
   hardDelete(id: number): { success: boolean; error?: string } {
      const db = getDb();
      const trx = db.transaction((): { success: boolean; error?: string } => {
         const od = db
            .prepare('SELECT COUNT(*) AS n FROM order_details WHERE product_id = ?')
            .get(id) as { n: number };
         if (od.n > 0) {
            return {
               success: false,
               error: 'Sản phẩm đã có trong hóa đơn. Reset hóa đơn trước khi xóa.',
            };
         }
         const si = db
            .prepare('SELECT COUNT(*) AS n FROM stock_import_details WHERE product_id = ?')
            .get(id) as { n: number };
         if (si.n > 0) {
            return {
               success: false,
               error: 'Sản phẩm có trong phiếu nhập. Xóa phiếu nhập trước.',
            };
         }
         const sa = db
            .prepare('SELECT COUNT(*) AS n FROM stock_adjustments WHERE product_id = ?')
            .get(id) as { n: number };
         if (sa.n > 0) {
            return {
               success: false,
               error: 'Sản phẩm có lịch sử điều chỉnh tồn. Xóa lịch sử trước.',
            };
         }
         db.prepare('DELETE FROM products WHERE id = ?').run(id);
         return { success: true };
      });
      return trx();
   },

   /** List có kèm category_name. visibleOnly = ẩn cả sản phẩm và danh mục đã ẩn. */
   list(opts?: {
      visibleOnly?: boolean;
      categoryId?: number;
      search?: string;
   }): ProductWithCategory[] {
      const db = getDb();
      const conds: string[] = [];
      const params: unknown[] = [];

      if (opts?.visibleOnly !== false) {
         conds.push('p.is_hidden = 0 AND c.is_hidden = 0');
      }
      if (opts?.categoryId !== undefined) {
         conds.push('p.category_id = ?');
         params.push(opts.categoryId);
      }

      const where = conds.length ? 'WHERE ' + conds.join(' AND ') : '';
      const rows = db
         .prepare(
            `SELECT p.*, c.name AS category_name
             FROM products p
             JOIN categories c ON c.id = p.category_id
             ${where}
             ORDER BY c.id, p.name COLLATE NOCASE`
         )
         .all(...params) as ProductWithCategory[];

      // Search filter ở JS (insensitive cả dấu)
      if (opts?.search) {
         const q = removeDiacritics(opts.search.toLowerCase().trim());
         if (q) {
            return rows.filter((r) => removeDiacritics(r.name.toLowerCase()).includes(q));
         }
      }
      return rows;
   },

   listHidden(): ProductWithCategory[] {
      return getDb()
         .prepare(
            `SELECT p.*, c.name AS category_name
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.is_hidden = 1
             ORDER BY p.updated_at DESC`
         )
         .all() as ProductWithCategory[];
   },

   getById(id: number): Product | undefined {
      return getDb().prepare('SELECT * FROM products WHERE id = ?').get(id) as Product | undefined;
   },

   create(input: CreateProductInput): Product {
      const db = getDb();
      const result = db
         .prepare(
            `INSERT INTO products (name, category_id, price, image_file, track_stock, stock_qty)
             VALUES (?, ?, ?, ?, ?, ?)`
         )
         .run(
            input.name,
            input.category_id,
            input.price,
            input.image_file ?? null,
            input.track_stock ? 1 : 0,
            input.stock_qty ?? 0
         );
      return db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid) as Product;
   },

   /**
    * Update sản phẩm. Đặc biệt: nếu `price` đổi → CASCADE update vào order_details
    * của tất cả order Pending (theo SPEC M4.12). Order Paid giữ giá cũ.
    */
   update(input: UpdateProductInput): Product {
      const db = getDb();
      const sets: string[] = ['updated_at = ?'];
      const params: unknown[] = [nowLocalSqlString()];

      if (input.name !== undefined) {
         sets.push('name = ?');
         params.push(input.name);
      }
      if (input.category_id !== undefined) {
         sets.push('category_id = ?');
         params.push(input.category_id);
      }
      if (input.price !== undefined) {
         sets.push('price = ?');
         params.push(input.price);
      }
      if (input.image_file !== undefined) {
         sets.push('image_file = ?');
         params.push(input.image_file);
      }
      if (input.track_stock !== undefined) {
         sets.push('track_stock = ?');
         params.push(input.track_stock ? 1 : 0);
      }
      if (input.stock_qty !== undefined) {
         sets.push('stock_qty = ?');
         params.push(input.stock_qty);
      }

      const trx = db.transaction(() => {
         params.push(input.id);
         db.prepare(`UPDATE products SET ${sets.join(', ')} WHERE id = ?`).run(...params);

         // Cascade giá vào order Pending
         if (input.price !== undefined) {
            db.prepare(
               `UPDATE order_details
                SET unit_price = ?, line_total = quantity * ?
                WHERE product_id = ?
                  AND order_id IN (SELECT id FROM orders WHERE status = 0)`
            ).run(input.price, input.price, input.id);

            // Recompute totals cho mọi order Pending có sản phẩm này
            db.prepare(
               `UPDATE orders
                SET food_amount = COALESCE((SELECT SUM(line_total) FROM order_details WHERE order_id = orders.id), 0),
                    total_amount = COALESCE((SELECT SUM(line_total) FROM order_details WHERE order_id = orders.id), 0) + bida_amount
                WHERE status = 0
                  AND id IN (SELECT order_id FROM order_details WHERE product_id = ?)`
            ).run(input.id);
         }
      });
      trx();

      return db.prepare('SELECT * FROM products WHERE id = ?').get(input.id) as Product;
   },

   hide(id: number): void {
      const db = getDb();
      db.prepare('UPDATE products SET is_hidden = 1, updated_at = ? WHERE id = ?').run(
         nowLocalSqlString(),
         id
      );
   },

   restore(id: number): void {
      const db = getDb();
      db.prepare('UPDATE products SET is_hidden = 0, updated_at = ? WHERE id = ?').run(
         nowLocalSqlString(),
         id
      );
   },

   /** Sản phẩm tồn <5 (theo SPEC M8.7). */
   getLowStock(): ProductWithCategory[] {
      return getDb()
         .prepare(
            `SELECT p.*, c.name AS category_name
             FROM products p
             JOIN categories c ON c.id = p.category_id
             WHERE p.track_stock = 1 AND p.is_hidden = 0 AND p.stock_qty < 5
             ORDER BY p.stock_qty ASC, p.name`
         )
         .all() as ProductWithCategory[];
   },
};
