import { useCallback, useEffect, useMemo, useState } from 'react';
import {
   Calendar,
   FileText,
   Minus,
   PackagePlus,
   Plus,
   Save,
   Trash2,
   X,
} from 'lucide-react';
import type {
   ProductWithCategory,
   StockImport,
   StockImportDetail,
} from '../shared/types';
import { fmtDayHm, isError, removeDiacritics } from '../utils';
import { dialog } from '../components/Dialog';

type ImportDetailWithName = StockImportDetail & { product_name: string };

function todayStr(): string {
   const d = new Date();
   const pad = (n: number) => String(n).padStart(2, '0');
   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function daysAgoStr(days: number): string {
   const d = new Date();
   d.setDate(d.getDate() - days);
   const pad = (n: number) => String(n).padStart(2, '0');
   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function Imports() {
   const [imports, setImports] = useState<StockImport[]>([]);
   const [fromDate, setFromDate] = useState(daysAgoStr(6));
   const [toDate, setToDate] = useState(todayStr());
   const [selected, setSelected] = useState<{
      header: StockImport;
      details: ImportDetailWithName[];
   } | null>(null);
   const [creating, setCreating] = useState(false);
   const [error, setError] = useState<string | null>(null);

   const reload = useCallback(async () => {
      const r = await window.api.listStockImports({ fromDate, toDate });
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setImports(r);
      setError(null);
   }, [fromDate, toDate]);

   useEffect(() => {
      reload();
   }, [reload]);

   const openDetail = async (id: number) => {
      const r = await window.api.getStockImport(id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (r) setSelected(r);
   };

   const refreshSelected = async () => {
      if (!selected) return;
      const r = await window.api.getStockImport(selected.header.id);
      if (!isError(r) && r) setSelected(r);
   };

   const onCreated = async () => {
      setCreating(false);
      await reload();
   };

   const onDeleted = async () => {
      setSelected(null);
      await reload();
   };

   return (
      <div className="p-6 space-y-4">
         <div className="flex items-end justify-between">
            <div>
               <h1 className="text-3xl font-bold text-[#1F1610]">Nhập hàng</h1>
               <p className="text-sm text-[#7A6F65]">Tạo phiếu nhập và quản lý lịch sử nhập kho</p>
            </div>
            <button
               onClick={() => setCreating(true)}
               className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium flex items-center gap-2"
            >
               <PackagePlus className="w-4 h-4" /> Tạo phiếu nhập
            </button>
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
               {error}
            </div>
         )}

         <div className="bg-white rounded-xl border border-[#E8E4DC] p-3 flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-sm text-[#7A6F65]">
               <Calendar className="w-4 h-4" />
               <span>Khoảng thời gian:</span>
            </div>
            <input
               type="date"
               value={fromDate}
               onChange={(e) => setFromDate(e.target.value)}
               className="px-3 py-1.5 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
            />
            <span className="text-[#7A6F65]">→</span>
            <input
               type="date"
               value={toDate}
               onChange={(e) => setToDate(e.target.value)}
               className="px-3 py-1.5 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
            />
            <button
               onClick={() => {
                  setFromDate(daysAgoStr(6));
                  setToDate(todayStr());
               }}
               className="ml-auto px-3 py-1.5 rounded-lg border border-[#E8E4DC] text-xs text-[#7A6F65] hover:bg-[#F3EEE6]"
            >
               7 ngày gần nhất
            </button>
         </div>

         <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
            <table className="w-full text-sm">
               <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase">
                  <tr>
                     <th className="text-left px-4 py-3 font-medium">Thời gian</th>
                     <th className="text-left px-4 py-3 font-medium">Số dòng</th>
                     <th className="text-left px-4 py-3 font-medium">Ghi chú</th>
                     <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
               </thead>
               <tbody>
                  {imports.length === 0 && (
                     <tr>
                        <td colSpan={4} className="text-center py-14 text-[#A89684]">
                           <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
                           Chưa có phiếu nhập trong khoảng thời gian này
                        </td>
                     </tr>
                  )}
                  {imports.map((imp) => (
                     <ImportRow key={imp.id} imp={imp} onOpen={() => openDetail(imp.id)} />
                  ))}
               </tbody>
            </table>
         </div>

         {creating && (
            <CreateImportModal
               onClose={() => setCreating(false)}
               onCreated={onCreated}
               onError={setError}
            />
         )}

         {selected && (
            <ImportDetailDrawer
               data={selected}
               onClose={() => setSelected(null)}
               onChanged={refreshSelected}
               onDeleted={onDeleted}
               onError={setError}
            />
         )}
      </div>
   );
}

function ImportRow({ imp, onOpen }: { imp: StockImport; onOpen: () => void }) {
   const [count, setCount] = useState<number | null>(null);

   useEffect(() => {
      let alive = true;
      window.api.getStockImport(imp.id).then((r) => {
         if (!alive) return;
         if (!isError(r) && r) setCount(r.details.length);
      });
      return () => {
         alive = false;
      };
   }, [imp.id]);

   return (
      <tr
         onClick={onOpen}
         className="border-t border-[#F3EEE6] cursor-pointer hover:bg-[#FAF7F2]"
      >
         <td className="px-4 py-3 text-[#1F1610]">{fmtDayHm(imp.imported_at)}</td>
         <td className="px-4 py-3 text-[#7A6F65]">
            {count == null ? '…' : `${count} dòng`}
         </td>
         <td className="px-4 py-3 text-[#7A6F65]">
            {imp.note ? imp.note : <span className="italic text-[#A89684]">—</span>}
         </td>
         <td className="px-4 py-3 text-right">
            <span className="text-xs text-[#5A3D27]">Xem →</span>
         </td>
      </tr>
   );
}

// ============ Create Modal ============

type DraftLine = { product_id: number | null; quantity: number };

function CreateImportModal({
   onClose,
   onCreated,
   onError,
}: {
   onClose: () => void;
   onCreated: () => void;
   onError: (msg: string | null) => void;
}) {
   const [products, setProducts] = useState<ProductWithCategory[]>([]);
   const [lines, setLines] = useState<DraftLine[]>([{ product_id: null, quantity: 1 }]);
   const [note, setNote] = useState('');
   const [busy, setBusy] = useState(false);

   useEffect(() => {
      window.api.listProducts({ visibleOnly: false }).then((r) => {
         if (isError(r)) {
            onError(r.error);
            return;
         }
         setProducts(r.filter((p) => p.track_stock === 1));
      });
   }, [onError]);

   const setLine = (idx: number, patch: Partial<DraftLine>) => {
      setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
   };

   const addLine = () => {
      setLines((prev) => [...prev, { product_id: null, quantity: 1 }]);
   };

   const removeLine = (idx: number) => {
      setLines((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== idx)));
   };

   const save = async () => {
      const items = lines
         .filter((l) => l.product_id != null && l.quantity > 0)
         .map((l) => ({ product_id: l.product_id as number, quantity: l.quantity }));
      if (items.length === 0) {
         onError('Vui lòng thêm ít nhất 1 dòng hợp lệ (chọn sản phẩm và qty > 0).');
         return;
      }
      // check duplicate
      const ids = new Set<number>();
      for (const i of items) {
         if (ids.has(i.product_id)) {
            onError('Có sản phẩm bị trùng giữa các dòng.');
            return;
         }
         ids.add(i.product_id);
      }
      setBusy(true);
      try {
         const r = await window.api.createStockImport({
            items,
            note: note.trim() || undefined,
         });
         if (isError(r)) {
            onError(r.error);
            return;
         }
         onError(null);
         onCreated();
      } finally {
         setBusy(false);
      }
   };

   const usedIds = new Set(lines.map((l) => l.product_id).filter((id) => id != null) as number[]);

   return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
         <div className="absolute inset-0 bg-black/30" onClick={onClose} />
         <div className="relative w-[640px] max-h-[90vh] flex flex-col bg-[#FAF7F2] rounded-xl shadow-2xl border border-[#E8E4DC]">
            <div className="bg-white border-b border-[#E8E4DC] px-5 py-4 flex items-center justify-between">
               <div>
                  <div className="text-lg font-semibold text-[#1F1610]">Tạo phiếu nhập</div>
                  <div className="text-xs text-[#7A6F65]">
                     Chỉ sản phẩm có theo dõi tồn kho hiện trong danh sách
                  </div>
               </div>
               <button onClick={onClose} className="p-2 hover:bg-[#F3EEE6] rounded-lg">
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto">
               {products.length === 0 ? (
                  <div className="text-sm text-[#7A6F65] italic">
                     Chưa có sản phẩm nào bật "Theo dõi tồn kho". Vào Menu để bật.
                  </div>
               ) : (
                  <>
                     <div className="space-y-2">
                        {lines.map((line, idx) => (
                           <ImportLineRow
                              key={idx}
                              line={line}
                              products={products}
                              usedIds={usedIds}
                              onChange={(patch) => setLine(idx, patch)}
                              onRemove={() => removeLine(idx)}
                              canRemove={lines.length > 1}
                           />
                        ))}
                     </div>

                     <button
                        onClick={addLine}
                        className="px-3 py-1.5 rounded-lg border border-dashed border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-xs font-medium flex items-center gap-1.5"
                     >
                        <Plus className="w-3.5 h-3.5" /> Thêm dòng
                     </button>
                  </>
               )}

               <label className="block pt-2">
                  <span className="text-xs font-medium text-[#7A6F65]">Ghi chú (tùy chọn)</span>
                  <textarea
                     value={note}
                     onChange={(e) => setNote(e.target.value)}
                     rows={2}
                     placeholder="VD: nhập từ NCC X"
                     className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27] resize-none"
                  />
               </label>
            </div>

            <div className="bg-white border-t border-[#E8E4DC] px-5 py-4 flex justify-end gap-2">
               <button
                  onClick={onClose}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg border border-[#E8E4DC] text-sm text-[#7A6F65] hover:bg-[#F3EEE6] disabled:opacity-50"
               >
                  Hủy
               </button>
               <button
                  onClick={save}
                  disabled={busy || products.length === 0}
                  className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium disabled:opacity-50 flex items-center gap-1.5"
               >
                  <Save className="w-4 h-4" /> Lưu phiếu
               </button>
            </div>
         </div>
      </div>
   );
}

function ImportLineRow({
   line,
   products,
   usedIds,
   onChange,
   onRemove,
   canRemove,
}: {
   line: DraftLine;
   products: ProductWithCategory[];
   usedIds: Set<number>;
   onChange: (patch: Partial<DraftLine>) => void;
   onRemove: () => void;
   canRemove: boolean;
}) {
   const [search, setSearch] = useState('');
   const [open, setOpen] = useState(false);

   const selected = products.find((p) => p.id === line.product_id);

   const filtered = useMemo(() => {
      const q = removeDiacritics(search.toLowerCase().trim());
      return products
         .filter((p) => p.id === line.product_id || !usedIds.has(p.id))
         .filter((p) => !q || removeDiacritics(p.name.toLowerCase()).includes(q));
   }, [products, search, usedIds, line.product_id]);

   return (
      <div className="flex items-start gap-2 bg-white rounded-lg border border-[#E8E4DC] p-2.5">
         <div className="flex-1 relative">
            <button
               onClick={() => setOpen((v) => !v)}
               className="w-full text-left px-3 py-2 rounded-lg border border-[#E8E4DC] hover:border-[#5A3D27] text-sm bg-white"
            >
               {selected ? (
                  <div className="flex items-center justify-between">
                     <span className="text-[#1F1610]">{selected.name}</span>
                     <span className="text-xs text-[#7A6F65]">
                        Tồn hiện: {selected.stock_qty}
                     </span>
                  </div>
               ) : (
                  <span className="text-[#A89684] italic">Chọn sản phẩm…</span>
               )}
            </button>
            {open && (
               <div className="absolute z-10 mt-1 left-0 right-0 bg-white rounded-lg border border-[#E8E4DC] shadow-lg max-h-72 overflow-hidden flex flex-col">
                  <input
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     autoFocus
                     placeholder="Tìm sản phẩm..."
                     className="px-3 py-2 border-b border-[#E8E4DC] text-sm focus:outline-none"
                  />
                  <div className="overflow-y-auto max-h-60">
                     {filtered.length === 0 && (
                        <div className="px-3 py-3 text-xs text-[#A89684] italic">
                           Không có sản phẩm phù hợp
                        </div>
                     )}
                     {filtered.map((p) => (
                        <button
                           key={p.id}
                           onClick={() => {
                              onChange({ product_id: p.id });
                              setOpen(false);
                              setSearch('');
                           }}
                           className="w-full text-left px-3 py-2 text-sm hover:bg-[#FAF7F2] flex items-center justify-between"
                        >
                           <div>
                              <div className="text-[#1F1610]">{p.name}</div>
                              <div className="text-[10px] text-[#7A6F65]">{p.category_name}</div>
                           </div>
                           <span className="text-xs text-[#7A6F65]">Tồn: {p.stock_qty}</span>
                        </button>
                     ))}
                  </div>
               </div>
            )}
         </div>

         <input
            type="number"
            min={1}
            value={line.quantity}
            onFocus={(e) => {
               const t = e.currentTarget;
               setTimeout(() => t.select(), 0);
            }}
            onChange={(e) => onChange({ quantity: Math.max(1, Number(e.target.value) || 1) })}
            className="w-24 px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27] text-right"
         />

         <button
            onClick={onRemove}
            disabled={!canRemove}
            title="Xóa dòng"
            className="p-2 rounded-lg border border-[#E8E4DC] text-red-600 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed"
         >
            <Minus className="w-4 h-4" />
         </button>
      </div>
   );
}

// ============ Detail Drawer ============

function ImportDetailDrawer({
   data,
   onClose,
   onChanged,
   onDeleted,
   onError,
}: {
   data: { header: StockImport; details: ImportDetailWithName[] };
   onClose: () => void;
   onChanged: () => void;
   onDeleted: () => void;
   onError: (msg: string | null) => void;
}) {
   const { header, details } = data;

   const deleteImport = async () => {
      const ok = await dialog.confirm({
         title: 'Xóa phiếu nhập',
         message: 'Xóa nguyên phiếu nhập này? Tồn của tất cả dòng sẽ bị revert lại.',
         tone: 'danger',
         confirmText: 'Xóa phiếu',
      });
      if (!ok) return;
      const r = await window.api.deleteStockImport(header.id);
      if (isError(r)) {
         onError(r.error);
         return;
      }
      onError(null);
      onDeleted();
   };

   const updateQty = async (detailId: number, newQty: number) => {
      if (newQty < 1) {
         onError('Số lượng phải >= 1. Để xóa hẳn, xóa phiếu.');
         return;
      }
      const r = await window.api.updateStockImportDetail(detailId, newQty);
      if (isError(r)) {
         onError(r.error);
         return;
      }
      onError(null);
      onChanged();
   };

   const totalQty = details.reduce((sum, d) => sum + d.quantity, 0);

   return (
      <div className="fixed inset-0 z-50 flex">
         <div className="flex-1 bg-black/30" onClick={onClose} />
         <div className="w-[500px] bg-[#FAF7F2] shadow-2xl flex flex-col">
            <div className="bg-white border-b border-[#E8E4DC] px-6 py-4 flex items-center justify-between">
               <div>
                  <div className="text-xs text-[#7A6F65]">Phiếu nhập</div>
                  <div className="text-lg font-semibold text-[#1F1610]">
                     {fmtDayHm(header.imported_at)}
                  </div>
               </div>
               <button
                  onClick={onClose}
                  className="p-2 hover:bg-[#F3EEE6] rounded-lg transition-colors"
               >
                  <X className="w-5 h-5" />
               </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
               {header.note && (
                  <div className="bg-[#FAF0E6] border border-[#E8D9C4] rounded-lg px-3 py-2 text-sm text-[#5A3D27]">
                     {header.note}
                  </div>
               )}

               <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                  <div className="bg-[#FAF7F2] px-4 py-2 flex items-center justify-between text-xs uppercase tracking-wider text-[#7A6F65]">
                     <span>Sản phẩm ({details.length})</span>
                     <span>Tổng qty: {totalQty}</span>
                  </div>
                  <div className="divide-y divide-[#F3EEE6]">
                     {details.map((d) => (
                        <ImportDetailRow
                           key={d.id}
                           detail={d}
                           onUpdate={(qty) => updateQty(d.id, qty)}
                        />
                     ))}
                  </div>
               </div>
            </div>

            <div className="bg-white border-t border-[#E8E4DC] px-6 py-4 flex justify-end">
               <button
                  onClick={deleteImport}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium flex items-center gap-1.5"
               >
                  <Trash2 className="w-4 h-4" /> Xóa phiếu
               </button>
            </div>
         </div>
      </div>
   );
}

function ImportDetailRow({
   detail,
   onUpdate,
}: {
   detail: ImportDetailWithName;
   onUpdate: (qty: number) => void;
}) {
   const [editing, setEditing] = useState(false);
   const [draft, setDraft] = useState(String(detail.quantity));

   useEffect(() => {
      setDraft(String(detail.quantity));
   }, [detail.quantity]);

   const commit = () => {
      const n = Math.max(1, Number(draft.replace(/\D/g, '')) || 1);
      setEditing(false);
      if (n !== detail.quantity) onUpdate(n);
   };

   return (
      <div className="px-4 py-2.5 flex items-center gap-2">
         <span className="flex-1 text-sm text-[#1F1610]">{detail.product_name}</span>
         {editing ? (
            <input
               value={draft}
               autoFocus
               onFocus={(e) => {
               const t = e.currentTarget;
               setTimeout(() => t.select(), 0);
            }}
               onChange={(e) => setDraft(e.target.value)}
               onBlur={commit}
               onKeyDown={(e) => {
                  if (e.key === 'Enter') commit();
                  if (e.key === 'Escape') {
                     setDraft(String(detail.quantity));
                     setEditing(false);
                  }
               }}
               className="w-20 px-2 py-1 bg-white border border-[#5A3D27] rounded text-sm text-right focus:outline-none"
            />
         ) : (
            <button
               onClick={() => setEditing(true)}
               className="w-20 px-2 py-1 rounded hover:bg-[#F3EEE6] text-sm text-right font-medium text-[#1F1610]"
            >
               ×{detail.quantity}
            </button>
         )}
      </div>
   );
}
