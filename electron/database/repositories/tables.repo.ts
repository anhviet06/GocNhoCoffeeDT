import { getDb } from '../index';
import type { Table, CreateTableInput, UpdateTableInput } from '../../../src/shared/types';

export const TablesRepo = {
   /** Tất cả bàn chưa xóa (visible). */
   list(): Table[] {
      return getDb()
         .prepare('SELECT * FROM tables WHERE is_deleted = 0 ORDER BY type, id')
         .all() as Table[];
   },

   listAll(): Table[] {
      return getDb().prepare('SELECT * FROM tables ORDER BY type, id').all() as Table[];
   },

   getById(id: number): Table | undefined {
      return getDb().prepare('SELECT * FROM tables WHERE id = ?').get(id) as Table | undefined;
   },

   create(input: CreateTableInput): Table {
      const db = getDb();
      const result = db
         .prepare(
            'INSERT INTO tables (name, type, hourly_rate, note) VALUES (?, ?, ?, ?)'
         )
         .run(input.name, input.type, input.hourly_rate ?? 0, input.note ?? null);
      return db.prepare('SELECT * FROM tables WHERE id = ?').get(result.lastInsertRowid) as Table;
   },

   update(input: UpdateTableInput): Table {
      const db = getDb();
      const sets: string[] = [];
      const params: unknown[] = [];

      if (input.name !== undefined) {
         sets.push('name = ?');
         params.push(input.name);
      }
      if (input.hourly_rate !== undefined) {
         sets.push('hourly_rate = ?');
         params.push(input.hourly_rate);
      }
      if (input.note !== undefined) {
         sets.push('note = ?');
         params.push(input.note);
      }

      if (sets.length > 0) {
         params.push(input.id);
         db.prepare(`UPDATE tables SET ${sets.join(', ')} WHERE id = ?`).run(...params);
      }

      return db.prepare('SELECT * FROM tables WHERE id = ?').get(input.id) as Table;
   },

   /** Soft-delete. Block nếu bàn có order Pending. */
   softDelete(id: number): { success: boolean; error?: string } {
      const db = getDb();
      const pending = db
         .prepare('SELECT COUNT(*) AS n FROM orders WHERE table_id = ? AND status = 0')
         .get(id) as { n: number };
      if (pending.n > 0) {
         return { success: false, error: 'Bàn đang có order chưa thanh toán, không thể xóa.' };
      }
      db.prepare('UPDATE tables SET is_deleted = 1 WHERE id = ?').run(id);
      return { success: true };
   },

   restore(id: number): void {
      getDb().prepare('UPDATE tables SET is_deleted = 0 WHERE id = ?').run(id);
   },

   setOccupied(id: number, occupied: boolean): void {
      getDb()
         .prepare('UPDATE tables SET is_occupied = ? WHERE id = ?')
         .run(occupied ? 1 : 0, id);
   },
};
