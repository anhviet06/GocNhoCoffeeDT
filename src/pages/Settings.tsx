import { useCallback, useEffect, useState } from 'react';
import {
   AlertTriangle,
   CheckCircle,
   Database,
   Download,
   Eraser,
   FileCode,
   FileText,
   FolderOpen,
   Info,
   Moon,
   Package,
   RefreshCw,
   Save,
   Sun,
   Upload,
   X,
} from 'lucide-react';
import type { BackupFileInfo } from '../shared/types';
import { fmtDayHm, isError } from '../utils';
import { dialog } from '../components/Dialog';

type UpdateState =
   | { phase: 'idle' }
   | { phase: 'checking' }
   | { phase: 'upToDate'; version: string }
   | { phase: 'available'; version: string }
   | { phase: 'downloading'; percent: number }
   | { phase: 'ready' }
   | { phase: 'error'; message: string };

function fmtSize(bytes: number): string {
   if (bytes < 1024) return `${bytes} B`;
   if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
   return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Settings() {
   const [theme, setTheme] = useState<'light' | 'dark'>('light');
   const [backups, setBackups] = useState<BackupFileInfo[]>([]);
   const [error, setError] = useState<string | null>(null);
   const [notice, setNotice] = useState<string | null>(null);
   const [busy, setBusy] = useState(false);
   const [updateState, setUpdateState] = useState<UpdateState>({ phase: 'idle' });

   const version = (import.meta.env as { PACKAGE_VERSION?: string }).PACKAGE_VERSION ?? '0.1.0';

   const reloadBackups = useCallback(async () => {
      const r = await window.api.listBackups();
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setBackups(r);
   }, []);

   useEffect(() => {
      (async () => {
         const s = await window.api.readSettings();
         if (s?.theme) setTheme(s.theme);
      })();
      reloadBackups();
   }, [reloadBackups]);

   const toggleTheme = async () => {
      const next = theme === 'light' ? 'dark' : 'light';
      setTheme(next);
      document.documentElement.classList.toggle('dark', next === 'dark');
      await window.api.writeSettings({ theme: next });
   };

   const backupNow = async () => {
      setBusy(true);
      try {
         const r = await window.api.backupNow();
         if (!r.success) {
            setError(r.error ?? 'Backup thất bại.');
            return;
         }
         setError(null);
         setNotice(`Đã backup → ${r.filename}`);
         await reloadBackups();
      } finally {
         setBusy(false);
      }
   };

   const openBackupFolder = async () => {
      const r = await window.api.openBackupFolder();
      if (!r.success) setError(r.error ?? 'Không mở được folder.');
   };

   const openLogFolder = async () => {
      const r = await window.api.openLogFolder();
      if (!r.success) setError(r.error ?? 'Không mở được folder.');
   };

   const restore = async () => {
      const first = await dialog.confirm({
         title: 'Khôi phục dữ liệu',
         message:
            'Restore sẽ ĐÈ toàn bộ dữ liệu hiện tại bằng file backup được chọn. App sẽ tự khởi động lại.\n\nBạn có chắc?',
         tone: 'warning',
         confirmText: 'Tiếp tục',
      });
      if (!first) return;
      const second = await dialog.confirm({
         title: 'Xác nhận lần 2',
         message: 'Dữ liệu hiện tại sẽ bị thay thế và KHÔNG khôi phục được. Tiếp tục?',
         tone: 'danger',
         confirmText: 'Tôi hiểu, khôi phục',
      });
      if (!second) return;

      const r = await window.api.restoreData();
      if (r.error) {
         setError(r.error);
         return;
      }
      if (r.canceled) return;
      // Nếu thành công, app sẽ tự restart trong main process.
   };

   const cleanForShipping = async () => {
      const first = await dialog.confirm({
         title: 'Dọn sạch để ship',
         message:
            'Sẽ XÓA VĨNH VIỄN:\n' +
            '• Toàn bộ hóa đơn / đơn / phiên bida / phiếu nhập / điều chỉnh tồn\n' +
            '• Counter số HĐ (đếm lại từ 001)\n' +
            '• Sản phẩm test: "Cafe đen (test)", "bánh"\n' +
            '• Danh mục test: "Cà phê" (nếu không còn sản phẩm thuộc nó)\n\n' +
            'Tồn kho mọi sản phẩm = 0. Mọi bàn = trống.\n\n' +
            'KHÔNG khôi phục được. Hãy "Backup ngay" trước nếu cần phòng hờ.',
         tone: 'danger',
         confirmText: 'Tiếp tục',
      });
      if (!first) return;

      const second = await dialog.confirm({
         title: 'XÁC NHẬN LẦN 2',
         message: 'Bạn chắc chắn muốn dọn sạch toàn bộ dữ liệu giao dịch?',
         tone: 'danger',
         confirmText: 'Tôi hiểu, dọn sạch',
      });
      if (!second) return;

      setBusy(true);
      try {
         const r = await window.api.cleanForShipping();
         if (isError(r)) {
            setError(r.error);
            return;
         }
         setError(null);
         await dialog.alert({
            title: 'Đã dọn sạch',
            message:
               `Đã xóa:\n` +
               `• ${r.stats.invoices_deleted} hóa đơn\n` +
               `• ${r.stats.orders_deleted} đơn hàng\n` +
               `• ${r.stats.sessions_deleted} phiên bida\n` +
               `• ${r.stats.imports_deleted} phiếu nhập\n` +
               `• ${r.stats.adjustments_deleted} lượt điều chỉnh\n` +
               `• ${r.stats.products_deleted} sản phẩm test\n` +
               `• ${r.stats.categories_deleted} danh mục test\n\n` +
               `Giờ bạn có thể bấm "Xuất menu .sql" để gen migration sạch.`,
            tone: 'success',
         });
         await reloadBackups();
      } finally {
         setBusy(false);
      }
   };

   const exportMenuMigration = async () => {
      const ok = await dialog.confirm({
         title: 'Xuất menu thành migration',
         message:
            'Sẽ tạo file SQL chứa toàn bộ danh mục + sản phẩm hiện tại.\n\n' +
            'Sau khi lưu, drop file vào thư mục migrations/ rồi chạy npm run build:win → installer mới sẽ tự seed menu lúc cài.\n\n' +
            'Không bao gồm hóa đơn / nhập / tồn / ảnh — fresh install sẽ sạch.',
         tone: 'primary',
         confirmText: 'Tiếp tục',
      });
      if (!ok) return;
      setBusy(true);
      try {
         const r = await window.api.exportMenuMigration();
         if (r.error) {
            setError(r.error);
            return;
         }
         if (r.canceled) return;
         setError(null);
         setNotice(`Đã tạo migration: ${r.filePath}`);
         await dialog.alert({
            title: 'Hoàn tất',
            message:
               `File: ${r.filePath}\n\n` +
               `Bước tiếp theo:\n` +
               `1. Nếu file CHƯA ở thư mục migrations/ → copy/move vào đó\n` +
               `2. Build installer: npm run build:win\n` +
               `3. Ship file .exe cho quán → cài là có menu`,
            tone: 'success',
         });
      } finally {
         setBusy(false);
      }
   };

   useEffect(() => {
      let mounted = true;
      window.ipcRenderer.on('update:checking', () => {
         if (mounted) setUpdateState({ phase: 'checking' });
      });
      window.ipcRenderer.on('update:available', (_e, data) => {
         if (!mounted) return;
         const info = data as { version: string };
         setUpdateState({ phase: 'available', version: info.version });
      });
      window.ipcRenderer.on('update:not-available', (_e, data) => {
         if (!mounted) return;
         const info = data as { version: string };
         setUpdateState({ phase: 'upToDate', version: info.version });
      });
      window.ipcRenderer.on('update:error', (_e, data) => {
         if (mounted) setUpdateState({ phase: 'error', message: String(data) });
      });
      window.ipcRenderer.on('update:download-progress', (_e, data) => {
         if (!mounted) return;
         const p = data as { percent: number };
         setUpdateState({ phase: 'downloading', percent: p.percent });
      });
      window.ipcRenderer.on('update:downloaded', () => {
         if (mounted) setUpdateState({ phase: 'ready' });
      });
      return () => { mounted = false; };
   }, []);

   const checkUpdate = async () => {
      setUpdateState({ phase: 'checking' });
      try {
         await window.api.checkForUpdate();
      } catch (err) {
         setUpdateState({ phase: 'error', message: err instanceof Error ? err.message : String(err) });
      }
   };

   const doDownloadUpdate = async () => {
      const versionStr = updateState.phase === 'available' ? ` v${updateState.version}` : '';
      const confirmed = await dialog.confirm({
         title: 'Xác nhận tải về',
         message: `Sẽ tải về phiên bản mới${versionStr}.\nApp sẽ khởi động lại sau khi tải xong và bạn xác nhận cài đặt.\n\nTiến hành tải?`,
         tone: 'primary',
         confirmText: 'Tải về',
      });
      if (!confirmed) return;
      setUpdateState({ phase: 'downloading', percent: 0 });
      await window.api.downloadUpdate();
   };

   return (
      <div className="p-6 space-y-4 max-w-3xl">
         <div>
            <h1 className="text-3xl font-bold text-[#1F1610]">Cấu hình</h1>
            <p className="text-sm text-[#7A6F65]">Backup, theme, log, cập nhật</p>
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
               <span>{error}</span>
               <button onClick={() => setError(null)} className="p-1 hover:bg-red-100 rounded">
                  <X className="w-3.5 h-3.5" />
               </button>
            </div>
         )}
         {notice && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center justify-between">
               <span>{notice}</span>
               <button onClick={() => setNotice(null)} className="p-1 hover:bg-emerald-100 rounded">
                  <X className="w-3.5 h-3.5" />
               </button>
            </div>
         )}

         {/* Theme */}
         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65] mb-3">
               Giao diện
            </div>
            <div className="flex items-center justify-between">
               <div className="flex items-center gap-3">
                  {theme === 'light' ? (
                     <Sun className="w-5 h-5 text-[#5A3D27]" />
                  ) : (
                     <Moon className="w-5 h-5 text-[#5A3D27]" />
                  )}
                  <div>
                     <div className="text-sm font-medium">
                        Chế độ {theme === 'light' ? 'sáng' : 'tối'}
                     </div>
                     <div className="text-xs text-[#7A6F65]">Áp dụng cho toàn bộ ứng dụng</div>
                  </div>
               </div>
               <button
                  onClick={toggleTheme}
                  className="px-3 py-1.5 rounded-lg text-sm font-medium bg-[#4A2E1E] text-white hover:bg-[#5C3924]"
               >
                  Chuyển
               </button>
            </div>
         </section>

         {/* Backup */}
         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4 space-y-3">
            <div className="flex items-center justify-between">
               <div className="flex items-center gap-2">
                  <Database className="w-4 h-4 text-[#5A3D27]" />
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65]">
                     Sao lưu dữ liệu
                  </div>
               </div>
               <span className="text-[10px] text-[#7A6F65]">
                  Auto daily 03:00 · giữ 7 bản gần + 6 tháng
               </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
               <button
                  onClick={backupNow}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium flex items-center gap-2 disabled:opacity-50"
               >
                  <Save className="w-4 h-4" /> Backup ngay
               </button>
               <button
                  onClick={openBackupFolder}
                  className="px-3 py-2 rounded-lg border border-[#E8E4DC] text-[#1F1610] text-sm hover:bg-[#F3EEE6] flex items-center gap-2"
               >
                  <FolderOpen className="w-4 h-4" /> Mở folder backup
               </button>
               <button
                  onClick={reloadBackups}
                  className="px-3 py-2 rounded-lg border border-[#E8E4DC] text-[#1F1610] text-sm hover:bg-[#F3EEE6] flex items-center gap-2"
               >
                  <RefreshCw className="w-4 h-4" /> Refresh
               </button>
               <button
                  onClick={restore}
                  className="ml-auto px-4 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-sm font-medium flex items-center gap-2"
               >
                  <Upload className="w-4 h-4" /> Khôi phục từ file…
               </button>
            </div>

            <div className="bg-[#FAF7F2] rounded-lg border border-[#E8E4DC] overflow-hidden">
               <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-[#7A6F65] flex items-center justify-between">
                  <span>Danh sách backup ({backups.length})</span>
                  {backups.length === 0 && (
                     <span className="italic text-[#A89684]">Chưa có backup nào</span>
                  )}
               </div>
               {backups.length > 0 && (
                  <div className="max-h-72 overflow-y-auto">
                     <table className="w-full text-xs">
                        <thead className="bg-white text-[#7A6F65]">
                           <tr>
                              <th className="text-left px-3 py-2 font-medium">Thời gian</th>
                              <th className="text-left px-3 py-2 font-medium">File</th>
                              <th className="text-right px-3 py-2 font-medium">Size</th>
                           </tr>
                        </thead>
                        <tbody>
                           {backups.map((b) => (
                              <tr key={b.name} className="border-t border-[#F3EEE6] bg-white">
                                 <td className="px-3 py-1.5 text-[#1F1610]">
                                    {fmtDayHm(b.timestamp + ':00')}
                                 </td>
                                 <td className="px-3 py-1.5 font-mono text-[10px] text-[#5A3D27]">
                                    {b.name}
                                 </td>
                                 <td className="px-3 py-1.5 text-right text-[#7A6F65]">
                                    {fmtSize(b.size)}
                                 </td>
                              </tr>
                           ))}
                        </tbody>
                     </table>
                  </div>
               )}
            </div>

            <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
               <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
               <span>
                  Khôi phục sẽ ĐÈ toàn bộ dữ liệu hiện tại. App tự backup safety trước khi đè (file{' '}
                  <code className="font-mono">pre-restore-*.db</code>) rồi restart.
               </span>
            </div>
         </section>

         {/* Đóng gói */}
         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4 space-y-3">
            <div className="flex items-center gap-2">
               <Package className="w-4 h-4 text-[#5A3D27]" />
               <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65]">
                  Đóng gói app cho quán khác
               </div>
            </div>

            <div className="flex items-start justify-between gap-3">
               <div className="text-sm text-[#7A6F65] flex-1">
                  <span className="font-medium text-[#1F1610]">B1.</span> Dọn sạch HĐ / nhập /
                  tồn / điều chỉnh + xóa item test → DB chuẩn để ship.
               </div>
               <button
                  onClick={cleanForShipping}
                  disabled={busy}
                  className="px-3 py-2 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-sm font-medium flex items-center gap-2 shrink-0 disabled:opacity-50"
               >
                  <Eraser className="w-4 h-4" /> Dọn sạch để ship
               </button>
            </div>

            <div className="flex items-start justify-between gap-3 pt-2 border-t border-[#F3EEE6]">
               <div className="text-sm text-[#7A6F65] flex-1">
                  <span className="font-medium text-[#1F1610]">B2.</span> Xuất menu hiện tại
                  thành <code className="font-mono text-xs">.sql</code> → drop vào{' '}
                  <code className="font-mono text-xs">migrations/</code> rồi build installer.
                  <div className="text-xs text-[#A89684] mt-1 italic">
                     Ảnh sản phẩm KHÔNG đi kèm (chủ quán tự upload lại).
                  </div>
               </div>
               <button
                  onClick={exportMenuMigration}
                  disabled={busy}
                  className="px-3 py-2 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-sm font-medium flex items-center gap-2 shrink-0 disabled:opacity-50"
               >
                  <FileCode className="w-4 h-4" /> Xuất menu .sql
               </button>
            </div>
         </section>

         {/* Log */}
         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4">
            <div className="flex items-center gap-2 mb-3">
               <FileText className="w-4 h-4 text-[#5A3D27]" />
               <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65]">
                  Log
               </div>
            </div>
            <div className="flex items-center justify-between gap-3">
               <div className="text-sm text-[#7A6F65]">
                  Log app ghi tự động vào file, rotate khi &gt;5MB (giữ 5 file cũ).
               </div>
               <button
                  onClick={openLogFolder}
                  className="px-3 py-2 rounded-lg border border-[#E8E4DC] text-[#1F1610] text-sm hover:bg-[#F3EEE6] flex items-center gap-2 shrink-0"
               >
                  <FolderOpen className="w-4 h-4" /> Mở folder log
               </button>
            </div>
         </section>

         {/* Auto-update */}
         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4">
            <div className="flex items-center gap-2 mb-3">
               <Download className="w-4 h-4 text-[#5A3D27]" />
               <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65]">
                  Cập nhật
               </div>
            </div>
            <div className="flex items-center justify-between gap-3">
               <div className="text-sm text-[#7A6F65]">
                  {updateState.phase === 'idle' && 'Tự động kiểm tra khi mở app. Có thể check thủ công.'}
                  {updateState.phase === 'checking' && 'Đang kiểm tra cập nhật...'}
                  {updateState.phase === 'upToDate' && (
                     <span className="flex items-center gap-1.5 text-emerald-700">
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        Đã là phiên bản mới nhất (v{updateState.version})
                     </span>
                  )}
                  {updateState.phase === 'available' && (
                     <span>
                        Có phiên bản mới:{' '}
                        <strong className="text-[#1F1610]">v{updateState.version}</strong>
                     </span>
                  )}
                  {updateState.phase === 'downloading' && (
                     <span>Đang tải về... {Math.round(updateState.percent)}%</span>
                  )}
                  {updateState.phase === 'ready' && (
                     <span className="text-[#4A2E1E] font-medium">
                        Đã tải xong. Sẵn sàng cài đặt.
                     </span>
                  )}
                  {updateState.phase === 'error' && (
                     <span className="text-red-600">Lỗi: {updateState.message}</span>
                  )}
               </div>
               <div className="flex items-center gap-2 shrink-0">
                  {updateState.phase === 'available' && (
                     <button
                        onClick={doDownloadUpdate}
                        className="px-3 py-2 rounded-lg bg-[#4A2E1E] text-white text-sm font-medium flex items-center gap-2 hover:bg-[#5C3924]"
                     >
                        <Download className="w-4 h-4" /> Tiến hành cập nhật
                     </button>
                  )}
                  {updateState.phase === 'ready' && (
                     <button
                        onClick={() => window.api.installUpdate()}
                        className="px-3 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium flex items-center gap-2 hover:bg-emerald-800"
                     >
                        <RefreshCw className="w-4 h-4" /> Cài và khởi động lại
                     </button>
                  )}
                  {updateState.phase !== 'available' &&
                     updateState.phase !== 'downloading' &&
                     updateState.phase !== 'ready' && (
                        <button
                           onClick={checkUpdate}
                           disabled={updateState.phase === 'checking'}
                           className="px-3 py-2 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-sm font-medium flex items-center gap-2 disabled:opacity-50"
                        >
                           <RefreshCw
                              className={`w-4 h-4${updateState.phase === 'checking' ? ' animate-spin' : ''}`}
                           />{' '}
                           Kiểm tra cập nhật
                        </button>
                     )}
               </div>
            </div>
            {updateState.phase === 'downloading' && (
               <div className="mt-3">
                  <div className="h-1.5 bg-[#E8E4DC] rounded-full overflow-hidden">
                     <div
                        className="h-full bg-[#4A2E1E] rounded-full transition-all duration-300"
                        style={{ width: `${updateState.percent}%` }}
                     />
                  </div>
               </div>
            )}
         </section>

         {/* About */}
         <section className="bg-white rounded-xl border border-[#E8E4DC] p-4">
            <div className="flex items-start gap-3">
               <Info className="w-5 h-5 text-[#5A3D27] shrink-0 mt-0.5" />
               <div className="text-sm">
                  <div>
                     <span className="text-[#7A6F65]">Tên:</span> Góc Nhỏ Coffee · POS Cà Phê + Bida
                  </div>
                  <div>
                     <span className="text-[#7A6F65]">Phiên bản:</span> v{version}
                  </div>
                  <div className="text-xs text-[#7A6F65] mt-1">
                     © {new Date().getFullYear()} anhviet06
                  </div>
               </div>
            </div>
         </section>
      </div>
   );
}
