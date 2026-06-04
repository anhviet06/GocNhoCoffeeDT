import { app, dialog } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../database';
import type { ExportResult } from '../../src/shared/types';

/**
 * Xuất menu (categories + products) hiện tại thành 1 migration SQL.
 *
 * Mục đích:
 *  - Cho phép dev cấu hình menu trong app, rồi gen file SQL drop vào `migrations/`.
 *  - Khi build installer + cài trên máy khác → migration tự chạy → menu đầy đủ.
 *  - HĐ / nhập / tồn không đi kèm (sạch).
 *
 *  Migration sẽ DELETE + INSERT toàn bộ products + categories. Cần đảm bảo
 *  trên máy ship đến (fresh install) chưa có transaction data — luôn đúng vì
 *  fresh install = DB rỗng sau seed mặc định.
 *
 *  Trên máy dev (đã có data) — sẽ mark migration "đã apply" để KHÔNG chạy
 *  trên dev nữa, tránh wipe data hiện tại.
 */

interface Category {
   id: number;
   name: string;
   is_hidden: number;
}

interface Product {
   id: number;
   name: string;
   category_id: number;
   price: number;
   image_file: string | null;
   track_stock: number;
   stock_qty: number;
   is_hidden: number;
}

function sqlStr(s: string | null): string {
   if (s === null) return 'NULL';
   return `'${s.replace(/'/g, "''")}'`;
}

function buildSql(categories: Category[], products: Product[]): string {
   const now = new Date().toISOString();
   const lines: string[] = [];

   lines.push(`-- gocnho migration: Seed menu (auto-generated)`);
   lines.push(`-- Generated: ${now}`);
   lines.push(`-- Source: machine dev. KHÔNG sửa tay — chạy lại "Xuất menu" trong app nếu update.`);
   lines.push(`-- Bao gồm ${categories.length} danh mục + ${products.length} sản phẩm.`);
   lines.push(``);

   lines.push(`-- Wipe existing menu (an toàn vì fresh install chưa có HĐ ref tới products)`);
   lines.push(`DELETE FROM products;`);
   lines.push(`DELETE FROM categories;`);
   lines.push(`DELETE FROM sqlite_sequence WHERE name IN ('products', 'categories');`);
   lines.push(``);

   lines.push(`-- Categories`);
   for (const c of categories) {
      lines.push(
         `INSERT INTO categories (id, name, is_hidden) VALUES (${c.id}, ${sqlStr(c.name)}, ${c.is_hidden});`
      );
   }
   lines.push(``);

   lines.push(`-- Products`);
   for (const p of products) {
      lines.push(
         `INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) ` +
            `VALUES (${p.id}, ${sqlStr(p.name)}, ${p.category_id}, ${p.price}, ${sqlStr(p.image_file)}, ${p.track_stock}, ${p.stock_qty}, ${p.is_hidden});`
      );
   }
   lines.push(``);

   return lines.join('\n');
}

function nextMigrationNumber(migrationsDir: string): string {
   if (!fs.existsSync(migrationsDir)) return '005';
   const existing = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => parseInt(f.slice(0, 3), 10))
      .filter((n) => Number.isFinite(n));
   const max = existing.length > 0 ? Math.max(...existing) : 0;
   return String(max + 1).padStart(3, '0');
}

export async function exportMenuMigration(): Promise<ExportResult> {
   const db = getDb();
   const categories = db
      .prepare('SELECT id, name, is_hidden FROM categories ORDER BY id')
      .all() as Category[];
   const products = db
      .prepare(
         `SELECT id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden
          FROM products ORDER BY id`
      )
      .all() as Product[];

   if (categories.length === 0 && products.length === 0) {
      return { error: 'Chưa có menu để xuất.' };
   }

   const sql = buildSql(categories, products);

   // Default save path: <project>/migrations/NNN_seed_menu.sql
   const migrationsDir = path.join(app.getAppPath(), 'migrations');
   const num = nextMigrationNumber(migrationsDir);
   const defaultName = `${num}_seed_menu.sql`;
   const defaultPath = path.join(migrationsDir, defaultName);

   const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Lưu migration menu',
      defaultPath,
      filters: [{ name: 'SQL', extensions: ['sql'] }],
   });

   if (canceled || !filePath) return { canceled: true };

   try {
      fs.writeFileSync(filePath, sql, 'utf-8');

      // Mark migration as applied trên máy dev — tránh chạy lại làm wipe data hiện tại
      const basename = path.basename(filePath);
      db.prepare('INSERT OR IGNORE INTO _migrations(name) VALUES(?)').run(basename);

      return { success: true, filePath };
   } catch (err) {
      return {
         success: false,
         error: err instanceof Error ? err.message : String(err),
      };
   }
}
