import { getDb } from '../index';
import type { Category, CreateCategoryInput } from '../../../src/shared/types';

export const CategoriesRepo = {
   list(): Category[] {
      return getDb()
         .prepare('SELECT * FROM categories WHERE is_hidden = 0 ORDER BY id')
         .all() as Category[];
   },

   listAll(): Category[] {
      return getDb().prepare('SELECT * FROM categories ORDER BY id').all() as Category[];
   },

   getById(id: number): Category | undefined {
      return getDb().prepare('SELECT * FROM categories WHERE id = ?').get(id) as
         | Category
         | undefined;
   },

   create(input: CreateCategoryInput): Category {
      const db = getDb();
      const result = db.prepare('INSERT INTO categories (name) VALUES (?)').run(input.name);
      return db
         .prepare('SELECT * FROM categories WHERE id = ?')
         .get(result.lastInsertRowid) as Category;
   },

   rename(id: number, name: string): Category {
      const db = getDb();
      db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, id);
      return db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as Category;
   },

   hide(id: number): void {
      getDb().prepare('UPDATE categories SET is_hidden = 1 WHERE id = ?').run(id);
   },

   restore(id: number): void {
      getDb().prepare('UPDATE categories SET is_hidden = 0 WHERE id = ?').run(id);
   },

   /**
    * Xóa vĩnh viễn danh mục. Block nếu còn sản phẩm thuộc danh mục.
    */
   hardDelete(id: number): { success: boolean; error?: string } {
      const db = getDb();
      const row = db
         .prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?')
         .get(id) as { n: number };
      if (row.n > 0) {
         return {
            success: false,
            error: `Còn ${row.n} sản phẩm thuộc danh mục này. Xóa sản phẩm trước.`,
         };
      }
      db.prepare('DELETE FROM categories WHERE id = ?').run(id);
      return { success: true };
   },
};
