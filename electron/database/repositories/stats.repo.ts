import { getDb } from '../index';
import type { StatsForRange, DailyRevenueRow } from '../../../src/shared/types';

/**
 * StatsRepo — báo cáo doanh thu / sản phẩm cho dashboard và Excel.
 * Quy tắc: lọc theo `paid_at` của invoices; loại trừ `is_voided=1`.
 */
export const StatsRepo = {
   /**
    * Tổng hợp cho 1 khoảng ngày. fromDate / toDate dạng 'YYYY-MM-DD'.
    * Bao gồm cả ngày toDate (`paid_at < datetime(toDate, '+1 day')`).
    */
   getRangeStats(fromDate: string, toDate: string): StatsForRange {
      const db = getDb();

      // Tổng revenue + count
      const sumRow = db
         .prepare(
            `SELECT
              COALESCE(SUM(food_amount), 0)  AS food,
              COALESCE(SUM(bida_amount), 0)  AS bida,
              COALESCE(SUM(total_amount), 0) AS total,
              COUNT(*)                       AS invoice_count
             FROM invoices
             WHERE is_voided = 0
               AND paid_at >= ?
               AND paid_at < datetime(?, '+1 day')`
         )
         .get(fromDate, toDate) as {
         food: number;
         bida: number;
         total: number;
         invoice_count: number;
      };

      // Doanh thu chia theo phương thức TT
      const methodRows = db
         .prepare(
            `SELECT payment_method, COALESCE(SUM(total_amount), 0) AS total
             FROM invoices
             WHERE is_voided = 0
               AND paid_at >= ?
               AND paid_at < datetime(?, '+1 day')
             GROUP BY payment_method`
         )
         .all(fromDate, toDate) as { payment_method: string; total: number }[];

      const revenueByMethod = { cash: 0, transfer: 0 };
      for (const r of methodRows) {
         if (r.payment_method === 'transfer') revenueByMethod.transfer = r.total;
         else revenueByMethod.cash += r.total; // 'cash' và bất kỳ giá trị lạ đều gom vào cash
      }

      // Số lượng món bán (SUM qty)
      const qtyRow = db
         .prepare(
            `SELECT COALESCE(SUM(od.quantity), 0) AS product_count
             FROM invoices i
             JOIN order_details od ON od.order_id = i.order_id
             WHERE i.is_voided = 0
               AND i.paid_at >= ?
               AND i.paid_at < datetime(?, '+1 day')`
         )
         .get(fromDate, toDate) as { product_count: number };

      // Top products (full list, UI tự cắt top 5)
      const topProducts = db
         .prepare(
            `SELECT
              p.id            AS product_id,
              p.name          AS product_name,
              c.name          AS category_name,
              SUM(od.quantity) AS qty,
              SUM(od.line_total) AS revenue
             FROM invoices i
             JOIN order_details od ON od.order_id = i.order_id
             JOIN products p       ON p.id = od.product_id
             JOIN categories c     ON c.id = p.category_id
             WHERE i.is_voided = 0
               AND i.paid_at >= ?
               AND i.paid_at < datetime(?, '+1 day')
             GROUP BY p.id
             ORDER BY qty DESC, revenue DESC`
         )
         .all(fromDate, toDate) as {
         product_id: number;
         product_name: string;
         category_name: string;
         qty: number;
         revenue: number;
      }[];

      // Doanh thu theo danh mục
      const byCategory = db
         .prepare(
            `SELECT
              c.id   AS category_id,
              c.name AS category_name,
              SUM(od.quantity)   AS qty,
              SUM(od.line_total) AS revenue
             FROM invoices i
             JOIN order_details od ON od.order_id = i.order_id
             JOIN products p       ON p.id = od.product_id
             JOIN categories c     ON c.id = p.category_id
             WHERE i.is_voided = 0
               AND i.paid_at >= ?
               AND i.paid_at < datetime(?, '+1 day')
             GROUP BY c.id
             ORDER BY revenue DESC`
         )
         .all(fromDate, toDate) as {
         category_id: number;
         category_name: string;
         qty: number;
         revenue: number;
      }[];

      return {
         from_date: fromDate,
         to_date: toDate,
         revenue: {
            food: sumRow.food,
            bida: sumRow.bida,
            total: sumRow.total,
         },
         revenue_by_method: revenueByMethod,
         invoice_count: sumRow.invoice_count,
         product_count: qtyRow.product_count,
         top_products: topProducts,
         by_category: byCategory,
      };
   },

   /**
    * Doanh thu từng ngày trong khoảng (cho Excel sheet "Doanh thu theo ngày").
    * Bao gồm SUM(quantity) các món bán trong ngày để chủ quán biết số lượng.
    */
   getDailyRevenue(fromDate: string, toDate: string): DailyRevenueRow[] {
      const db = getDb();

      const revRows = db
         .prepare(
            `SELECT
              substr(paid_at, 1, 10)         AS date,
              COUNT(*)                       AS invoice_count,
              COALESCE(SUM(food_amount), 0)  AS food,
              COALESCE(SUM(bida_amount), 0)  AS bida,
              COALESCE(SUM(total_amount), 0) AS total
             FROM invoices
             WHERE is_voided = 0
               AND paid_at >= ?
               AND paid_at < datetime(?, '+1 day')
             GROUP BY substr(paid_at, 1, 10)
             ORDER BY date ASC`
         )
         .all(fromDate, toDate) as {
         date: string;
         invoice_count: number;
         food: number;
         bida: number;
         total: number;
      }[];

      const qtyRows = db
         .prepare(
            `SELECT substr(i.paid_at, 1, 10) AS date,
                    COALESCE(SUM(od.quantity), 0) AS qty
             FROM invoices i
             JOIN order_details od ON od.order_id = i.order_id
             WHERE i.is_voided = 0
               AND i.paid_at >= ?
               AND i.paid_at < datetime(?, '+1 day')
             GROUP BY substr(i.paid_at, 1, 10)`
         )
         .all(fromDate, toDate) as { date: string; qty: number }[];

      const qtyMap = new Map(qtyRows.map((r) => [r.date, r.qty]));

      return revRows.map((r) => ({
         date: r.date,
         invoice_count: r.invoice_count,
         product_qty: qtyMap.get(r.date) ?? 0,
         food: r.food,
         bida: r.bida,
         total: r.total,
      }));
   },

   /**
    * Inventory snapshot trong khoảng: tồn đầu kỳ, xuất, nhập, adjustments, hiện tại.
    * Chỉ áp dụng cho sản phẩm `track_stock=1`.
    * Beginning = current + sold - imported - Σadjustment_delta.
    * Bỏ qua void revert (giả sử HĐ paid trong kỳ không bị hủy trong cùng kỳ).
    */
   getInventorySnapshot(
      fromDate: string,
      toDate: string
   ): {
      product_id: number;
      product_name: string;
      category_name: string;
      current_stock: number;
      sold: number;
      imported: number;
      adjustment_delta: number;
   }[] {
      const db = getDb();
      return db
         .prepare(
            `SELECT
              p.id                                AS product_id,
              p.name                              AS product_name,
              c.name                              AS category_name,
              p.stock_qty                         AS current_stock,
              COALESCE(sales.qty, 0)              AS sold,
              COALESCE(imports.qty, 0)            AS imported,
              COALESCE(adjs.delta, 0)             AS adjustment_delta
             FROM products p
             JOIN categories c ON c.id = p.category_id
             LEFT JOIN (
                SELECT od.product_id, SUM(od.quantity) AS qty
                FROM invoices i
                JOIN order_details od ON od.order_id = i.order_id
                WHERE i.is_voided = 0
                  AND i.paid_at >= ?
                  AND i.paid_at < datetime(?, '+1 day')
                GROUP BY od.product_id
             ) sales ON sales.product_id = p.id
             LEFT JOIN (
                SELECT sid.product_id, SUM(sid.quantity) AS qty
                FROM stock_imports si
                JOIN stock_import_details sid ON sid.import_id = si.id
                WHERE si.imported_at >= ?
                  AND si.imported_at < datetime(?, '+1 day')
                GROUP BY sid.product_id
             ) imports ON imports.product_id = p.id
             LEFT JOIN (
                SELECT product_id, SUM(qty_delta) AS delta
                FROM stock_adjustments
                WHERE adjusted_at >= ?
                  AND adjusted_at < datetime(?, '+1 day')
                GROUP BY product_id
             ) adjs ON adjs.product_id = p.id
             WHERE p.track_stock = 1
             ORDER BY COALESCE(sales.qty, 0) DESC, p.name ASC`
         )
         .all(fromDate, toDate, fromDate, toDate, fromDate, toDate) as {
         product_id: number;
         product_name: string;
         category_name: string;
         current_stock: number;
         sold: number;
         imported: number;
         adjustment_delta: number;
      }[];
   },

   /**
    * List sản phẩm đã bán trong khoảng + nhập trong kỳ + tồn hiện tại.
    * Dùng cho trang Inventory tab "Đã bán" + Excel export riêng.
    * Sản phẩm chưa có HĐ nhưng có nhập trong kỳ → KHÔNG hiện ở đây
    * (vì query nguồn vẫn là invoices). Inventory snapshot full → dùng getInventorySnapshot.
    */
   getSoldProductsWithStock(
      fromDate: string,
      toDate: string
   ): {
      product_id: number;
      product_name: string;
      category_name: string;
      qty: number;
      revenue: number;
      imported: number;
      track_stock: number;
      stock_qty: number;
   }[] {
      const db = getDb();
      return db
         .prepare(
            `SELECT
              p.id                       AS product_id,
              p.name                     AS product_name,
              c.name                     AS category_name,
              SUM(od.quantity)           AS qty,
              SUM(od.line_total)         AS revenue,
              COALESCE(imp.qty_in, 0)    AS imported,
              p.track_stock              AS track_stock,
              p.stock_qty                AS stock_qty
             FROM invoices i
             JOIN order_details od ON od.order_id = i.order_id
             JOIN products p       ON p.id = od.product_id
             JOIN categories c     ON c.id = p.category_id
             LEFT JOIN (
                SELECT sid.product_id, SUM(sid.quantity) AS qty_in
                FROM stock_imports si
                JOIN stock_import_details sid ON sid.import_id = si.id
                WHERE si.imported_at >= ?
                  AND si.imported_at < datetime(?, '+1 day')
                GROUP BY sid.product_id
             ) imp ON imp.product_id = p.id
             WHERE i.is_voided = 0
               AND i.paid_at >= ?
               AND i.paid_at < datetime(?, '+1 day')
             GROUP BY p.id
             ORDER BY qty DESC, revenue DESC`
         )
         .all(fromDate, toDate, fromDate, toDate) as {
         product_id: number;
         product_name: string;
         category_name: string;
         qty: number;
         revenue: number;
         imported: number;
         track_stock: number;
         stock_qty: number;
      }[];
   },
};
