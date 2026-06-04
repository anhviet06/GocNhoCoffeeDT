// scripts/dump-menu.mjs
// Đọc file Excel và dump raw từng cell ra console + file JSON.
// Không insert DB. Mục đích: cho dev xem cấu trúc thực để gen migration đúng.
//
// Usage:
//   node scripts/dump-menu.mjs "D:\Mã hàng.xlsx"
//
// Output:
//   - In ra console raw cell từng row
//   - Ghi file scripts/menu-dump.json để gửi qua chat

import ExcelJS from 'exceljs';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const xlsxPath = process.argv[2];
if (!xlsxPath) {
   console.error('Thiếu path. VD: node scripts/dump-menu.mjs "D:\\Mã hàng.xlsx"');
   process.exit(1);
}

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(xlsxPath);

const result = [];

for (const ws of wb.worksheets) {
   console.log(`\n=== Sheet: ${ws.name} (rows=${ws.rowCount}, cols=${ws.columnCount}) ===`);

   const sheetRows = [];
   for (let r = 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const cells = [];
      for (let c = 1; c <= ws.columnCount; c++) {
         const cell = row.getCell(c);
         let v = cell.value;
         // Bỏ formula/richText → lấy text/result
         if (v && typeof v === 'object') {
            if ('result' in v) v = v.result;
            else if ('richText' in v && Array.isArray(v.richText)) {
               v = v.richText.map((t) => t.text).join('');
            } else if (v instanceof Date) {
               v = v.toISOString();
            } else if ('text' in v) {
               v = v.text;
            }
         }
         cells.push(v === undefined || v === null ? '' : String(v));
      }
      // bỏ row toàn rỗng
      if (cells.every((c) => c === '')) continue;
      sheetRows.push({ row: r, cells });

      // In ra console
      const preview = cells
         .map((c, i) => `[${i + 1}] ${c.replace(/\n/g, ' \\n ').slice(0, 40)}`)
         .join(' | ');
      console.log(`r${String(r).padStart(3)}: ${preview}`);
   }

   result.push({
      sheet: ws.name,
      rowCount: ws.rowCount,
      colCount: ws.columnCount,
      rows: sheetRows,
   });
}

const outPath = path.join(path.dirname(process.argv[1]), 'menu-dump.json');
fs.writeFileSync(outPath, JSON.stringify(result, null, 2), 'utf-8');
console.log(`\n✅ Đã ghi: ${outPath}`);
console.log('Gửi nội dung file này (hoặc copy paste output ở trên) cho dev để parse đúng.');
