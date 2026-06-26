import { app, BrowserWindow, Menu, ipcMain } from 'electron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { autoUpdater } from 'electron-updater';
import { initDb, getDb } from './database';
import { initializeSettingsFile, readSettings, writeSettings } from './database/setting.json';
import {
   backupNow,
   listBackups,
   openBackupFolder,
   pickAndRestore,
   startAutoBackup,
} from './services/backup';
import { installFileLogger, openLogFolder } from './services/log';

// Repositories
import { TablesRepo } from './database/repositories/tables.repo';
import { CategoriesRepo } from './database/repositories/categories.repo';
import { ProductsRepo } from './database/repositories/products.repo';
import { OrdersRepo } from './database/repositories/orders.repo';
import { BidaSessionsRepo } from './database/repositories/bida-sessions.repo';
import { InvoicesRepo } from './database/repositories/invoices.repo';
import { StockRepo } from './database/repositories/stock.repo';
import { StatsRepo } from './database/repositories/stats.repo';

// Services
import { checkoutOrder } from './services/checkout';
import { getProductImageDataUrl, pickAndProcessProductImage } from './services/image-upload';
import {
   exportInvoicesXlsx,
   exportSoldProductsXlsx,
   exportStatsReportXlsx,
} from './services/excel-export';
import { exportMenuMigration } from './services/menu-export';
import { cleanForShipping } from './services/cleanup';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.dirname(currentDir);

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];
export const MAIN_DIST = path.join(appRoot, 'dist-electron');
export const RENDERER_DIST = path.join(appRoot, 'dist');

const publicPath = VITE_DEV_SERVER_URL ? path.join(appRoot, 'public') : RENDERER_DIST;

let win: BrowserWindow | null;

if (!app.requestSingleInstanceLock()) {
   app.quit();
   process.exit(0);
}

app.on('second-instance', () => {
   if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
   }
});

function createWindow() {
   win = new BrowserWindow({
      title: 'gocnho',
      icon: path.join(publicPath, 'favicon.ico'),
      webPreferences: {
         preload: path.join(currentDir, 'preload.mjs'),
         sandbox: false,
         contextIsolation: true,
         spellcheck: false,
      },
   });

   win.maximize();

   win.webContents.on('did-finish-load', () => {
      win?.webContents.send('main-process-message', new Date().toLocaleString());
   });

   if (VITE_DEV_SERVER_URL) {
      win.loadURL(VITE_DEV_SERVER_URL);
   } else {
      win.loadFile(path.join(RENDERER_DIST, 'index.html'));
   }
}

app.on('window-all-closed', () => {
   if (process.platform !== 'darwin') {
      app.quit();
      win = null;
   }
});

app.on('activate', () => {
   if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
   }
});

// ============ Auto-updater ============
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

function sendUpdateMessage(channel: string, data?: unknown) {
   if (win && !win.isDestroyed()) {
      win.webContents.send(channel, data);
   }
}

autoUpdater.on('checking-for-update', () => sendUpdateMessage('update:checking'));
autoUpdater.on('update-available', (info) => sendUpdateMessage('update:available', info));
autoUpdater.on('update-not-available', (info) => sendUpdateMessage('update:not-available', info));
autoUpdater.on('error', (err) =>
   sendUpdateMessage('update:error', err ? err.message : 'Unknown error')
);
autoUpdater.on('download-progress', (progressObj) => {
   sendUpdateMessage('update:download-progress', {
      percent: progressObj.percent,
      bytesPerSecond: progressObj.bytesPerSecond,
      transferred: progressObj.transferred,
      total: progressObj.total,
   });
});
autoUpdater.on('update-downloaded', (info) => sendUpdateMessage('update:downloaded', info));

// ============ Helper: wrap repo handler để catch error → trả về object có .error ============
function wrap<T>(fn: () => T): T | { error: string } {
   try {
      return fn();
   } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('[ipc]', msg);
      return { error: msg };
   }
}

// ============ Register IPC handlers ============
function registerIpcHandlers() {
   // ----- Settings -----
   ipcMain.handle('settings:read', async () => readSettings());
   ipcMain.handle('settings:write', async (_, settings) => writeSettings(settings));

   // ----- System -----
   ipcMain.handle('system:backup-now', async () => backupNow('manual'));
   ipcMain.handle('system:list-backups', () => wrap(() => listBackups()));
   ipcMain.handle('system:open-backup-folder', () => openBackupFolder());
   ipcMain.handle('system:restore', async () => pickAndRestore());
   ipcMain.handle('system:open-log-folder', () => openLogFolder());

   // ----- Auto-update -----
   ipcMain.handle('update:check', () => autoUpdater.checkForUpdates());
   ipcMain.handle('update:download', () => autoUpdater.downloadUpdate());
   ipcMain.handle('update:install', () => autoUpdater.quitAndInstall(false, true));

   // ----- Tables -----
   ipcMain.handle('tables:list', () => wrap(() => TablesRepo.list()));
   ipcMain.handle('tables:list-all', () => wrap(() => TablesRepo.listAll()));
   ipcMain.handle('tables:get', (_, id: number) => wrap(() => TablesRepo.getById(id)));
   ipcMain.handle('tables:create', (_, input) => wrap(() => TablesRepo.create(input)));
   ipcMain.handle('tables:update', (_, input) => wrap(() => TablesRepo.update(input)));
   ipcMain.handle('tables:delete', (_, id: number) => wrap(() => TablesRepo.softDelete(id)));
   ipcMain.handle('tables:restore', (_, id: number) => wrap(() => TablesRepo.restore(id)));

   // ----- Categories -----
   ipcMain.handle('categories:list', () => wrap(() => CategoriesRepo.list()));
   ipcMain.handle('categories:list-all', () => wrap(() => CategoriesRepo.listAll()));
   ipcMain.handle('categories:create', (_, input) => wrap(() => CategoriesRepo.create(input)));
   ipcMain.handle('categories:rename', (_, id: number, name: string) =>
      wrap(() => CategoriesRepo.rename(id, name))
   );
   ipcMain.handle('categories:hide', (_, id: number) => wrap(() => CategoriesRepo.hide(id)));
   ipcMain.handle('categories:restore', (_, id: number) => wrap(() => CategoriesRepo.restore(id)));
   ipcMain.handle('categories:hard-delete', (_, id: number) =>
      wrap(() => CategoriesRepo.hardDelete(id))
   );

   // ----- Products -----
   ipcMain.handle('products:list', (_, opts) => wrap(() => ProductsRepo.list(opts)));
   ipcMain.handle('products:list-hidden', () => wrap(() => ProductsRepo.listHidden()));
   ipcMain.handle('products:get', (_, id: number) => wrap(() => ProductsRepo.getById(id)));
   ipcMain.handle('products:create', (_, input) => wrap(() => ProductsRepo.create(input)));
   ipcMain.handle('products:update', (_, input) => wrap(() => ProductsRepo.update(input)));
   ipcMain.handle('products:hide', (_, id: number) => wrap(() => ProductsRepo.hide(id)));
   ipcMain.handle('products:restore', (_, id: number) => wrap(() => ProductsRepo.restore(id)));
   ipcMain.handle('products:hard-delete', (_, id: number) =>
      wrap(() => ProductsRepo.hardDelete(id))
   );
   ipcMain.handle('products:low-stock', () => wrap(() => ProductsRepo.getLowStock()));
   ipcMain.handle('products:upload-image', (_, productId: number) =>
      pickAndProcessProductImage(productId)
   );
   ipcMain.handle('products:get-image-data-url', (_, filename: string) =>
      getProductImageDataUrl(filename)
   );

   // ----- Orders -----
   ipcMain.handle('orders:get-pending-by-table', (_, tableId: number) =>
      wrap(() => OrdersRepo.getPendingByTable(tableId))
   );
   ipcMain.handle('orders:get-or-create-pending', (_, tableId: number) =>
      wrap(() => OrdersRepo.getOrCreatePending(tableId))
   );
   ipcMain.handle('orders:get-with-details', (_, orderId: number) =>
      wrap(() => OrdersRepo.getWithDetails(orderId))
   );
   ipcMain.handle('orders:add-item', (_, input) => wrap(() => OrdersRepo.addItem(input)));
   ipcMain.handle('orders:update-item-qty', (_, input) =>
      wrap(() => OrdersRepo.updateItemQuantity(input))
   );
   ipcMain.handle('orders:remove-item', (_, detailId: number) =>
      wrap(() => OrdersRepo.removeItem(detailId))
   );
   ipcMain.handle('orders:clear-items', (_, orderId: number) =>
      wrap(() => OrdersRepo.clearItems(orderId))
   );
   ipcMain.handle('orders:cancel', (_, input) => wrap(() => OrdersRepo.cancel(input)));

   // ----- Bida Sessions -----
   ipcMain.handle('bida:list-by-table', (_, tableId: number) =>
      wrap(() => BidaSessionsRepo.listByTable(tableId))
   );
   ipcMain.handle('bida:list-by-order', (_, orderId: number) =>
      wrap(() => BidaSessionsRepo.listByOrder(orderId))
   );
   ipcMain.handle('bida:get-running', (_, tableId: number) =>
      wrap(() => BidaSessionsRepo.getRunningByTable(tableId))
   );
   ipcMain.handle('bida:start', (_, tableId: number) =>
      wrap(() => BidaSessionsRepo.start(tableId))
   );
   ipcMain.handle('bida:end', (_, sessionId: number) =>
      wrap(() => BidaSessionsRepo.end(sessionId))
   );
   ipcMain.handle('bida:update-start-time', (_, sessionId: number, newStartedAt: string) =>
      wrap(() => BidaSessionsRepo.updateStartTime(sessionId, newStartedAt))
   );

   // ----- Checkout -----
   ipcMain.handle('checkout:perform', (_, orderId: number, paymentMethod?: 'cash' | 'transfer') =>
      wrap(() => checkoutOrder(getDb(), orderId, paymentMethod ?? 'cash'))
   );

   // ----- Invoices -----
   ipcMain.handle('invoices:list-by-date-range', (_, fromDate: string, toDate: string) =>
      wrap(() => InvoicesRepo.listByDateRange(fromDate, toDate))
   );
   ipcMain.handle('invoices:list-today', () => wrap(() => InvoicesRepo.listToday()));
   ipcMain.handle('invoices:get-with-items', (_, id: number) =>
      wrap(() => InvoicesRepo.getWithItems(id))
   );
   ipcMain.handle('invoices:void', (_, id: number, reason?: string) =>
      wrap(() => InvoicesRepo.void(id, reason))
   );
   ipcMain.handle('invoices:edit', (_, input) => wrap(() => InvoicesRepo.editPaid(input)));

   // ----- Stats -----
   ipcMain.handle('stats:get-range', (_, fromDate: string, toDate: string) =>
      wrap(() => StatsRepo.getRangeStats(fromDate, toDate))
   );
   ipcMain.handle('stats:get-daily', (_, fromDate: string, toDate: string) =>
      wrap(() => StatsRepo.getDailyRevenue(fromDate, toDate))
   );
   ipcMain.handle('stats:sold-products', (_, fromDate: string, toDate: string) =>
      wrap(() => StatsRepo.getSoldProductsWithStock(fromDate, toDate))
   );

   // ----- Excel export -----
   ipcMain.handle('export:invoices', async (_, input) => {
      try {
         return await exportInvoicesXlsx(getDb(), input);
      } catch (err) {
         const msg = err instanceof Error ? err.message : String(err);
         console.error('[ipc] export:invoices', msg);
         return { error: msg };
      }
   });
   ipcMain.handle('export:stats', async (_, input) => {
      try {
         return await exportStatsReportXlsx(getDb(), input);
      } catch (err) {
         const msg = err instanceof Error ? err.message : String(err);
         console.error('[ipc] export:stats', msg);
         return { error: msg };
      }
   });
   ipcMain.handle('export:sold-products', async (_, input) => {
      try {
         return await exportSoldProductsXlsx(input);
      } catch (err) {
         const msg = err instanceof Error ? err.message : String(err);
         console.error('[ipc] export:sold-products', msg);
         return { error: msg };
      }
   });
   ipcMain.handle('menu:export-migration', async () => {
      try {
         return await exportMenuMigration();
      } catch (err) {
         const msg = err instanceof Error ? err.message : String(err);
         console.error('[ipc] menu:export-migration', msg);
         return { error: msg };
      }
   });

   ipcMain.handle('system:clean-for-shipping', () => wrap(() => cleanForShipping()));

   // ----- Stock -----
   ipcMain.handle('stock:create-import', (_, input) => wrap(() => StockRepo.createImport(input)));
   ipcMain.handle('stock:list-imports', (_, opts) => wrap(() => StockRepo.listImports(opts)));
   ipcMain.handle('stock:get-import', (_, id: number) =>
      wrap(() => StockRepo.getImportWithDetails(id))
   );
   ipcMain.handle('stock:update-import-detail', (_, detailId: number, newQty: number) =>
      wrap(() => StockRepo.updateImportDetail(detailId, newQty))
   );
   ipcMain.handle('stock:delete-import', (_, importId: number) =>
      wrap(() => StockRepo.deleteImport(importId))
   );
   ipcMain.handle('stock:adjust', (_, input) => wrap(() => StockRepo.adjustStock(input)));
   ipcMain.handle('stock:list-adjustments', (_, productId?: number) =>
      wrap(() => StockRepo.listAdjustments(productId))
   );
}

// ============ App ready ============
app.whenReady().then(async () => {
   try {
      installFileLogger();
      initDb();
      await initializeSettingsFile();
      registerIpcHandlers();
      startAutoBackup();
   } catch (error) {
      console.error('[gocnho] Khởi tạo thất bại:', error);
   }

   Menu.setApplicationMenu(null);
   createWindow();

   if (!VITE_DEV_SERVER_URL) {
      autoUpdater.checkForUpdatesAndNotify();
   }
});
