import { useCallback, useEffect, useMemo, useState } from 'react';
import {
   Boxes,
   Calendar,
   FileDown,
   History,
   Image as ImageIcon,
   Save,
   Search,
   ShoppingBag,
   SlidersHorizontal,
   X,
} from 'lucide-react';
import type {
   ProductWithCategory,
   SoldProductRow,
   StockAdjustment,
} from '../shared/types';
import { fmtDayHm, isError, removeDiacritics } from '../utils';

type InvTab = 'current' | 'sold' | 'history';

function pad(n: number): string {
   return String(n).padStart(2, '0');
}
function toDateStr(d: Date): string {
   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function Inventory() {
   const [tab, setTab] = useState<InvTab>('current');
   const [products, setProducts] = useState<ProductWithCategory[]>([]);
   const [adjustments, setAdjustments] = useState<StockAdjustment[]>([]);
   const [search, setSearch] = useState('');
   const [adjustingProduct, setAdjustingProduct] = useState<ProductWithCategory | null>(null);
   const [error, setError] = useState<string | null>(null);

   // Tab "Đã bán": date range + data
   const [soldFrom, setSoldFrom] = useState(() => {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      return toDateStr(d);
   });
   const [soldTo, setSoldTo] = useState(toDateStr(new Date()));
   const [soldRows, setSoldRows] = useState<SoldProductRow[]>([]);
   const [soldSearch, setSoldSearch] = useState('');
   const [soldBusy, setSoldBusy] = useState(false);

   const reload = useCallback(async () => {
      const [pRes, aRes] = await Promise.all([
         window.api.listProducts({ visibleOnly: false }),
         window.api.listStockAdjustments(),
      ]);
      if (isError(pRes)) {
         setError(pRes.error);
         return;
      }
      if (isError(aRes)) {
         setError(aRes.error);
         return;
      }
      setProducts(pRes.filter((p) => p.track_stock === 1));
      setAdjustments(aRes);
      setError(null);
   }, []);

   useEffect(() => {
      reload();
   }, [reload]);

   const loadSold = useCallback(async () => {
      const r = await window.api.getSoldProductsForRange(soldFrom, soldTo);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setSoldRows(r);
      setError(null);
   }, [soldFrom, soldTo]);

   useEffect(() => {
      if (tab === 'sold') loadSold();
   }, [tab, loadSold]);

   const exportSold = async () => {
      setSoldBusy(true);
      try {
         const r = await window.api.exportSoldProductsXlsx({
            from_date: soldFrom,
            to_date: soldTo,
            suggested_name: `ton-kho-${soldFrom}_${soldTo}.xlsx`,
         });
         if (r.error) setError(r.error);
      } finally {
         setSoldBusy(false);
      }
   };

   const filteredSold = useMemo(() => {
      if (!soldSearch.trim()) return soldRows;
      const q = removeDiacritics(soldSearch.toLowerCase().trim());
      return soldRows.filter((r) =>
         removeDiacritics(r.product_name.toLowerCase()).includes(q)
      );
   }, [soldRows, soldSearch]);

   const soldTotalQty = useMemo(
      () => soldRows.reduce((a, r) => a + r.qty, 0),
      [soldRows]
   );

   const productNameById = useMemo(() => {
      const map = new Map<number, string>();
      for (const p of products) map.set(p.id, p.name);
      return map;
   }, [products]);

   const filteredProducts = useMemo(() => {
      if (!search.trim()) return products;
      const q = removeDiacritics(search.toLowerCase().trim());
      return products.filter((p) => removeDiacritics(p.name.toLowerCase()).includes(q));
   }, [products, search]);

   const lowCount = useMemo(() => products.filter((p) => p.stock_qty < 5).length, [products]);

   return (
      <div className="p-6 space-y-4">
         <div className="flex items-end justify-between">
            <div>
               <h1 className="text-3xl font-bold text-[#1F1610]">Tồn kho</h1>
               <p className="text-sm text-[#7A6F65]">
                  Theo dõi tồn sản phẩm và lịch sử điều chỉnh
               </p>
            </div>
            {lowCount > 0 && (
               <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  Có <span className="font-semibold">{lowCount}</span> sản phẩm tồn dưới 5
               </div>
            )}
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
               {error}
            </div>
         )}

         <div className="flex items-center gap-2 flex-wrap">
            <button
               onClick={() => setTab('current')}
               className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
                  tab === 'current'
                     ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                     : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
               }`}
            >
               <Boxes className="w-3.5 h-3.5" /> Tồn hiện tại
            </button>
            <button
               onClick={() => setTab('sold')}
               className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
                  tab === 'sold'
                     ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                     : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
               }`}
            >
               <ShoppingBag className="w-3.5 h-3.5" /> Đã bán
            </button>
            <button
               onClick={() => setTab('history')}
               className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 ${
                  tab === 'history'
                     ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                     : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
               }`}
            >
               <History className="w-3.5 h-3.5" /> Lịch sử điều chỉnh
            </button>
         </div>

         {tab === 'current' && (
            <>
               <div className="relative w-80">
                  <Search className="w-4 h-4 text-[#7A6F65] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     placeholder="Tìm sản phẩm..."
                     className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E8E4DC] rounded-lg focus:outline-none focus:border-[#5A3D27]"
                  />
               </div>

               <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                  <table className="w-full text-sm">
                     <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase">
                        <tr>
                           <th className="text-left px-4 py-3 font-medium">Sản phẩm</th>
                           <th className="text-left px-4 py-3 font-medium">Danh mục</th>
                           <th className="text-right px-4 py-3 font-medium">Tồn hiện</th>
                           <th className="text-right px-4 py-3 font-medium">Action</th>
                        </tr>
                     </thead>
                     <tbody>
                        {filteredProducts.length === 0 && (
                           <tr>
                              <td colSpan={4} className="text-center py-14 text-[#A89684]">
                                 Không có sản phẩm theo dõi tồn kho
                              </td>
                           </tr>
                        )}
                        {filteredProducts.map((p) => (
                           <tr
                              key={p.id}
                              className="border-t border-[#F3EEE6] hover:bg-[#FAF7F2]"
                           >
                              <td className="px-4 py-3">
                                 <div className="flex items-center gap-3">
                                    <ProductThumb filename={p.image_file} />
                                    <span className="text-[#1F1610]">{p.name}</span>
                                 </div>
                              </td>
                              <td className="px-4 py-3 text-[#7A6F65]">{p.category_name}</td>
                              <td className="px-4 py-3 text-right">
                                 <span
                                    className={`text-xs px-2 py-1 rounded-full font-medium ${
                                       p.stock_qty < 5
                                          ? 'bg-red-100 text-red-700'
                                          : 'bg-emerald-100 text-emerald-700'
                                    }`}
                                 >
                                    {p.stock_qty}
                                 </span>
                              </td>
                              <td className="px-4 py-3 text-right">
                                 <button
                                    onClick={() => setAdjustingProduct(p)}
                                    className="px-3 py-1.5 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-xs font-medium inline-flex items-center gap-1.5"
                                 >
                                    <SlidersHorizontal className="w-3.5 h-3.5" /> Điều chỉnh
                                 </button>
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </>
         )}

         {tab === 'sold' && (
            <>
               <div className="bg-white rounded-xl border border-[#E8E4DC] p-3 flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-sm text-[#7A6F65]">
                     <Calendar className="w-4 h-4" />
                     <span>Khoảng:</span>
                  </div>
                  <input
                     type="date"
                     value={soldFrom}
                     onChange={(e) => setSoldFrom(e.target.value)}
                     className="px-3 py-1.5 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                  />
                  <span className="text-[#7A6F65]">→</span>
                  <input
                     type="date"
                     value={soldTo}
                     onChange={(e) => setSoldTo(e.target.value)}
                     className="px-3 py-1.5 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                  />
                  <button
                     onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() - 6);
                        setSoldFrom(toDateStr(d));
                        setSoldTo(toDateStr(new Date()));
                     }}
                     className="px-3 py-1.5 rounded-lg border border-[#E8E4DC] text-xs text-[#7A6F65] hover:bg-[#F3EEE6]"
                  >
                     7 ngày
                  </button>
                  <button
                     onClick={() => {
                        const d = new Date();
                        d.setDate(d.getDate() - 29);
                        setSoldFrom(toDateStr(d));
                        setSoldTo(toDateStr(new Date()));
                     }}
                     className="px-3 py-1.5 rounded-lg border border-[#E8E4DC] text-xs text-[#7A6F65] hover:bg-[#F3EEE6]"
                  >
                     30 ngày
                  </button>
                  <button
                     onClick={exportSold}
                     disabled={soldBusy || soldRows.length === 0}
                     className="ml-auto px-4 py-1.5 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-sm font-medium flex items-center gap-2 disabled:opacity-50"
                  >
                     <FileDown className="w-4 h-4" /> Xuất Excel
                  </button>
               </div>

               <div className="flex items-center gap-3">
                  <div className="relative w-80">
                     <Search className="w-4 h-4 text-[#7A6F65] absolute left-3 top-1/2 -translate-y-1/2" />
                     <input
                        value={soldSearch}
                        onChange={(e) => setSoldSearch(e.target.value)}
                        placeholder="Tìm sản phẩm..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E8E4DC] rounded-lg focus:outline-none focus:border-[#5A3D27]"
                     />
                  </div>
                  <div className="ml-auto text-xs text-[#7A6F65]">
                     {filteredSold.length} sản phẩm ·{' '}
                     <span className="font-semibold text-[#4A2E1E]">
                        Tổng {soldTotalQty} món
                     </span>
                  </div>
               </div>

               <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                  <table className="w-full text-sm">
                     <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase">
                        <tr>
                           <th className="text-left px-4 py-3 font-medium w-12">#</th>
                           <th className="text-left px-4 py-3 font-medium">Sản phẩm</th>
                           <th className="text-left px-4 py-3 font-medium">Danh mục</th>
                           <th className="text-right px-4 py-3 font-medium">Nhập</th>
                           <th className="text-right px-4 py-3 font-medium">SL bán</th>
                           <th className="text-right px-4 py-3 font-medium">Tồn hiện</th>
                        </tr>
                     </thead>
                     <tbody>
                        {filteredSold.length === 0 && (
                           <tr>
                              <td colSpan={6} className="text-center py-14 text-[#A89684]">
                                 <ShoppingBag className="w-10 h-10 mx-auto mb-2 opacity-40" />
                                 Không có sản phẩm nào bán trong khoảng này
                              </td>
                           </tr>
                        )}
                        {filteredSold.map((r, idx) => (
                           <tr
                              key={r.product_id}
                              className="border-t border-[#F3EEE6] hover:bg-[#FAF7F2]"
                           >
                              <td className="px-4 py-3 text-[#7A6F65]">{idx + 1}</td>
                              <td className="px-4 py-3 text-[#1F1610]">{r.product_name}</td>
                              <td className="px-4 py-3 text-[#7A6F65]">{r.category_name}</td>
                              <td className="px-4 py-3 text-right">
                                 {r.imported > 0 ? (
                                    <span className="text-xs px-2 py-1 rounded-full font-medium bg-sky-100 text-sky-700">
                                       +{r.imported}
                                    </span>
                                 ) : (
                                    <span className="text-[#A89684] text-sm">0</span>
                                 )}
                              </td>
                              <td className="px-4 py-3 text-right font-medium text-[#1F1610]">
                                 {r.qty}
                              </td>
                              <td className="px-4 py-3 text-right">
                                 {r.track_stock ? (
                                    <span
                                       className={`text-xs px-2 py-1 rounded-full font-medium ${
                                          r.stock_qty < 5
                                             ? 'bg-red-100 text-red-700'
                                             : 'bg-emerald-100 text-emerald-700'
                                       }`}
                                    >
                                       {r.stock_qty}
                                    </span>
                                 ) : (
                                    <span className="text-[#A89684] italic text-xs">
                                       —
                                    </span>
                                 )}
                              </td>
                           </tr>
                        ))}
                     </tbody>
                  </table>
               </div>
            </>
         )}

         {tab === 'history' && (
            <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
               <table className="w-full text-sm">
                  <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase">
                     <tr>
                        <th className="text-left px-4 py-3 font-medium">Thời gian</th>
                        <th className="text-left px-4 py-3 font-medium">Sản phẩm</th>
                        <th className="text-right px-4 py-3 font-medium">Trước</th>
                        <th className="text-right px-4 py-3 font-medium">Sau</th>
                        <th className="text-right px-4 py-3 font-medium">Delta</th>
                        <th className="text-left px-4 py-3 font-medium">Lý do</th>
                     </tr>
                  </thead>
                  <tbody>
                     {adjustments.length === 0 && (
                        <tr>
                           <td colSpan={6} className="text-center py-14 text-[#A89684]">
                              <History className="w-10 h-10 mx-auto mb-2 opacity-40" />
                              Chưa có lượt điều chỉnh nào
                           </td>
                        </tr>
                     )}
                     {adjustments.map((a) => (
                        <tr key={a.id} className="border-t border-[#F3EEE6] hover:bg-[#FAF7F2]">
                           <td className="px-4 py-3 text-[#1F1610] whitespace-nowrap">
                              {fmtDayHm(a.adjusted_at)}
                           </td>
                           <td className="px-4 py-3 text-[#1F1610]">
                              {productNameById.get(a.product_id) ?? `#${a.product_id}`}
                           </td>
                           <td className="px-4 py-3 text-right text-[#7A6F65]">{a.qty_before}</td>
                           <td className="px-4 py-3 text-right font-medium text-[#1F1610]">
                              {a.qty_after}
                           </td>
                           <td className="px-4 py-3 text-right">
                              <DeltaBadge delta={a.qty_delta} />
                           </td>
                           <td className="px-4 py-3 text-[#7A6F65]">
                              {a.reason ? (
                                 a.reason
                              ) : (
                                 <span className="italic text-[#A89684]">—</span>
                              )}
                           </td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         )}

         {adjustingProduct && (
            <AdjustModal
               product={adjustingProduct}
               onClose={() => setAdjustingProduct(null)}
               onSaved={async () => {
                  setAdjustingProduct(null);
                  await reload();
               }}
               onError={setError}
            />
         )}
      </div>
   );
}

function DeltaBadge({ delta }: { delta: number }) {
   if (delta === 0) {
      return (
         <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
            0
         </span>
      );
   }
   const positive = delta > 0;
   return (
      <span
         className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
            positive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
         }`}
      >
         {positive ? '+' : ''}
         {delta}
      </span>
   );
}

function ProductThumb({ filename }: { filename: string | null }) {
   const [dataUrl, setDataUrl] = useState<string | null>(null);

   useEffect(() => {
      let alive = true;
      if (!filename) {
         setDataUrl(null);
         return;
      }
      window.api.getProductImageDataUrl(filename).then((url) => {
         if (alive) setDataUrl(url);
      });
      return () => {
         alive = false;
      };
   }, [filename]);

   if (dataUrl) {
      return (
         <img
            src={dataUrl}
            alt=""
            className="w-10 h-10 rounded-lg object-cover bg-[#F3EEE6]"
         />
      );
   }
   return (
      <div className="w-10 h-10 rounded-lg bg-[#F3EEE6] flex items-center justify-center text-[#A89684]">
         <ImageIcon className="w-4 h-4" />
      </div>
   );
}

function AdjustModal({
   product,
   onClose,
   onSaved,
   onError,
}: {
   product: ProductWithCategory;
   onClose: () => void;
   onSaved: () => void;
   onError: (msg: string | null) => void;
}) {
   const [qtyAfter, setQtyAfter] = useState<number>(product.stock_qty);
   const [reason, setReason] = useState('');
   const [busy, setBusy] = useState(false);

   const delta = qtyAfter - product.stock_qty;

   const save = async () => {
      if (qtyAfter < 0) {
         onError('Tồn mới không được âm.');
         return;
      }
      if (qtyAfter === product.stock_qty) {
         onError('Tồn mới giống tồn hiện tại — không có gì để điều chỉnh.');
         return;
      }
      setBusy(true);
      try {
         const r = await window.api.adjustStock({
            product_id: product.id,
            qty_after: qtyAfter,
            reason: reason.trim() || undefined,
         });
         if (isError(r)) {
            onError(r.error);
            return;
         }
         onError(null);
         onSaved();
      } finally {
         setBusy(false);
      }
   };

   return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
         <div className="absolute inset-0 bg-black/30" onClick={onClose} />
         <div className="relative w-[460px] bg-[#FAF7F2] rounded-xl shadow-2xl border border-[#E8E4DC]">
            <div className="bg-white border-b border-[#E8E4DC] px-5 py-4 flex items-center justify-between">
               <div>
                  <div className="text-lg font-semibold text-[#1F1610]">Điều chỉnh tồn kho</div>
                  <div className="text-xs text-[#7A6F65]">{product.name}</div>
               </div>
               <button onClick={onClose} className="p-2 hover:bg-[#F3EEE6] rounded-lg">
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>

            <div className="p-5 space-y-4">
               <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white rounded-lg border border-[#E8E4DC] p-3">
                     <div className="text-[10px] uppercase text-[#7A6F65] mb-1">Tồn hiện</div>
                     <div className="text-xl font-bold text-[#1F1610]">{product.stock_qty}</div>
                  </div>
                  <div className="bg-white rounded-lg border border-[#E8E4DC] p-3">
                     <div className="text-[10px] uppercase text-[#7A6F65] mb-1">Tồn mới</div>
                     <input
                        type="number"
                        min={0}
                        value={qtyAfter}
                        onFocus={(e) => {
                           const t = e.currentTarget;
                           setTimeout(() => t.select(), 0);
                        }}
                        onChange={(e) => setQtyAfter(Math.max(0, Number(e.target.value) || 0))}
                        autoFocus
                        className="w-full text-xl font-bold text-[#1F1610] bg-transparent focus:outline-none"
                     />
                  </div>
                  <div className="bg-white rounded-lg border border-[#E8E4DC] p-3">
                     <div className="text-[10px] uppercase text-[#7A6F65] mb-1">Delta</div>
                     <div
                        className={`text-xl font-bold ${
                           delta > 0
                              ? 'text-emerald-600'
                              : delta < 0
                                ? 'text-red-600'
                                : 'text-slate-500'
                        }`}
                     >
                        {delta > 0 ? '+' : ''}
                        {delta}
                     </div>
                  </div>
               </div>

               <label className="block">
                  <span className="text-xs font-medium text-[#7A6F65]">Lý do (tùy chọn)</span>
                  <textarea
                     value={reason}
                     onChange={(e) => setReason(e.target.value)}
                     rows={3}
                     placeholder="VD: kiểm kê đầu tuần, hỏng, mất, …"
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
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium disabled:opacity-50 flex items-center gap-1.5"
               >
                  <Save className="w-4 h-4" /> Lưu điều chỉnh
               </button>
            </div>
         </div>
      </div>
   );
}
