// gocnho — Shared types (dùng chung main process + renderer)

// ============ Enums ============
export const TableType = {
   Billiard: 1,
   Coffee: 2,
} as const;
export type TableType = (typeof TableType)[keyof typeof TableType];

export const OrderStatus = {
   Pending: 0,
   Paid: 1,
   Cancelled: 2,
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const PaymentMethod = {
   Cash: 'cash',
   Transfer: 'transfer',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentMethodLabel: Record<PaymentMethod, string> = {
   cash: 'Tiền mặt',
   transfer: 'Chuyển khoản',
};

// ============ Entities ============
export interface Table {
   id: number;
   name: string;
   type: TableType;
   hourly_rate: number;
   is_occupied: number;     // 0 | 1
   note: string | null;
   is_deleted: number;      // 0 | 1
   created_at: string;
}

export interface Category {
   id: number;
   name: string;
   is_hidden: number;
   created_at: string;
}

export interface Product {
   id: number;
   name: string;
   category_id: number;
   price: number;
   image_file: string | null;
   track_stock: number;     // 0 | 1
   stock_qty: number;
   is_hidden: number;
   created_at: string;
   updated_at: string;
}

export interface Order {
   id: number;
   table_id: number;
   status: OrderStatus;
   food_amount: number;
   bida_amount: number;
   total_amount: number;
   cancel_reason: string | null;
   opened_at: string;
   closed_at: string | null;
}

export interface OrderDetail {
   id: number;
   order_id: number;
   product_id: number;
   quantity: number;
   unit_price: number;
   line_total: number;
   created_at: string;
}

export interface BidaSession {
   id: number;
   table_id: number;
   order_id: number;
   hourly_rate: number;
   started_at: string;
   ended_at: string | null;
   duration_minutes: number | null;
   fee: number | null;
}

export interface Invoice {
   id: number;
   invoice_no: string;
   order_id: number;
   table_id: number;
   table_name_snap: string;
   food_amount: number;
   bida_amount: number;
   total_amount: number;
   payment_method: PaymentMethod;     // 'cash' | 'transfer'
   is_voided: number;
   voided_at: string | null;
   void_reason: string | null;
   updated_at: string | null;
   paid_at: string;
}

export interface StockImport {
   id: number;
   note: string | null;
   imported_at: string;
}

export interface StockImportDetail {
   id: number;
   import_id: number;
   product_id: number;
   quantity: number;
}

export interface StockAdjustment {
   id: number;
   product_id: number;
   qty_before: number;
   qty_after: number;
   qty_delta: number;
   reason: string | null;
   adjusted_at: string;
}

// ============ DTOs (input/output IPC) ============
export interface CreateTableInput {
   name: string;
   type: TableType;
   hourly_rate?: number;
   note?: string;
}

export interface UpdateTableInput {
   id: number;
   name?: string;
   hourly_rate?: number;
   note?: string;
}

export interface CreateCategoryInput {
   name: string;
}

export interface CreateProductInput {
   name: string;
   category_id: number;
   price: number;
   image_file?: string;
   track_stock?: boolean;
   stock_qty?: number;
}

export interface UpdateProductInput {
   id: number;
   name?: string;
   category_id?: number;
   price?: number;
   image_file?: string | null;
   track_stock?: boolean;
   stock_qty?: number;
}

export interface AddOrderItemInput {
   order_id: number;
   product_id: number;
   quantity: number;
}

export interface UpdateOrderItemInput {
   detail_id: number;
   quantity: number;
}

export interface CancelOrderInput {
   order_id: number;
   reason?: string;
}

export interface CheckoutInput {
   order_id: number;
   payment_method: PaymentMethod;
}

export interface CheckoutResult {
   invoice_id: number;
   invoice_no: string;
}

export interface CreateStockImportInput {
   note?: string;
   items: { product_id: number; quantity: number }[];
}

export interface AdjustStockInput {
   product_id: number;
   qty_after: number;
   reason?: string;
}

export interface EditInvoiceItem {
   product_id: number;
   quantity: number;
   /** Nếu cung cấp, giữ snapshot. Nếu không, dùng giá hiện tại của product. */
   unit_price?: number;
}

export interface EditInvoiceSession {
   id: number;
   ended_at: string;          // 'YYYY-MM-DD HH:MM:SS'
}

export interface EditInvoiceInput {
   invoice_id: number;
   items: EditInvoiceItem[];
   sessions?: EditInvoiceSession[];
   payment_method?: PaymentMethod;
}

// ============ Stats ============
export interface RevenueBreakdown {
   food: number;
   bida: number;
   total: number;
}

export interface RevenueByMethod {
   cash: number;
   transfer: number;
}

export interface TopProductRow {
   product_id: number;
   product_name: string;
   category_name: string;
   qty: number;
   revenue: number;
}

export interface CategoryRow {
   category_id: number;
   category_name: string;
   qty: number;
   revenue: number;
}

export interface StatsForRange {
   from_date: string;            // YYYY-MM-DD
   to_date: string;              // YYYY-MM-DD
   revenue: RevenueBreakdown;
   revenue_by_method: RevenueByMethod;
   invoice_count: number;
   product_count: number;        // SUM(qty) các món đã bán
   top_products: TopProductRow[];
   by_category: CategoryRow[];
}

export interface DailyRevenueRow {
   date: string;                 // YYYY-MM-DD
   invoice_count: number;
   product_qty: number;          // SUM qty món đã bán trong ngày
   food: number;
   bida: number;
   total: number;
}

export interface SoldProductRow {
   product_id: number;
   product_name: string;
   category_name: string;
   qty: number;                  // xuất trong kỳ
   revenue: number;
   imported: number;             // nhập trong kỳ
   track_stock: number;          // 0 | 1
   stock_qty: number;            // tồn hiện tại
}

export interface InventorySnapshotRow {
   product_id: number;
   product_name: string;
   category_name: string;
   current_stock: number;        // tồn hiện tại
   sold: number;                 // xuất trong kỳ (từ HĐ Paid không voided)
   imported: number;             // nhập trong kỳ (từ phiếu nhập)
   adjustment_delta: number;     // Σ qty_delta điều chỉnh trong kỳ
   beginning_stock: number;      // tính: current + sold - imported - adjustment_delta
}

// ============ Excel export ============
export interface ExportRangeInput {
   from_date: string;
   to_date: string;
   /** Tên file đề xuất (không bao gồm extension). */
   suggested_name?: string;
}

export interface ExportResult {
   success?: boolean;
   canceled?: boolean;
   filePath?: string;
   error?: string;
}

// ============ Backup ============
export interface BackupFileInfo {
   name: string;
   path: string;
   size: number;
   timestamp: string;        // 'YYYY-MM-DD HH:MM'
   date: string;             // 'YYYY-MM-DD'
   month: string;            // 'YYYY-MM'
}

export interface BackupNowResult {
   success: boolean;
   filename?: string;
   error?: string;
   retention?: { deleted: string[] };
}

// ============ View models (joined) ============
export interface OrderWithDetails extends Order {
   details: (OrderDetail & { product_name: string })[];
   bida_sessions: BidaSession[];
}

export interface TableWithStatus extends Table {
   current_order?: OrderWithDetails | null;
}

export interface ProductWithCategory extends Product {
   category_name: string;
}

export interface InvoiceWithItems extends Invoice {
   details: (OrderDetail & { product_name: string })[];
   bida_sessions: BidaSession[];
}
