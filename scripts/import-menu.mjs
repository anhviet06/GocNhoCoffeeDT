// scripts/import-menu.mjs
// Đọc file Excel menu → gen file migration SQL vào migrations/003_seed_menu.sql.
// Khi mở app gocnho lần kế, migration sẽ tự chạy → insert sản phẩm.
//
// Usage:
//   node scripts/import-menu.mjs "D:\Mã hàng.xlsx"
//
// Đặc biệt xử lý:
//   - Cột "Loại hình" / "Danh mục" / "Nhóm" / "Loại" → category
//   - Forward-fill danh mục: dòng nào trống thì kế thừa từ dòng trên có giá trị
//   - Tên có \n (xuống dòng trong cell) → tách thành NHIỀU sản phẩm, cùng giá + danh mục
//   - Giá có \n thì cũng tách tương ứng (cùng số phần)
//   - Idempotent: dùng INSERT OR IGNORE + check theo (name, category_id)

import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const xlsxPath = process.argv[2];
if (!xlsxPath) {
   console.error('❌ Thiếu path file Excel. VD: node scripts/import-menu.mjs "D:\\Mã hàng.xlsx"');
   process.exit(1);
}

const projectRoot = path.dirname(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')));
const migrationsDir = path.join(projectRoot, 'migrations');
const outPath = path.join(migrationsDir, '003_seed_menu.sql');

console.log(`📄 Excel:        ${xlsxPath}`);
console.log(`📂 Migrations:   ${migrationsDir}`);
console.log(`📝 Output:       ${outPath}`);
console.log('');

// ============ Đọc xlsx ============
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(xlsxPath);
const ws = wb.worksheets[0];
if (!ws) {
   console.error('❌ File không có sheet nào.');
   process.exit(1);
}

function normalize(s) {
   return String(s ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9 ]/g, ' ')
      .trim();
}

function cellText(cell) {
   let v = cell.value;
   if (v == null) return '';
   if (typeof v === 'object') {
      if ('result' in v && v.result != null) v = v.result;
      else if ('richText' in v && Array.isArray(v.richText)) {
         v = v.richText.map((t) => t.text).join('');
      } else if (v instanceof Date) v = v.toISOString();
      else if ('text' in v) v = v.text;
      else v = '';
   }
   return String(v).trim();
}

function parseVnd(s) {
   if (s == null || s === '') return 0;
   const cleaned = String(s).replace(/[^\d]/g, '');
   return Number(cleaned) || 0;
}

// ============ Tìm header row + cột ============
let headerRow = -1;
const col = {};
for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
   const row = ws.getRow(r);
   const c = {};
   for (let i = 1; i <= ws.columnCount; i++) {
      const h = normalize(cellText(row.getCell(i)));
      if (!h) continue;
      if (!c.name && /(^|\s)(ten|name|san pham|mat hang|hang hoa)(\s|$)/.test(h)) c.name = i;
      else if (!c.price && /(gia|price|don gia)/.test(h)) c.price = i;
      else if (!c.category && /(loai hinh|danh muc|category|nhom|loai)/.test(h)) c.category = i;
   }
   if (c.name && c.price) {
      headerRow = r;
      Object.assign(col, c);
      break;
   }
}

if (headerRow === -1) {
   console.error('❌ Không tìm thấy header row (cần có cột Tên + Giá).');
   process.exit(1);
}

console.log(
   `✓ Header row=${headerRow}: Tên=col${col.name}, Giá=col${col.price}, Danh mục=col${col.category ?? '(none)'}`
);
console.log('');

// ============ Đọc data + forward-fill ============
let currentCat = '';
const items = [];

for (let r = headerRow + 1; r <= ws.rowCount; r++) {
   const row = ws.getRow(r);
   const nameRaw = cellText(row.getCell(col.name));
   const priceRaw = cellText(row.getCell(col.price));
   const catRaw = col.category ? cellText(row.getCell(col.category)) : '';

   // Forward-fill danh mục
   if (catRaw) currentCat = catRaw;
   const cat = currentCat || 'Khác';

   if (!nameRaw) continue;

   // Split \n trong tên + giá
   const names = nameRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
   const prices = priceRaw.split(/\r?\n/).map((s) => parseVnd(s)).filter((n) => !Number.isNaN(n));

   for (let i = 0; i < names.length; i++) {
      const price = prices[i] ?? prices[prices.length - 1] ?? 0;
      items.push({ name: names[i], price, cat });
   }
}

console.log(`✓ Đã parse được ${items.length} sản phẩm.`);
console.log('');

// ============ Tổng kết ============
const byCat = new Map();
for (const it of items) byCat.set(it.cat, (byCat.get(it.cat) ?? 0) + 1);

console.log('Số sản phẩm theo danh mục:');
for (const [k, v] of [...byCat.entries()].sort((a, b) => b[1] - a[1])) {
   console.log(`  ${String(v).padStart(3)} × ${k}`);
}
console.log('');

console.log('Preview 10 dòng đầu:');
for (const it of items.slice(0, 10)) {
   console.log(
      `  - [${it.cat.padEnd(12)}] ${it.name.padEnd(30)} ${String(it.price.toLocaleString('vi-VN')).padStart(8)}đ`
   );
}
if (items.length > 10) console.log(`  ... và ${items.length - 10} sản phẩm nữa`);
console.log('');

// ============ Build SQL migration ============
function sqlStr(s) {
   return `'${String(s).replace(/'/g, "''")}'`;
}

const uniqueCats = [...new Set(items.map((it) => it.cat))];

let sql = `-- gocnho migration 003 — Seed menu từ Excel (auto-gen)\n`;
sql += `-- Source: ${path.basename(xlsxPath)}\n`;
sql += `-- Generated: ${new Date().toISOString()}\n`;
sql += `-- Tổng: ${items.length} sản phẩm, ${uniqueCats.length} danh mục\n\n`;

sql += `-- Tạo danh mục mới nếu chưa có (so theo tên không phân biệt hoa thường)\n`;
for (const cat of uniqueCats) {
   sql += `INSERT INTO categories (name)\n   SELECT ${sqlStr(cat)}\n   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER(${sqlStr(cat)}));\n`;
}
sql += `\n`;

sql += `-- Thêm sản phẩm (skip nếu trùng tên — không phân biệt hoa thường)\n`;
for (const it of items) {
   sql += `INSERT INTO products (name, category_id, price)\n   SELECT ${sqlStr(it.name)}, c.id, ${it.price}\n   FROM categories c\n   WHERE LOWER(c.name) = LOWER(${sqlStr(it.cat)})\n     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER(${sqlStr(it.name)}));\n`;
}

fs.writeFileSync(outPath, sql, 'utf-8');

console.log(`✅ Đã ghi migration: ${outPath}`);
console.log('');
console.log('Bước tiếp theo:');
console.log('  1. Đóng app gocnho nếu đang mở.');
console.log('  2. Mở lại app — migration 003 sẽ tự chạy.');
console.log('  3. Vào trang Menu để verify danh sách + giá.');
