import { useCallback, useEffect, useMemo, useState } from 'react';
import {
   X,
   Plus,
   Minus,
   Trash2,
   Play,
   StopCircle,
   Search,
   Timer,
   CheckCircle2,
   XCircle,
   Image as ImageIcon,
   Pencil,
   Check,
} from 'lucide-react';
import type {
   Table,
   OrderWithDetails,
   BidaSession,
   Category,
   ProductWithCategory,
   PaymentMethod,
} from '../shared/types';
import {
   fmtVND,
   fmtDuration,
   parseLocalDt,
   roundUpToThousand,
   fmtSessionRange,
   isError,
   removeDiacritics,
} from '../utils';
import { useTick } from '../hooks/useTick';
import { dialog } from './Dialog';

export default function TableDrawer({
   table,
   onClose,
   onChanged,
}: {
   table: Table;
   onClose: () => void;
   onChanged: () => void;
}) {
   const isBida = table.type === 1;
   const now = useTick(1000);

   const [order, setOrder] = useState<OrderWithDetails | null>(null);
   const [categories, setCategories] = useState<Category[]>([]);
   const [products, setProducts] = useState<ProductWithCategory[]>([]);
   const [productImages, setProductImages] = useState<Record<number, string>>({});
   const [activeCategoryId, setActiveCategoryId] = useState<number | 'all'>('all');
   const [search, setSearch] = useState('');
   const [busy, setBusy] = useState(false);
   const [error, setError] = useState<string | null>(null);

   // Số lượng mặc định khi thêm món từ menu picker
   const [addQty, setAddQty] = useState(1);

   // Detail đang được edit qty inline (click vào số qty)
   const [editingDetailId, setEditingDetailId] = useState<number | null>(null);
   const [qtyDraft, setQtyDraft] = useState('');

   // Chỉnh giờ bắt đầu phiên bida (quên bấm start)
   const [editingStartTime, setEditingStartTime] = useState(false);
   const [startHour, setStartHour] = useState('');
   const [startMinute, setStartMinute] = useState('');

   // Tiền khách đưa (chỉ phụ trợ tính thối, KHÔNG lưu DB)
   const [cashReceived, setCashReceived] = useState('');

   // Rename bàn ngay tại drawer header
   const [displayName, setDisplayName] = useState(table.name);
   const [editingName, setEditingName] = useState(false);
   const [nameDraft, setNameDraft] = useState(table.name);

   useEffect(() => {
      setDisplayName(table.name);
      setNameDraft(table.name);
      setEditingName(false);
   }, [table.id, table.name]);

   const saveName = async () => {
      const next = nameDraft.trim();
      setEditingName(false);
      if (!next || next === displayName) {
         setNameDraft(displayName);
         return;
      }
      const r = await window.api.updateTable({ id: table.id, name: next });
      if (isError(r)) {
         setError(r.error);
         setNameDraft(displayName);
         return;
      }
      setDisplayName(next);
      onChanged();
   };

   // ===== Load data =====
   const reload = useCallback(async () => {
      try {
         // Lấy order Pending của bàn
         const orderRes = await window.api.getPendingOrderByTable(table.id);
         if (isError(orderRes)) {
            setError(orderRes.error);
            return;
         }
         if (orderRes) {
            const detailRes = await window.api.getOrderWithDetails(orderRes.id);
            if (!isError(detailRes)) setOrder(detailRes);
         } else {
            setOrder(null);
         }
         setError(null);
      } catch (e) {
         setError((e as Error).message);
      }
   }, [table.id]);

   useEffect(() => {
      reload();
   }, [reload]);

   useEffect(() => {
      (async () => {
         const c = await window.api.listCategories();
         const p = await window.api.listProducts();
         if (!isError(c)) setCategories(c);
         if (!isError(p)) setProducts(p);
      })();
   }, []);

   useEffect(() => {
      let alive = true;
      (async () => {
         const pairs = await Promise.all(
            products
               .filter((p) => p.image_file)
               .map(async (p) => {
                  const url = await window.api.getProductImageDataUrl(p.image_file!);
                  return url ? ([p.id, url] as const) : null;
               })
         );
         if (alive) {
            setProductImages(Object.fromEntries(pairs.filter(Boolean) as [number, string][]));
         }
      })();
      return () => {
         alive = false;
      };
   }, [products]);

   // ===== Derived =====
   const runningSession: BidaSession | null = useMemo(
      () => order?.bida_sessions.find((s) => s.ended_at === null) ?? null,
      [order]
   );

   const endedSessions = useMemo(
      () => (order?.bida_sessions ?? []).filter((s) => s.ended_at !== null),
      [order]
   );

   const runtimeBidaFee = useMemo(() => {
      if (!runningSession) return 0;
      const minutes = (now - parseLocalDt(runningSession.started_at)) / 1000 / 60;
      return roundUpToThousand((minutes / 60) * runningSession.hourly_rate);
   }, [runningSession, now]);

   const endedBidaTotal = useMemo(
      () => endedSessions.reduce((a, s) => a + (s.fee ?? 0), 0),
      [endedSessions]
   );

   // Lookup nhanh product theo id
   const productMap = useMemo(() => {
      const m: Record<number, (typeof products)[number]> = {};
      for (const p of products) m[p.id] = p;
      return m;
   }, [products]);

   // Tổng qty đã có trong order cho mỗi product (để tính remaining stock)
   const orderedQtyMap = useMemo(() => {
      const m: Record<number, number> = {};
      for (const d of order?.details ?? []) {
         m[d.product_id] = (m[d.product_id] ?? 0) + d.quantity;
      }
      return m;
   }, [order?.details]);

   const filteredProducts = useMemo(() => {
      let p = products;
      if (activeCategoryId !== 'all') {
         p = p.filter((x) => x.category_id === activeCategoryId);
      }
      if (search.trim()) {
         const q = removeDiacritics(search.toLowerCase().trim());
         p = p.filter((x) => removeDiacritics(x.name.toLowerCase()).includes(q));
      }
      return p;
   }, [products, activeCategoryId, search]);

   const totalFood = order?.food_amount ?? 0;
   const totalBidaCurrent = endedBidaTotal + runtimeBidaFee;
   const grandTotal = totalFood + totalBidaCurrent;

   // ===== Actions =====
   const wrap = async (fn: () => Promise<unknown>) => {
      if (busy) return;
      setBusy(true);
      setError(null);
      try {
         const result = await fn();
         if (isError(result)) {
            setError(result.error);
         } else {
            await reload();
            onChanged();
         }
      } catch (e) {
         setError((e as Error).message);
      } finally {
         setBusy(false);
      }
   };

   const startBida = () =>
      wrap(async () => {
         const r = await window.api.startBidaSession(table.id);
         return r;
      });

   const endBida = (sessionId: number) =>
      wrap(async () => {
         const r = await window.api.endBidaSession(sessionId);
         return r;
      });

   const saveStartTime = () =>
      wrap(async () => {
         if (!runningSession) return;
         const h = Number(startHour);
         const m = Number(startMinute);
         if (h < 0 || h > 23 || m < 0 || m > 59) {
            setError('Giờ phải 0-23, phút phải 0-59');
            return;
         }
         // Build SQL datetime string: giữ nguyên ngày từ started_at, chỉ đổi giờ:phút
         const d = new Date(runningSession.started_at.replace(' ', 'T'));
         d.setHours(h, m, 0, 0);
         const pad = (n: number) => String(n).padStart(2, '0');
         const newStartedAt =
            `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
            `${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
         const r = await window.api.updateBidaStartTime(runningSession.id, newStartedAt);
         if (!isError(r)) setEditingStartTime(false);
         return r;
      });

   const addProduct = (productId: number) =>
      wrap(async () => {
         const qty = Math.max(1, addQty || 1);
         let orderId: number;
         if (order?.id) {
            orderId = order.id;
         } else {
            const o = await window.api.getOrCreatePendingOrder(table.id);
            if (isError(o)) return o;
            orderId = o.id;
         }
         const r = await window.api.addOrderItem({
            order_id: orderId,
            product_id: productId,
            quantity: qty,
         });
         // Reset qty về 1 sau khi thêm thành công
         if (!isError(r)) setAddQty(1);
         return r;
      });

   const updateQty = (detailId: number, newQty: number) =>
      wrap(() => window.api.updateOrderItemQty({ detail_id: detailId, quantity: newQty }));

   const removeItem = (detailId: number) =>
      wrap(() => window.api.removeOrderItem(detailId));

   const clearAll = () =>
      wrap(async () => {
         if (!order) return;
         const ok = await dialog.confirm({
            title: 'Xóa toàn bộ món',
            message: 'Bạn có chắc muốn xóa toàn bộ món trong order?',
            tone: 'danger',
            confirmText: 'Xóa hết',
         });
         if (!ok) return;
         return window.api.clearOrderItems(order.id);
      });

   const cancelOrder = () =>
      wrap(async () => {
         if (!order) return;
         if (runningSession) {
            setError('Phải kết thúc phiên bida trước khi hủy order');
            return;
         }
         const reason = await dialog.prompt({
            title: 'Hủy order',
            message: 'Nhập lý do hủy (tùy chọn):',
            placeholder: 'VD: khách không lấy nữa…',
            confirmText: 'Hủy order',
         });
         if (reason === null) return; // user cancel
         return window.api.cancelOrder({ order_id: order.id, reason: reason.trim() || undefined });
      });

   const checkout = () =>
      wrap(async () => {
         if (!order) return;
         const method = await dialog.choice<PaymentMethod>({
            title: 'Hoàn thành đơn',
            message: `Tổng tiền: ${fmtVND(grandTotal)}\nChọn phương thức thanh toán:`,
            tone: 'success',
            cancelLabel: 'Hủy',
            actions: [
               { label: 'Chuyển khoản', value: 'transfer', tone: 'info' },
               { label: 'Tiền mặt', value: 'cash', tone: 'success' },
            ],
         });
         if (!method) return;
         const r = await window.api.checkout(order.id, method);
         if (isError(r)) return r;
         const methodLabel = method === 'cash' ? 'Tiền mặt' : 'Chuyển khoản';
         await dialog.alert({
            title: 'Đã thanh toán',
            message: `Đã tạo hóa đơn ${r.invoice_no}\nPhương thức: ${methodLabel}`,
            tone: 'success',
         });
         onClose();
         return r;
      });

   const hasOrder = !!order;
   const hasItems = (order?.details.length ?? 0) > 0;

   return (
      <div className="fixed inset-0 z-50 flex">
         {/* Backdrop */}
         <div className="flex-1 bg-black/30" onClick={onClose} />

         {/* Drawer */}
         <div className="w-[60%] min-w-[700px] bg-[#FAF7F2] shadow-2xl flex flex-col">
            {/* Header */}
            <div className="bg-white border-b border-[#E8E4DC] px-6 py-4 flex items-center justify-between">
               <div className="flex-1 min-w-0">
                  {editingName ? (
                     <div className="flex items-center gap-2">
                        <input
                           value={nameDraft}
                           autoFocus
                           onChange={(e) => setNameDraft(e.target.value)}
                           onBlur={saveName}
                           onKeyDown={(e) => {
                              if (e.key === 'Enter') saveName();
                              else if (e.key === 'Escape') {
                                 setNameDraft(displayName);
                                 setEditingName(false);
                              }
                           }}
                           className="text-xl font-semibold text-[#1F1610] bg-white border-2 border-[#5A3D27] rounded px-2 py-0.5 focus:outline-none w-64"
                        />
                        <button
                           onMouseDown={(e) => {
                              e.preventDefault();
                              saveName();
                           }}
                           className="p-1.5 rounded text-emerald-700 hover:bg-emerald-50"
                           title="Lưu"
                        >
                           <Check className="w-4 h-4" />
                        </button>
                     </div>
                  ) : (
                     <button
                        onClick={() => {
                           setNameDraft(displayName);
                           setEditingName(true);
                        }}
                        title="Click để đổi tên bàn"
                        className="group flex items-center gap-2 text-xl font-semibold text-[#1F1610] hover:text-[#5A3D27] -ml-1 px-1 rounded hover:bg-[#FAF0E6] transition-colors"
                     >
                        {displayName}
                        <Pencil className="w-3.5 h-3.5 text-[#A89684] opacity-0 group-hover:opacity-100 transition-opacity" />
                     </button>
                  )}
                  <div className="text-xs text-[#7A6F65] mt-0.5">
                     {isBida ? `Bida · ${fmtVND(table.hourly_rate)}/giờ` : 'Cà phê'}
                     {table.note ? ` · ${table.note}` : ''}
                  </div>
               </div>
               <button
                  onClick={onClose}
                  className="p-2 hover:bg-[#F3EEE6] rounded-lg transition-colors shrink-0"
               >
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>

            {/* Body */}
            <div className="flex-1 grid grid-cols-2 overflow-hidden">
               {/* LEFT: order details + bida session */}
               <div className="overflow-y-auto p-6 space-y-4 border-r border-[#E8E4DC]">
                  {error && (
                     <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                        {error}
                     </div>
                  )}

                  {/* Bida block */}
                  {isBida && (
                     <div className="bg-white rounded-xl border border-[#E8E4DC] p-4">
                        <div className="flex items-center justify-between mb-3">
                           <div className="flex items-center gap-2 text-sm font-semibold text-[#1F1610]">
                              <Timer className="w-4 h-4 text-[#5A3D27]" />
                              Phiên Bida
                           </div>
                           {!runningSession && (
                              <button
                                 onClick={startBida}
                                 disabled={busy}
                                 className="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5"
                              >
                                 <Play className="w-3.5 h-3.5" /> Bắt đầu
                              </button>
                           )}
                        </div>

                        {runningSession ? (
                           <div className="space-y-2">
                              <div className="flex items-center justify-between text-sm">
                                 <span className="text-[#7A6F65]">Bắt đầu</span>
                                 {editingStartTime ? (
                                    <div className="flex items-center gap-1.5">
                                       <input
                                          value={startHour}
                                          onChange={(e) => setStartHour(e.target.value.replace(/\D/g, '').slice(0, 2))}
                                          placeholder="HH"
                                          className="w-10 text-center text-sm font-medium border border-[#5A3D27] rounded px-1 py-0.5 focus:outline-none"
                                          autoFocus
                                          onKeyDown={(e) => {
                                             if (e.key === 'Enter') saveStartTime();
                                             else if (e.key === 'Escape') setEditingStartTime(false);
                                          }}
                                       />
                                       <span className="text-[#7A6F65] font-medium">:</span>
                                       <input
                                          value={startMinute}
                                          onChange={(e) => setStartMinute(e.target.value.replace(/\D/g, '').slice(0, 2))}
                                          placeholder="MM"
                                          className="w-10 text-center text-sm font-medium border border-[#5A3D27] rounded px-1 py-0.5 focus:outline-none"
                                          onKeyDown={(e) => {
                                             if (e.key === 'Enter') saveStartTime();
                                             else if (e.key === 'Escape') setEditingStartTime(false);
                                          }}
                                       />
                                       <button
                                          onClick={saveStartTime}
                                          disabled={busy}
                                          className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                                       >
                                          Lưu
                                       </button>
                                       <button
                                          onClick={() => setEditingStartTime(false)}
                                          className="px-2 py-0.5 rounded text-xs font-medium border border-[#E8E4DC] text-[#7A6F65] hover:bg-[#F3EEE6]"
                                       >
                                          Hủy
                                       </button>
                                    </div>
                                 ) : (
                                    <button
                                       onClick={() => {
                                          const d = new Date(runningSession.started_at.replace(' ', 'T'));
                                          setStartHour(String(d.getHours()).padStart(2, '0'));
                                          setStartMinute(String(d.getMinutes()).padStart(2, '0'));
                                          setEditingStartTime(true);
                                       }}
                                       title="Click để chỉnh giờ bắt đầu"
                                       className="group flex items-center gap-1.5 font-medium hover:text-[#5A3D27] transition-colors"
                                    >
                                       {fmtSessionRange(runningSession.started_at, null, now)}
                                       <Pencil className="w-3 h-3 text-[#A89684] opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </button>
                                 )}
                              </div>
                              {editingStartTime && startHour !== '' && startMinute !== '' && (
                                 (() => {
                                    const d = new Date(runningSession.started_at.replace(' ', 'T'));
                                    d.setHours(Number(startHour), Number(startMinute), 0, 0);
                                    const previewMs = now - d.getTime();
                                    if (previewMs > 0 && d.getTime() <= Date.now()) {
                                       const previewFee = roundUpToThousand((previewMs / 1000 / 60 / 60) * runningSession.hourly_rate);
                                       return (
                                          <div className="text-xs text-[#5A3D27] bg-[#FAF0E6] rounded-lg px-2.5 py-1.5 border border-[#E8DCC7]">
                                             Xem trước: {fmtDuration(previewMs / 1000)} · {fmtVND(previewFee)}
                                          </div>
                                       );
                                    }
                                    return null;
                                 })()
                              )}
                              <div className="flex items-center justify-between">
                                 <span className="text-[#7A6F65] text-sm">Thời gian</span>
                                 <span className="font-mono font-semibold text-lg text-[#1F1610]">
                                    {fmtDuration((now - parseLocalDt(runningSession.started_at)) / 1000)}
                                 </span>
                              </div>
                              <div className="flex items-center justify-between">
                                 <span className="text-[#7A6F65] text-sm">Fee tạm tính</span>
                                 <span className="font-semibold text-lg text-emerald-700">
                                    {fmtVND(runtimeBidaFee)}
                                 </span>
                              </div>
                              <button
                                 onClick={() => endBida(runningSession.id)}
                                 disabled={busy}
                                 className="w-full mt-2 px-3 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 flex items-center justify-center gap-1.5"
                              >
                                 <StopCircle className="w-4 h-4" /> Kết thúc phiên
                              </button>
                           </div>
                        ) : endedSessions.length === 0 ? (
                           <div className="text-xs text-[#A89684] italic">Chưa có phiên nào</div>
                        ) : null}

                        {/* Phiên đã end */}
                        {endedSessions.length > 0 && (
                           <div className="mt-3 pt-3 border-t border-[#F3EEE6] space-y-1.5">
                              <div className="text-[10px] uppercase tracking-wider text-[#7A6F65]">
                                 Phiên đã kết thúc ({endedSessions.length})
                              </div>
                              {endedSessions.map((s) => (
                                 <div
                                    key={s.id}
                                    className="flex items-center justify-between text-xs text-[#1F1610]"
                                 >
                                    <span>
                                       {fmtSessionRange(s.started_at, s.ended_at)} ·{' '}
                                       <span className="text-[#7A6F65]">{s.duration_minutes}p</span>
                                    </span>
                                    <span className="font-medium">{fmtVND(s.fee ?? 0)}</span>
                                 </div>
                              ))}
                              <div className="flex items-center justify-between text-sm pt-1 border-t border-[#F3EEE6]">
                                 <span className="text-[#7A6F65]">Tổng phí bida</span>
                                 <span className="font-semibold">{fmtVND(endedBidaTotal)}</span>
                              </div>
                           </div>
                        )}
                     </div>
                  )}

                  {/* Order items */}
                  <div className="bg-white rounded-xl border border-[#E8E4DC] p-4">
                     <div className="flex items-center justify-between mb-3">
                        <div className="text-sm font-semibold text-[#1F1610]">
                           Đơn hàng {hasItems ? `(${order!.details.length} món)` : ''}
                        </div>
                        {hasItems && (
                           <button
                              onClick={clearAll}
                              disabled={busy}
                              className="text-xs text-red-600 hover:text-red-700 flex items-center gap-1"
                           >
                              <Trash2 className="w-3 h-3" /> Xóa tất cả
                           </button>
                        )}
                     </div>

                     {!hasItems ? (
                        <div className="py-8 text-center text-sm text-[#A89684]">
                           Chưa có món nào. Chọn từ menu bên phải.
                        </div>
                     ) : (
                        <div className="space-y-1">
                           {order!.details.map((d) => {
                              const stockInfo = productMap[d.product_id];
                              const maxQty =
                                 stockInfo?.track_stock === 1 ? stockInfo.stock_qty : Infinity;
                              const atLimit = d.quantity >= maxQty;
                              return (
                                 <div
                                    key={d.id}
                                    className="flex items-center gap-2 py-2 border-b border-[#F3EEE6] last:border-0"
                                 >
                                    <div className="flex-1 min-w-0">
                                       <div className="text-sm font-medium text-[#1F1610] truncate">
                                          {d.product_name}
                                       </div>
                                       <div className="text-xs text-[#7A6F65]">
                                          {fmtVND(d.unit_price)}
                                       </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                       <button
                                          onClick={() => updateQty(d.id, d.quantity - 1)}
                                          disabled={busy}
                                          className="w-6 h-6 rounded border border-[#E8E4DC] flex items-center justify-center hover:bg-[#F3EEE6] disabled:opacity-50"
                                       >
                                          <Minus className="w-3 h-3" />
                                       </button>
                                       {editingDetailId === d.id ? (
                                          <input
                                             value={qtyDraft}
                                             autoFocus
                                             onFocus={(e) => {
                                                const t = e.currentTarget;
                                                setTimeout(() => t.select(), 0);
                                             }}
                                             onChange={(e) =>
                                                setQtyDraft(e.target.value.replace(/\D/g, ''))
                                             }
                                             onBlur={() => {
                                                const n = Math.min(
                                                   maxQty,
                                                   Math.max(0, Number(qtyDraft) || 0)
                                                );
                                                setEditingDetailId(null);
                                                if (n !== d.quantity) updateQty(d.id, n);
                                             }}
                                             onKeyDown={(e) => {
                                                if (e.key === 'Enter') {
                                                   const n = Math.min(
                                                      maxQty,
                                                      Math.max(0, Number(qtyDraft) || 0)
                                                   );
                                                   setEditingDetailId(null);
                                                   if (n !== d.quantity) updateQty(d.id, n);
                                                } else if (e.key === 'Escape') {
                                                   setEditingDetailId(null);
                                                }
                                             }}
                                             className="w-12 text-center text-sm font-medium border border-[#5A3D27] rounded px-1 py-0.5 focus:outline-none"
                                          />
                                       ) : (
                                          <button
                                             onClick={() => {
                                                setEditingDetailId(d.id);
                                                setQtyDraft(String(d.quantity));
                                             }}
                                             disabled={busy}
                                             title="Click để nhập số lượng"
                                             className="w-10 text-center text-sm font-medium rounded hover:bg-[#F3EEE6] py-0.5"
                                          >
                                             {d.quantity}
                                          </button>
                                       )}
                                       <button
                                          onClick={() => updateQty(d.id, d.quantity + 1)}
                                          disabled={busy || atLimit}
                                          title={atLimit ? `Đã đạt tối đa tồn kho (${maxQty})` : undefined}
                                          className="w-6 h-6 rounded border border-[#E8E4DC] flex items-center justify-center hover:bg-[#F3EEE6] disabled:opacity-30 disabled:cursor-not-allowed"
                                       >
                                          <Plus className="w-3 h-3" />
                                       </button>
                                    </div>
                                    <div className="w-20 text-right text-sm font-semibold">
                                       {fmtVND(d.line_total)}
                                    </div>
                                    <button
                                       onClick={() => removeItem(d.id)}
                                       disabled={busy}
                                       className="p-1 text-red-500 hover:text-red-700 disabled:opacity-50"
                                    >
                                       <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                 </div>
                              );
                           })}
                        </div>
                     )}
                  </div>
               </div>

               {/* RIGHT: menu picker */}
               <div className="overflow-y-auto p-6 space-y-3">
                  <div className="relative">
                     <Search className="w-4 h-4 text-[#7A6F65] absolute left-3 top-1/2 -translate-y-1/2" />
                     <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Tìm món..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E8E4DC] rounded-lg focus:outline-none focus:border-[#5A3D27]"
                     />
                  </div>

                  <div className="flex gap-1 flex-wrap">
                     <button
                        onClick={() => setActiveCategoryId('all')}
                        className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                           activeCategoryId === 'all'
                              ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                              : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
                        }`}
                     >
                        Tất cả
                     </button>
                     {categories.map((c) => (
                        <button
                           key={c.id}
                           onClick={() => setActiveCategoryId(c.id)}
                           className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                              activeCategoryId === c.id
                                 ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                                 : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
                           }`}
                        >
                           {c.name}
                        </button>
                     ))}
                  </div>

                  {/* Số lượng thêm */}
                  <div className="flex items-center gap-2 bg-white border border-[#E8E4DC] rounded-lg px-3 py-2">
                     <span className="text-xs text-[#7A6F65] shrink-0">SL thêm:</span>
                     <button
                        onClick={() => setAddQty((q) => Math.max(1, q - 1))}
                        className="w-6 h-6 rounded border border-[#E8E4DC] flex items-center justify-center hover:bg-[#F3EEE6]"
                     >
                        <Minus className="w-3 h-3" />
                     </button>
                     <input
                        value={addQty}
                        onFocus={(e) => {
                           const t = e.currentTarget;
                           setTimeout(() => t.select(), 0);
                        }}
                        onChange={(e) => {
                           const raw = e.target.value.replace(/\D/g, '');
                           setAddQty(raw === '' ? 1 : Math.max(1, Number(raw)));
                        }}
                        className="w-12 text-center text-sm font-semibold border border-[#E8E4DC] rounded py-0.5 focus:outline-none focus:border-[#5A3D27]"
                     />
                     <button
                        onClick={() => setAddQty((q) => q + 1)}
                        className="w-6 h-6 rounded border border-[#E8E4DC] flex items-center justify-center hover:bg-[#F3EEE6]"
                     >
                        <Plus className="w-3 h-3" />
                     </button>
                     <div className="flex gap-1 ml-1">
                        {[1, 2, 5, 10].map((n) => (
                           <button
                              key={n}
                              onClick={() => setAddQty(n)}
                              className={`px-2 py-0.5 text-xs rounded border ${
                                 addQty === n
                                    ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                                    : 'bg-white text-[#7A6F65] border-[#E8E4DC] hover:bg-[#F3EEE6]'
                              }`}
                           >
                              {n}
                           </button>
                        ))}
                     </div>
                     {addQty > 1 && (
                        <span className="ml-auto text-[10px] text-amber-700 font-medium">
                           Sẽ thêm ×{addQty}
                        </span>
                     )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                     {filteredProducts.length === 0 && (
                        <div className="col-span-2 py-8 text-center text-sm text-[#A89684]">
                           Không có sản phẩm
                        </div>
                     )}
                     {filteredProducts.map((p) => {
                        const qtyInOrder = orderedQtyMap[p.id] ?? 0;
                        const remaining = p.track_stock === 1 ? p.stock_qty - qtyInOrder : Infinity;
                        const outOfStock = remaining <= 0;
                        return (
                           <button
                              key={p.id}
                              onClick={() => addProduct(p.id)}
                              disabled={busy || outOfStock}
                              className={`text-left p-2 bg-white border rounded-lg transition-colors flex gap-2 ${
                                 outOfStock
                                    ? 'border-[#E8E4DC] opacity-50 cursor-not-allowed'
                                    : 'border-[#E8E4DC] hover:border-[#5A3D27] hover:bg-[#FAF0E6] disabled:opacity-50'
                              }`}
                           >
                              <div className="relative w-14 h-14 rounded-lg bg-[#F3EEE6] overflow-hidden flex items-center justify-center shrink-0 text-[#A89684]">
                                 {productImages[p.id] ? (
                                    <img
                                       src={productImages[p.id]}
                                       alt=""
                                       className="w-full h-full object-cover"
                                    />
                                 ) : (
                                    <ImageIcon className="w-5 h-5" strokeWidth={1.5} />
                                 )}
                                 {outOfStock && (
                                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                       <span className="text-white text-[9px] font-bold tracking-wide">
                                          HẾT
                                       </span>
                                    </div>
                                 )}
                              </div>
                              <div className="min-w-0 flex-1 py-0.5">
                                 <div className="text-sm font-medium text-[#1F1610] truncate">
                                    {p.name}
                                 </div>
                                 <div className="text-xs text-[#7A6F65] mt-0.5 truncate">
                                    {p.category_name}
                                 </div>
                                 <div className="flex items-center justify-between mt-1">
                                    <div className="text-sm font-semibold text-[#4A2E1E]">
                                       {fmtVND(p.price)}
                                    </div>
                                    {outOfStock && (
                                       <span className="text-[10px] text-red-500 font-medium">
                                          Hết hàng
                                       </span>
                                    )}
                                 </div>
                              </div>
                           </button>
                        );
                     })}
                  </div>
               </div>
            </div>

            {/* Footer */}
            <div className="bg-white border-t border-[#E8E4DC] px-6 py-4">
               <div className="flex items-center justify-between mb-3 text-sm">
                  <div className="space-x-4 text-[#7A6F65]">
                     <span>
                        Món: <span className="text-[#1F1610] font-medium">{fmtVND(totalFood)}</span>
                     </span>
                     {isBida && (
                        <span>
                           Bida:{' '}
                           <span className="text-[#1F1610] font-medium">
                              {fmtVND(totalBidaCurrent)}
                           </span>
                        </span>
                     )}
                  </div>
                  <div className="text-lg">
                     <span className="text-[#7A6F65] text-sm">Tổng: </span>
                     <span className="font-bold text-[#4A2E1E]">{fmtVND(grandTotal)}</span>
                  </div>
               </div>

               {/* Tiền khách đưa + thối lại (chỉ phụ trợ tính, không lưu) */}
               {grandTotal > 0 && (
                  <div className="mb-3 bg-[#FAF7F2] border border-[#E8E4DC] rounded-lg px-3 py-2 flex items-center gap-3 flex-wrap">
                     <span className="text-xs text-[#7A6F65] shrink-0">Khách đưa:</span>
                     <input
                        value={cashReceived}
                        onChange={(e) => {
                           const clean = e.target.value.replace(/\D/g, '');
                           setCashReceived(clean);
                        }}
                        placeholder="0"
                        className="w-32 px-2 py-1 text-sm font-medium text-right bg-white border border-[#E8E4DC] rounded focus:outline-none focus:border-[#5A3D27]"
                     />
                     <span className="text-xs text-[#A89684]">đ</span>

                     <div className="flex gap-1">
                        {[50000, 100000, 200000, 500000].map((bill) => (
                           <button
                              key={bill}
                              onClick={() => {
                                 const cur = Number(cashReceived) || 0;
                                 setCashReceived(String(cur + bill));
                              }}
                              className="px-2 py-1 text-[11px] rounded border border-[#E8E4DC] text-[#5A3D27] hover:bg-[#FAF0E6]"
                           >
                              +{(bill / 1000).toFixed(0)}k
                           </button>
                        ))}
                        <button
                           onClick={() => setCashReceived(String(grandTotal))}
                           className="px-2 py-1 text-[11px] rounded border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] font-medium"
                        >
                           Đủ
                        </button>
                        <button
                           onClick={() => setCashReceived('')}
                           className="px-2 py-1 text-[11px] rounded border border-[#E8E4DC] text-[#7A6F65] hover:bg-[#F3EEE6]"
                        >
                           Xóa
                        </button>
                     </div>

                     <div className="ml-auto text-sm">
                        <span className="text-[#7A6F65]">Thối lại: </span>
                        {(() => {
                           const received = Number(cashReceived) || 0;
                           if (received === 0) {
                              return <span className="text-[#A89684] italic">—</span>;
                           }
                           const change = received - grandTotal;
                           if (change < 0) {
                              return (
                                 <span className="font-bold text-red-600">
                                    Thiếu {fmtVND(-change)}
                                 </span>
                              );
                           }
                           return (
                              <span className="font-bold text-emerald-700">{fmtVND(change)}</span>
                           );
                        })()}
                     </div>
                  </div>
               )}

               <div className="flex gap-2">
                  {hasOrder && (
                     <button
                        onClick={cancelOrder}
                        disabled={busy}
                        className="px-4 py-2 rounded-lg text-sm font-medium border border-red-300 text-red-700 hover:bg-red-50 disabled:opacity-50 flex items-center gap-1.5"
                     >
                        <XCircle className="w-4 h-4" /> Hủy order
                     </button>
                  )}
                  <button
                     onClick={checkout}
                     disabled={busy || !hasOrder || (!hasItems && totalBidaCurrent === 0)}
                     className="flex-1 px-4 py-2 rounded-lg text-sm font-semibold bg-[#4A2E1E] text-white hover:bg-[#5C3924] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                  >
                     <CheckCircle2 className="w-4 h-4" /> Hoàn thành đơn
                  </button>
               </div>
            </div>
         </div>
      </div>
   );
}
