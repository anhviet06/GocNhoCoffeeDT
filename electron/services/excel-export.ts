import ExcelJS from 'exceljs';
import { dialog } from 'electron';
import type { Database as DatabaseInstanceType } from 'better-sqlite3';
import { InvoicesRepo } from '../database/repositories/invoices.repo';
import { StatsRepo } from '../database/repositories/stats.repo';
import type { ExportRangeInput, ExportResult } from '../../src/shared/types';

const VND_FMT = '#,##0" đ"';

function setupTitle(sheet: ExcelJS.Worksheet, title: string, fromDate: string, toDate: string) {
   const row = sheet.addRow([title]);
   row.getCell(1).font = { size: 14, bold: true };
   sheet.addRow([`Khoảng: ${fromDate} → ${toDate}`]).getCell(1).font = {
      italic: true,
      color: { argb: 'FF7A6F65' },
   };
   sheet.addRow([]);
}

function styleHeader(row: ExcelJS.Row) {
   row.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
         type: 'pattern',
         pattern: 'solid',
         fgColor: { argb: 'FF4A2E1E' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
      cell.border = {
         top: { style: 'thin', color: { argb: 'FFD0CFCB' } },
         left: { style: 'thin', color: { argb: 'FFD0CFCB' } },
         bottom: { style: 'thin', color: { argb: 'FFD0CFCB' } },
         right: { style: 'thin', color: { argb: 'FFD0CFCB' } },
      };
   });
}

function autoBorderBody(sheet: ExcelJS.Worksheet, startRow: number) {
   const last = sheet.lastRow?.number ?? startRow;
   for (let r = startRow; r <= last; r++) {
      sheet.getRow(r).eachCell((cell) => {
         cell.border = {
            top: { style: 'thin', color: { argb: 'FFE8E4DC' } },
            left: { style: 'thin', color: { argb: 'FFE8E4DC' } },
            bottom: { style: 'thin', color: { argb: 'FFE8E4DC' } },
            right: { style: 'thin', color: { argb: 'FFE8E4DC' } },
         };
      });
   }
}

async function saveWorkbook(
   wb: ExcelJS.Workbook,
   defaultPath: string
): Promise<ExportResult> {
   const result = await dialog.showSaveDialog({
      title: 'Lưu file Excel',
      defaultPath,
      filters: [{ name: 'Excel', extensions: ['xlsx'] }],
   });
   if (result.canceled || !result.filePath) {
      return { canceled: true };
   }
   try {
      await wb.xlsx.writeFile(result.filePath);
      return { success: true, filePath: result.filePath };
   } catch (err) {
      return { error: err instanceof Error ? err.message : String(err) };
   }
}

/**
 * Export HĐ ra file Excel 2 sheet:
 *  - Sheet "Hóa đơn": 1 dòng / HĐ với các cột tổng quan
 *  - Sheet "Chi tiết món": 1 dòng / món của các HĐ
 * Loại HĐ `is_voided=1` khỏi tổng nhưng vẫn liệt kê (có cờ).
 */
export async function exportInvoicesXlsx(
   _db: DatabaseInstanceType,
   input: ExportRangeInput
): Promise<ExportResult> {
   const invoices = InvoicesRepo.listByDateRange(input.from_date, input.to_date);

   const wb = new ExcelJS.Workbook();
   wb.creator = 'gocnho';
   wb.created = new Date();

   // ============ Sheet 1: Hóa đơn ============
   const sum = wb.addWorksheet('Hóa đơn');
   setupTitle(sum, 'Danh sách hóa đơn', input.from_date, input.to_date);

   const sumHeaderRow = sum.addRow([
      'Số HĐ',
      'Ngày thanh toán',
      'Giờ',
      'Bàn',
      'Tiền món',
      'Tiền bida',
      'Tổng',
      'Phương thức',
      'Trạng thái',
      'Ngày hủy',
      'Lý do hủy',
   ]);
   styleHeader(sumHeaderRow);

   sum.columns = [
      { width: 18 },
      { width: 12 },
      { width: 10 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 16 },
      { width: 14 },
      { width: 10 },
      { width: 18 },
      { width: 28 },
   ];

   const bodyStart = sum.rowCount + 1;
   let totalFood = 0;
   let totalBida = 0;
   let totalSum = 0;
   let voidCount = 0;

   for (const inv of invoices) {
      const dt = inv.paid_at;
      const date = dt.slice(0, 10);
      const time = dt.slice(11, 16);
      const methodLabel = inv.payment_method === 'transfer' ? 'Chuyển khoản' : 'Tiền mặt';
      const row = sum.addRow([
         inv.invoice_no,
         date,
         time,
         inv.table_name_snap,
         inv.food_amount,
         inv.bida_amount,
         inv.total_amount,
         methodLabel,
         inv.is_voided ? 'ĐÃ HỦY' : 'OK',
         inv.voided_at ? inv.voided_at.slice(0, 16) : '',
         inv.void_reason ?? '',
      ]);

      row.getCell(5).numFmt = VND_FMT;
      row.getCell(6).numFmt = VND_FMT;
      row.getCell(7).numFmt = VND_FMT;

      if (inv.is_voided) {
         voidCount++;
         row.eachCell((cell) => {
            cell.font = { color: { argb: 'FFB91C1C' }, italic: true };
         });
      } else {
         totalFood += inv.food_amount;
         totalBida += inv.bida_amount;
         totalSum += inv.total_amount;
      }
   }

   if (invoices.length === 0) {
      sum.addRow(['Không có HĐ trong khoảng này']);
   }

   autoBorderBody(sum, bodyStart);

   // Tách theo phương thức
   let totalCash = 0;
   let totalTransfer = 0;
   for (const inv of invoices) {
      if (inv.is_voided) continue;
      if (inv.payment_method === 'transfer') totalTransfer += inv.total_amount;
      else totalCash += inv.total_amount;
   }

   // Total row
   sum.addRow([]);
   const totalRow = sum.addRow([
      'TỔNG (không tính HĐ hủy)',
      '',
      '',
      `${invoices.length - voidCount}/${invoices.length} HĐ`,
      totalFood,
      totalBida,
      totalSum,
   ]);
   totalRow.font = { bold: true };
   totalRow.getCell(5).numFmt = VND_FMT;
   totalRow.getCell(6).numFmt = VND_FMT;
   totalRow.getCell(7).numFmt = VND_FMT;
   totalRow.getCell(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFAF0E6' },
   };

   const cashRow = sum.addRow(['  - Tiền mặt', '', '', '', '', '', totalCash]);
   cashRow.getCell(7).numFmt = VND_FMT;
   cashRow.getCell(1).font = { italic: true, color: { argb: 'FF5A3D27' } };

   const transferRow = sum.addRow(['  - Chuyển khoản', '', '', '', '', '', totalTransfer]);
   transferRow.getCell(7).numFmt = VND_FMT;
   transferRow.getCell(1).font = { italic: true, color: { argb: 'FF5A3D27' } };

   // ============ Sheet 2: Chi tiết món ============
   const detail = wb.addWorksheet('Chi tiết món');
   setupTitle(detail, 'Chi tiết món theo hóa đơn', input.from_date, input.to_date);

   const detailHeader = detail.addRow([
      'Số HĐ',
      'Ngày',
      'Bàn',
      'Sản phẩm',
      'Số lượng',
      'Đơn giá',
      'Thành tiền',
      'Trạng thái',
   ]);
   styleHeader(detailHeader);
   detail.columns = [
      { width: 18 },
      { width: 12 },
      { width: 14 },
      { width: 30 },
      { width: 10 },
      { width: 14 },
      { width: 16 },
      { width: 10 },
   ];

   const detailBodyStart = detail.rowCount + 1;
   let detailTotalQty = 0;
   let detailTotalRevenue = 0;

   for (const inv of invoices) {
      const data = InvoicesRepo.getWithItems(inv.id);
      if (!data) continue;
      for (const d of data.details) {
         const row = detail.addRow([
            inv.invoice_no,
            inv.paid_at.slice(0, 10),
            inv.table_name_snap,
            d.product_name,
            d.quantity,
            d.unit_price,
            d.line_total,
            inv.is_voided ? 'ĐÃ HỦY' : 'OK',
         ]);
         row.getCell(6).numFmt = VND_FMT;
         row.getCell(7).numFmt = VND_FMT;
         if (inv.is_voided) {
            row.eachCell((cell) => {
               cell.font = { color: { argb: 'FFB91C1C' }, italic: true };
            });
         } else {
            detailTotalQty += d.quantity;
            detailTotalRevenue += d.line_total;
         }
      }
   }

   autoBorderBody(detail, detailBodyStart);

   detail.addRow([]);
   const detailTotal = detail.addRow([
      'TỔNG',
      '',
      '',
      '',
      detailTotalQty,
      '',
      detailTotalRevenue,
   ]);
   detailTotal.font = { bold: true };
   detailTotal.getCell(7).numFmt = VND_FMT;
   detailTotal.getCell(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFAF0E6' },
   };

   const filename =
      (input.suggested_name && input.suggested_name.trim()) ||
      `hoa-don-${input.from_date}_${input.to_date}.xlsx`;
   return saveWorkbook(wb, filename);
}

/**
 * Export báo cáo doanh thu Excel 3 sheet:
 *   - Summary ngày
 *   - Top sản phẩm
 *   - Doanh thu theo danh mục
 */
export async function exportStatsReportXlsx(
   _db: DatabaseInstanceType,
   input: ExportRangeInput
): Promise<ExportResult> {
   const stats = StatsRepo.getRangeStats(input.from_date, input.to_date);
   const daily = StatsRepo.getDailyRevenue(input.from_date, input.to_date);

   const wb = new ExcelJS.Workbook();
   wb.creator = 'gocnho';
   wb.created = new Date();

   // ============ Sheet 1: Summary ngày ============
   const sum = wb.addWorksheet('Doanh thu theo ngày');
   setupTitle(sum, 'Doanh thu theo ngày', input.from_date, input.to_date);

   const sumHeader = sum.addRow([
      'Ngày',
      'Số HĐ',
      'Số món bán',
      'Tiền món',
      'Tiền bida',
      'Tổng',
   ]);
   styleHeader(sumHeader);
   sum.columns = [
      { width: 14 },
      { width: 10 },
      { width: 12 },
      { width: 16 },
      { width: 16 },
      { width: 18 },
   ];

   const sumStart = sum.rowCount + 1;

   for (const r of daily) {
      const row = sum.addRow([r.date, r.invoice_count, r.product_qty, r.food, r.bida, r.total]);
      row.getCell(4).numFmt = VND_FMT;
      row.getCell(5).numFmt = VND_FMT;
      row.getCell(6).numFmt = VND_FMT;
   }

   if (daily.length === 0) {
      sum.addRow(['Không có dữ liệu']);
   }

   autoBorderBody(sum, sumStart);

   sum.addRow([]);
   const sumTotal = sum.addRow([
      'TỔNG',
      stats.invoice_count,
      stats.product_count,
      stats.revenue.food,
      stats.revenue.bida,
      stats.revenue.total,
   ]);
   sumTotal.font = { bold: true };
   sumTotal.getCell(4).numFmt = VND_FMT;
   sumTotal.getCell(5).numFmt = VND_FMT;
   sumTotal.getCell(6).numFmt = VND_FMT;
   sumTotal.getCell(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFAF0E6' },
   };

   // Breakdown theo phương thức TT
   const cashLine = sum.addRow(['  - Tiền mặt', '', '', '', '', stats.revenue_by_method.cash]);
   cashLine.getCell(6).numFmt = VND_FMT;
   cashLine.getCell(1).font = { italic: true, color: { argb: 'FF5A3D27' } };

   const transferLine = sum.addRow([
      '  - Chuyển khoản',
      '',
      '',
      '',
      '',
      stats.revenue_by_method.transfer,
   ]);
   transferLine.getCell(6).numFmt = VND_FMT;
   transferLine.getCell(1).font = { italic: true, color: { argb: 'FF5A3D27' } };

   // ============ Sheet 2: Top sản phẩm ============
   const top = wb.addWorksheet('Top sản phẩm');
   setupTitle(top, 'Top sản phẩm bán chạy', input.from_date, input.to_date);

   const topHeader = top.addRow([
      'Hạng',
      'Sản phẩm',
      'Danh mục',
      'Số lượng',
      'Doanh thu',
   ]);
   styleHeader(topHeader);
   top.columns = [
      { width: 8 },
      { width: 30 },
      { width: 18 },
      { width: 12 },
      { width: 18 },
   ];

   const topStart = top.rowCount + 1;

   stats.top_products.forEach((p, idx) => {
      const row = top.addRow([idx + 1, p.product_name, p.category_name, p.qty, p.revenue]);
      row.getCell(5).numFmt = VND_FMT;
   });

   if (stats.top_products.length === 0) {
      top.addRow(['Không có dữ liệu']);
   }

   autoBorderBody(top, topStart);

   // ============ Sheet 3: Doanh thu theo danh mục ============
   const cat = wb.addWorksheet('Theo danh mục');
   setupTitle(cat, 'Doanh thu theo danh mục', input.from_date, input.to_date);

   const catHeader = cat.addRow(['Danh mục', 'Số lượng', 'Doanh thu', '% tổng']);
   styleHeader(catHeader);
   cat.columns = [{ width: 24 }, { width: 12 }, { width: 18 }, { width: 12 }];

   const catStart = cat.rowCount + 1;
   const foodTotal = stats.revenue.food;

   for (const c of stats.by_category) {
      const percent = foodTotal > 0 ? c.revenue / foodTotal : 0;
      const row = cat.addRow([c.category_name, c.qty, c.revenue, percent]);
      row.getCell(3).numFmt = VND_FMT;
      row.getCell(4).numFmt = '0.0%';
   }

   if (stats.by_category.length === 0) {
      cat.addRow(['Không có dữ liệu']);
   }

   autoBorderBody(cat, catStart);

   cat.addRow([]);
   const catTotalRow = cat.addRow([
      'TỔNG TIỀN MÓN',
      '',
      foodTotal,
      1,
   ]);
   catTotalRow.font = { bold: true };
   catTotalRow.getCell(3).numFmt = VND_FMT;
   catTotalRow.getCell(4).numFmt = '0.0%';
   catTotalRow.getCell(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFAF0E6' },
   };

   const filename =
      (input.suggested_name && input.suggested_name.trim()) ||
      `bao-cao-${input.from_date}_${input.to_date}.xlsx`;
   return saveWorkbook(wb, filename);
}

/**
 * Export báo cáo tồn kho: tồn đầu kỳ / xuất trong kỳ / tồn hiện tại.
 * Chỉ liệt kê sản phẩm `track_stock=1`.
 *   beginning_stock = current_stock + sold - imported - Σadjustment_delta
 */
export async function exportSoldProductsXlsx(input: ExportRangeInput): Promise<ExportResult> {
   const snapshot = StatsRepo.getInventorySnapshot(input.from_date, input.to_date);

   const rows = snapshot.map((r) => ({
      ...r,
      beginning_stock: r.current_stock + r.sold - r.imported - r.adjustment_delta,
   }));

   const wb = new ExcelJS.Workbook();
   wb.creator = 'gocnho';
   wb.created = new Date();

   const sh = wb.addWorksheet('Tồn kho');
   setupTitle(sh, 'Báo cáo tồn kho', input.from_date, input.to_date);

   const header = sh.addRow([
      'Hạng',
      'Sản phẩm',
      'Danh mục',
      'Tồn đầu kỳ',
      'Nhập trong kỳ',
      'Xuất trong kỳ',
      'Tồn hiện tại',
   ]);
   styleHeader(header);
   sh.columns = [
      { width: 8 },
      { width: 30 },
      { width: 18 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
   ];

   const start = sh.rowCount + 1;

   rows.forEach((r, idx) => {
      const row = sh.addRow([
         idx + 1,
         r.product_name,
         r.category_name,
         r.beginning_stock,
         r.imported,
         r.sold,
         r.current_stock,
      ]);
      if (r.current_stock < 5) {
         row.getCell(7).font = { color: { argb: 'FFB91C1C' }, bold: true };
      }
      if (r.imported > 0) {
         row.getCell(5).font = { color: { argb: 'FF0369A1' }, bold: true };
      }
   });

   if (rows.length === 0) {
      sh.addRow(['Không có sản phẩm theo dõi tồn kho']);
   }

   autoBorderBody(sh, start);

   const totalBegin = rows.reduce((a, r) => a + r.beginning_stock, 0);
   const totalImported = rows.reduce((a, r) => a + r.imported, 0);
   const totalSold = rows.reduce((a, r) => a + r.sold, 0);
   const totalCurrent = rows.reduce((a, r) => a + r.current_stock, 0);
   sh.addRow([]);
   const totalRow = sh.addRow([
      'TỔNG',
      '',
      '',
      totalBegin,
      totalImported,
      totalSold,
      totalCurrent,
   ]);
   totalRow.font = { bold: true };
   totalRow.getCell(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFAF0E6' },
   };

   const filename =
      (input.suggested_name && input.suggested_name.trim()) ||
      `ton-kho-${input.from_date}_${input.to_date}.xlsx`;
   return saveWorkbook(wb, filename);
}

