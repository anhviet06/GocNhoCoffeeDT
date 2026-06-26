import { ipcRenderer, contextBridge } from 'electron';

// --------- Raw ipcRenderer (cho on/off/send/invoke trực tiếp) ---------
contextBridge.exposeInMainWorld('ipcRenderer', {
   on(...args: Parameters<typeof ipcRenderer.on>) {
      const [channel, listener] = args;
      return ipcRenderer.on(channel, (event, ...args) => listener(event, ...args));
   },
   off(...args: Parameters<typeof ipcRenderer.off>) {
      const [channel, ...omit] = args;
      return ipcRenderer.off(channel, ...omit);
   },
   send(...args: Parameters<typeof ipcRenderer.send>) {
      const [channel, ...omit] = args;
      return ipcRenderer.send(channel, ...omit);
   },
   invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
      const [channel, ...omit] = args;
      return ipcRenderer.invoke(channel, ...omit);
   },
});

// --------- Typed API ---------
contextBridge.exposeInMainWorld('api', {
   // Settings
   readSettings: () => ipcRenderer.invoke('settings:read'),
   writeSettings: (settings: unknown) => ipcRenderer.invoke('settings:write', settings),

   // System
   backupNow: () => ipcRenderer.invoke('system:backup-now'),
   listBackups: () => ipcRenderer.invoke('system:list-backups'),
   openBackupFolder: () => ipcRenderer.invoke('system:open-backup-folder'),
   restoreData: () => ipcRenderer.invoke('system:restore'),
   openLogFolder: () => ipcRenderer.invoke('system:open-log-folder'),

   // Auto-update
   checkForUpdate: () => ipcRenderer.invoke('update:check'),
   downloadUpdate: () => ipcRenderer.invoke('update:download'),
   installUpdate: () => ipcRenderer.invoke('update:install'),

   // Tables
   listTables: () => ipcRenderer.invoke('tables:list'),
   listAllTables: () => ipcRenderer.invoke('tables:list-all'),
   getTable: (id: number) => ipcRenderer.invoke('tables:get', id),
   createTable: (input: unknown) => ipcRenderer.invoke('tables:create', input),
   updateTable: (input: unknown) => ipcRenderer.invoke('tables:update', input),
   deleteTable: (id: number) => ipcRenderer.invoke('tables:delete', id),
   restoreTable: (id: number) => ipcRenderer.invoke('tables:restore', id),

   // Categories
   listCategories: () => ipcRenderer.invoke('categories:list'),
   listAllCategories: () => ipcRenderer.invoke('categories:list-all'),
   createCategory: (input: unknown) => ipcRenderer.invoke('categories:create', input),
   renameCategory: (id: number, name: string) =>
      ipcRenderer.invoke('categories:rename', id, name),
   hideCategory: (id: number) => ipcRenderer.invoke('categories:hide', id),
   restoreCategory: (id: number) => ipcRenderer.invoke('categories:restore', id),
   hardDeleteCategory: (id: number) => ipcRenderer.invoke('categories:hard-delete', id),

   // Products
   listProducts: (opts?: unknown) => ipcRenderer.invoke('products:list', opts),
   listHiddenProducts: () => ipcRenderer.invoke('products:list-hidden'),
   getProduct: (id: number) => ipcRenderer.invoke('products:get', id),
   createProduct: (input: unknown) => ipcRenderer.invoke('products:create', input),
   updateProduct: (input: unknown) => ipcRenderer.invoke('products:update', input),
   hideProduct: (id: number) => ipcRenderer.invoke('products:hide', id),
   restoreProduct: (id: number) => ipcRenderer.invoke('products:restore', id),
   hardDeleteProduct: (id: number) => ipcRenderer.invoke('products:hard-delete', id),
   getLowStockProducts: () => ipcRenderer.invoke('products:low-stock'),
   uploadProductImage: (productId: number) =>
      ipcRenderer.invoke('products:upload-image', productId),
   getProductImageDataUrl: (filename: string) =>
      ipcRenderer.invoke('products:get-image-data-url', filename),

   // Orders
   getPendingOrderByTable: (tableId: number) =>
      ipcRenderer.invoke('orders:get-pending-by-table', tableId),
   getOrCreatePendingOrder: (tableId: number) =>
      ipcRenderer.invoke('orders:get-or-create-pending', tableId),
   getOrderWithDetails: (orderId: number) =>
      ipcRenderer.invoke('orders:get-with-details', orderId),
   addOrderItem: (input: unknown) => ipcRenderer.invoke('orders:add-item', input),
   updateOrderItemQty: (input: unknown) => ipcRenderer.invoke('orders:update-item-qty', input),
   removeOrderItem: (detailId: number) => ipcRenderer.invoke('orders:remove-item', detailId),
   clearOrderItems: (orderId: number) => ipcRenderer.invoke('orders:clear-items', orderId),
   cancelOrder: (input: unknown) => ipcRenderer.invoke('orders:cancel', input),

   // Bida sessions
   listBidaSessionsByTable: (tableId: number) =>
      ipcRenderer.invoke('bida:list-by-table', tableId),
   listBidaSessionsByOrder: (orderId: number) =>
      ipcRenderer.invoke('bida:list-by-order', orderId),
   getRunningBidaSession: (tableId: number) => ipcRenderer.invoke('bida:get-running', tableId),
   startBidaSession: (tableId: number) => ipcRenderer.invoke('bida:start', tableId),
   endBidaSession: (sessionId: number) => ipcRenderer.invoke('bida:end', sessionId),
   updateBidaStartTime: (sessionId: number, newStartedAt: string) =>
      ipcRenderer.invoke('bida:update-start-time', sessionId, newStartedAt),

   // Checkout
   checkout: (orderId: number, paymentMethod?: 'cash' | 'transfer') =>
      ipcRenderer.invoke('checkout:perform', orderId, paymentMethod),

   // Invoices
   listInvoicesByDateRange: (fromDate: string, toDate: string) =>
      ipcRenderer.invoke('invoices:list-by-date-range', fromDate, toDate),
   listInvoicesToday: () => ipcRenderer.invoke('invoices:list-today'),
   getInvoiceWithItems: (id: number) => ipcRenderer.invoke('invoices:get-with-items', id),
   voidInvoice: (id: number, reason?: string) =>
      ipcRenderer.invoke('invoices:void', id, reason),
   editInvoice: (input: unknown) => ipcRenderer.invoke('invoices:edit', input),

   // Stats
   getStatsForRange: (fromDate: string, toDate: string) =>
      ipcRenderer.invoke('stats:get-range', fromDate, toDate),
   getDailyRevenue: (fromDate: string, toDate: string) =>
      ipcRenderer.invoke('stats:get-daily', fromDate, toDate),
   getSoldProductsForRange: (fromDate: string, toDate: string) =>
      ipcRenderer.invoke('stats:sold-products', fromDate, toDate),

   // Excel export
   exportInvoicesXlsx: (input: unknown) => ipcRenderer.invoke('export:invoices', input),
   exportStatsXlsx: (input: unknown) => ipcRenderer.invoke('export:stats', input),
   exportSoldProductsXlsx: (input: unknown) =>
      ipcRenderer.invoke('export:sold-products', input),
   exportMenuMigration: () => ipcRenderer.invoke('menu:export-migration'),
   cleanForShipping: () => ipcRenderer.invoke('system:clean-for-shipping'),

   // Stock
   createStockImport: (input: unknown) => ipcRenderer.invoke('stock:create-import', input),
   listStockImports: (opts?: unknown) => ipcRenderer.invoke('stock:list-imports', opts),
   getStockImport: (id: number) => ipcRenderer.invoke('stock:get-import', id),
   updateStockImportDetail: (detailId: number, newQty: number) =>
      ipcRenderer.invoke('stock:update-import-detail', detailId, newQty),
   deleteStockImport: (importId: number) => ipcRenderer.invoke('stock:delete-import', importId),
   adjustStock: (input: unknown) => ipcRenderer.invoke('stock:adjust', input),
   listStockAdjustments: (productId?: number) =>
      ipcRenderer.invoke('stock:list-adjustments', productId),
});
