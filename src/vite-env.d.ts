/// <reference types="vite/client" />

import type {
   Table,
   Category,
   Product,
   ProductWithCategory,
   Order,
   OrderDetail,
   OrderWithDetails,
   BidaSession,
   Invoice,
   InvoiceWithItems,
   StockImport,
   StockImportDetail,
   StockAdjustment,
   CreateTableInput,
   UpdateTableInput,
   CreateCategoryInput,
   CreateProductInput,
   UpdateProductInput,
   AddOrderItemInput,
   UpdateOrderItemInput,
   CancelOrderInput,
   CreateStockImportInput,
   AdjustStockInput,
   CheckoutResult,
   EditInvoiceInput,
   StatsForRange,
   DailyRevenueRow,
   ExportRangeInput,
   ExportResult,
   BackupFileInfo,
   BackupNowResult,
   PaymentMethod,
   SoldProductRow,
} from './shared/types';

/** Repo trả error → object có `.error: string`. UI cần check trước khi dùng. */
export type RepoResult<T> = T | { error: string };

declare global {
   interface Window {
      api: {
         // Settings
         readSettings: () => Promise<{ theme: 'light' | 'dark'; logRetentionMonths: number } | null>;
         writeSettings: (
            settings: unknown
         ) => Promise<{ success: boolean; error?: string }>;

         // System
         backupNow: () => Promise<BackupNowResult>;
         listBackups: () => Promise<RepoResult<BackupFileInfo[]>>;
         openBackupFolder: () => Promise<{ success: boolean; error?: string }>;
         restoreData: () => Promise<{ success?: boolean; canceled?: boolean; error?: string }>;
         openLogFolder: () => Promise<{ success: boolean; error?: string }>;

         // Auto-update
         checkForUpdate: () => Promise<void>;
         downloadUpdate: () => Promise<void>;
         installUpdate: () => Promise<void>;

         // Tables
         listTables: () => Promise<RepoResult<Table[]>>;
         listAllTables: () => Promise<RepoResult<Table[]>>;
         getTable: (id: number) => Promise<RepoResult<Table | undefined>>;
         createTable: (input: CreateTableInput) => Promise<RepoResult<Table>>;
         updateTable: (input: UpdateTableInput) => Promise<RepoResult<Table>>;
         deleteTable: (id: number) => Promise<RepoResult<{ success: boolean; error?: string }>>;
         restoreTable: (id: number) => Promise<RepoResult<void>>;

         // Categories
         listCategories: () => Promise<RepoResult<Category[]>>;
         listAllCategories: () => Promise<RepoResult<Category[]>>;
         createCategory: (input: CreateCategoryInput) => Promise<RepoResult<Category>>;
         renameCategory: (id: number, name: string) => Promise<RepoResult<Category>>;
         hideCategory: (id: number) => Promise<RepoResult<void>>;
         restoreCategory: (id: number) => Promise<RepoResult<void>>;
         hardDeleteCategory: (
            id: number
         ) => Promise<RepoResult<{ success: boolean; error?: string }>>;

         // Products
         listProducts: (opts?: {
            visibleOnly?: boolean;
            categoryId?: number;
            search?: string;
         }) => Promise<RepoResult<ProductWithCategory[]>>;
         listHiddenProducts: () => Promise<RepoResult<ProductWithCategory[]>>;
         getProduct: (id: number) => Promise<RepoResult<Product | undefined>>;
         createProduct: (input: CreateProductInput) => Promise<RepoResult<Product>>;
         updateProduct: (input: UpdateProductInput) => Promise<RepoResult<Product>>;
         hideProduct: (id: number) => Promise<RepoResult<void>>;
         restoreProduct: (id: number) => Promise<RepoResult<void>>;
         hardDeleteProduct: (
            id: number
         ) => Promise<RepoResult<{ success: boolean; error?: string }>>;
         getLowStockProducts: () => Promise<RepoResult<ProductWithCategory[]>>;
         uploadProductImage: (
            productId: number
         ) => Promise<{ filename?: string; canceled?: boolean; error?: string }>;
         getProductImageDataUrl: (filename: string) => Promise<string | null>;

         // Orders
         getPendingOrderByTable: (tableId: number) => Promise<RepoResult<Order | null>>;
         getOrCreatePendingOrder: (tableId: number) => Promise<RepoResult<Order>>;
         getOrderWithDetails: (orderId: number) => Promise<RepoResult<OrderWithDetails | null>>;
         addOrderItem: (input: AddOrderItemInput) => Promise<RepoResult<OrderDetail>>;
         updateOrderItemQty: (input: UpdateOrderItemInput) => Promise<RepoResult<OrderDetail>>;
         removeOrderItem: (detailId: number) => Promise<RepoResult<void>>;
         clearOrderItems: (orderId: number) => Promise<RepoResult<void>>;
         cancelOrder: (
            input: CancelOrderInput
         ) => Promise<RepoResult<{ success: boolean; error?: string }>>;

         // Bida sessions
         listBidaSessionsByTable: (tableId: number) => Promise<RepoResult<BidaSession[]>>;
         listBidaSessionsByOrder: (orderId: number) => Promise<RepoResult<BidaSession[]>>;
         getRunningBidaSession: (tableId: number) => Promise<RepoResult<BidaSession | null>>;
         startBidaSession: (tableId: number) => Promise<RepoResult<BidaSession>>;
         endBidaSession: (sessionId: number) => Promise<RepoResult<BidaSession>>;
         updateBidaStartTime: (
            sessionId: number,
            newStartedAt: string
         ) => Promise<RepoResult<BidaSession>>;

         // Checkout
         checkout: (
            orderId: number,
            paymentMethod?: PaymentMethod
         ) => Promise<RepoResult<CheckoutResult>>;

         // Invoices
         listInvoicesByDateRange: (
            fromDate: string,
            toDate: string
         ) => Promise<RepoResult<Invoice[]>>;
         listInvoicesToday: () => Promise<RepoResult<Invoice[]>>;
         getInvoiceWithItems: (id: number) => Promise<RepoResult<InvoiceWithItems | null>>;
         voidInvoice: (
            id: number,
            reason?: string
         ) => Promise<RepoResult<{ success: boolean; error?: string }>>;
         editInvoice: (
            input: EditInvoiceInput
         ) => Promise<RepoResult<{ success: boolean; error?: string }>>;

         // Stats
         getStatsForRange: (
            fromDate: string,
            toDate: string
         ) => Promise<RepoResult<StatsForRange>>;
         getDailyRevenue: (
            fromDate: string,
            toDate: string
         ) => Promise<RepoResult<DailyRevenueRow[]>>;
         getSoldProductsForRange: (
            fromDate: string,
            toDate: string
         ) => Promise<RepoResult<SoldProductRow[]>>;

         // Excel export
         exportInvoicesXlsx: (input: ExportRangeInput) => Promise<ExportResult>;
         exportStatsXlsx: (input: ExportRangeInput) => Promise<ExportResult>;
         exportSoldProductsXlsx: (input: ExportRangeInput) => Promise<ExportResult>;
         exportMenuMigration: () => Promise<ExportResult>;
         cleanForShipping: () => Promise<
            RepoResult<{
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
            }>
         >;

         // Stock
         createStockImport: (input: CreateStockImportInput) => Promise<RepoResult<StockImport>>;
         listStockImports: (opts?: {
            fromDate?: string;
            toDate?: string;
         }) => Promise<RepoResult<StockImport[]>>;
         getStockImport: (id: number) => Promise<
            RepoResult<{
               header: StockImport;
               details: (StockImportDetail & { product_name: string })[];
            } | null>
         >;
         updateStockImportDetail: (
            detailId: number,
            newQty: number
         ) => Promise<RepoResult<void>>;
         deleteStockImport: (importId: number) => Promise<RepoResult<void>>;
         adjustStock: (input: AdjustStockInput) => Promise<RepoResult<StockAdjustment>>;
         listStockAdjustments: (productId?: number) => Promise<RepoResult<StockAdjustment[]>>;
      };
      ipcRenderer: {
         on: (channel: string, listener: (event: unknown, ...args: unknown[]) => void) => void;
         off: (channel: string, ...args: unknown[]) => void;
         send: (channel: string, ...args: unknown[]) => void;
         invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
      };
   }
}

interface ImportMetaEnv {
   readonly PACKAGE_VERSION: string;
}

export {};
