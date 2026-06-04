import { useCallback, useEffect, useMemo, useState } from 'react';
import {
   AlertTriangle,
   Ban,
   Banknote,
   Calendar,
   CreditCard,
   FileDown,
   Minus,
   Pencil,
   Plus,
   Receipt,
   Save,
   Search,
   Trash2,
   X,
} from 'lucide-react';
import type {
   EditInvoiceInput,
   EditInvoiceItem,
   EditInvoiceSession,
   Invoice,
   InvoiceWithItems,
   PaymentMethod,
   ProductWithCategory,
} from '../shared/types';
import { PaymentMethodLabel } from '../shared/types';
import {
   calculateBidaFee,
   diffMinutes,
   fmtSessionRange,
   fmtVND,
   isError,
   removeDiacritics,
} from '../utils';
import { dialog } from '../components/Dialog';

type Period = 'today' | 'week' | 'month' | 'custom';

function pad(n: number): string {
   return String(n).padStart(2, '0');
}

function toDateStr(d: Date): string {
   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function todayStr(): string {
   return toDateStr(new Date());
}

function getRangeForPeriod(
   p: Period,
   customFrom: string,
   customTo: string
): { from: string; to: string; label: string } {
   const now = new Date();
   if (p === 'today') {
      const t = toDateStr(now);
      return { from: t, to: t, label: `Hôm nay (${t})` };
   }
   if (p === 'week') {
      // ISO week: Mon..Sun
      const day = now.getDay() || 7; // Sun=0 → 7
      const monday = new Date(now);
      monday.setDate(now.getDate() - (day - 1));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return {
         from: toDateStr(monday),
         to: toDateStr(sunday),
         label: `Tuần này (${toDateStr(monday)} → ${toDateStr(sunday)})`,
      };
   }
   if (p === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return {
         from: toDateStr(first),
         to: toDateStr(last),
         label: `Tháng này (${pad(now.getMonth() + 1)}/${now.getFullYear()})`,
      };
   }
   return {
      from: customFrom,
      to: customTo,
      label: `${customFrom} → ${customTo}`,
   };
}

export default function Invoices() {
   const [period, setPeriod] = useState<Period>('today');
   const [customFrom, setCustomFrom] = useState(todayStr());
   const [customTo, setCustomTo] = useState(todayStr());
   const [invoices, setInvoices] = useState<Invoice[]>([]);
   const [selected, setSelected] = useState<InvoiceWithItems | null>(null);
   const [editing, setEditing] = useState<InvoiceWithItems | null>(null);
   const [error, setError] = useState<string | null>(null);
   const [busy, setBusy] = useState(false);

   const range = useMemo(
      () => getRangeForPeriod(period, customFrom, customTo),
      [period, customFrom, customTo]
   );

   const reload = useCallback(async () => {
      const r = await window.api.listInvoicesByDateRange(range.from, range.to);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setInvoices(r);
      setError(null);
   }, [range.from, range.to]);

   useEffect(() => {
      reload();
   }, [reload]);

   const openDetail = async (id: number) => {
      const r = await window.api.getInvoiceWithItems(id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (r) setSelected(r);
   };

   const openEdit = async (id: number) => {
      const r = await window.api.getInvoiceWithItems(id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (r) setEditing(r);
   };

   const voidInvoice = async (inv: Invoice) => {
      if (inv.is_voided) return;
      const reason = await dialog.prompt({
         title: `Hủy HĐ ${inv.invoice_no}`,
         message:
            'HĐ sẽ được đánh dấu ĐÃ HỦY, tồn kho sẽ revert. Nhập lý do (tùy chọn):',
         placeholder: 'VD: khách đổi món, nhập sai…',
         confirmText: 'Hủy HĐ',
      });
      if (reason === null) return; // cancel
      const r = await window.api.voidInvoice(inv.id, reason.trim() || undefined);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (!r.success) {
         setError(r.error ?? 'Không hủy được HĐ.');
         return;
      }
      setError(null);
      await reload();
      if (selected?.id === inv.id) setSelected(null);
   };

   const exportExcel = async () => {
      setBusy(true);
      try {
         const r = await window.api.exportInvoicesXlsx({
            from_date: range.from,
            to_date: range.to,
            suggested_name: `hoa-don-${range.from}_${range.to}.xlsx`,
         });
         if (r.error) {
            setError(r.error);
            return;
         }
         if (r.canceled) return;
         setError(null);
      } finally {
         setBusy(false);
      }
   };

   const total = useMemo(
      () => invoices.filter((i) => !i.is_voided).reduce((a, i) => a + i.total_amount, 0),
      [invoices]
   );
   const voidCount = useMemo(() => invoices.filter((i) => i.is_voided).length, [invoices]);

   return (
      <div className="p-6 space-y-4">
         <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
               <h1 className="text-3xl font-bold text-[#1F1610]">Hóa đơn</h1>
               <p className="text-sm text-[#7A6F65]">{range.label}</p>
            </div>
            <div className="flex items-center gap-3">
               <button
                  onClick={exportExcel}
                  disabled={busy || invoices.length === 0}
                  className="px-4 py-2 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-sm font-medium flex items-center gap-2 disabled:opacity-50"
               >
                  <FileDown className="w-4 h-4" /> Xuất Excel
               </button>
               <div className="text-right">
                  <div className="text-xs text-[#7A6F65]">Doanh thu</div>
                  <div className="text-2xl font-bold text-[#4A2E1E]">{fmtVND(total)}</div>
               </div>
            </div>
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
               <span>{error}</span>
               <button onClick={() => setError(null)} className="p-1 hover:bg-red-100 rounded">
                  <X className="w-3.5 h-3.5" />
               </button>
            </div>
         )}

         <div className="bg-white rounded-xl border border-[#E8E4DC] p-3 flex items-center gap-2 flex-wrap">
            <Calendar className="w-4 h-4 text-[#7A6F65]" />
            <PeriodBtn active={period === 'today'} onClick={() => setPeriod('today')} label="Hôm nay" />
            <PeriodBtn active={period === 'week'} onClick={() => setPeriod('week')} label="Tuần này" />
            <PeriodBtn
               active={period === 'month'}
               onClick={() => setPeriod('month')}
               label="Tháng này"
            />
            <PeriodBtn
               active={period === 'custom'}
               onClick={() => setPeriod('custom')}
               label="Tùy chọn"
            />
            {period === 'custom' && (
               <div className="flex items-center gap-2 ml-2">
                  <input
                     type="date"
                     value={customFrom}
                     onChange={(e) => setCustomFrom(e.target.value)}
                     className="px-3 py-1.5 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                  />
                  <span className="text-[#7A6F65]">→</span>
                  <input
                     type="date"
                     value={customTo}
                     onChange={(e) => setCustomTo(e.target.value)}
                     className="px-3 py-1.5 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                  />
               </div>
            )}
            <div className="ml-auto text-xs text-[#7A6F65]">
               {invoices.length} HĐ
               {voidCount > 0 && (
                  <span className="ml-2 text-red-700">({voidCount} đã hủy)</span>
               )}
            </div>
         </div>

         <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
            <table className="w-full text-sm">
               <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase">
                  <tr>
                     <th className="text-left px-4 py-3 font-medium">Số HĐ</th>
                     <th className="text-left px-4 py-3 font-medium">Bàn</th>
                     <th className="text-right px-4 py-3 font-medium">Món</th>
                     <th className="text-right px-4 py-3 font-medium">Bida</th>
                     <th className="text-right px-4 py-3 font-medium">Tổng</th>
                     <th className="text-right px-4 py-3 font-medium">Thời gian</th>
                     <th className="px-4 py-3 text-right font-medium">Action</th>
                  </tr>
               </thead>
               <tbody>
                  {invoices.length === 0 && (
                     <tr>
                        <td colSpan={7} className="text-center py-12 text-[#A89684]">
                           <Receipt className="w-10 h-10 mx-auto mb-2 opacity-40" />
                           Không có HĐ trong khoảng này
                        </td>
                     </tr>
                  )}
                  {invoices.map((i) => (
                     <tr
                        key={i.id}
                        className={`border-t border-[#F3EEE6] hover:bg-[#FAF7F2] ${
                           i.is_voided ? 'opacity-60' : ''
                        }`}
                     >
                        <td className="px-4 py-3 font-mono text-xs">
                           <button
                              onClick={() => openDetail(i.id)}
                              className="hover:underline text-left"
                           >
                              {i.invoice_no}
                           </button>
                           <PaymentBadge method={i.payment_method} className="ml-2" />
                           {i.is_voided && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-red-100 text-red-700 align-middle">
                                 ĐÃ HỦY
                              </span>
                           )}
                           {i.updated_at && !i.is_voided && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 align-middle">
                                 ĐÃ SỬA
                              </span>
                           )}
                        </td>
                        <td className="px-4 py-3">{i.table_name_snap}</td>
                        <td className="px-4 py-3 text-right">{fmtVND(i.food_amount)}</td>
                        <td className="px-4 py-3 text-right">{fmtVND(i.bida_amount)}</td>
                        <td className="px-4 py-3 text-right font-semibold">
                           {fmtVND(i.total_amount)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[#7A6F65] whitespace-nowrap">
                           {new Date(i.paid_at.replace(' ', 'T')).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                           })}
                        </td>
                        <td className="px-4 py-3 text-right">
                           <div className="flex items-center justify-end gap-1.5">
                              <button
                                 onClick={() => openDetail(i.id)}
                                 className="text-xs text-[#5A3D27] hover:text-[#1F1610] px-2 py-1 rounded hover:bg-[#F3EEE6]"
                                 title="Xem"
                              >
                                 Xem
                              </button>
                              {!i.is_voided && (
                                 <>
                                    <button
                                       onClick={() => openEdit(i.id)}
                                       className="p-1.5 rounded text-amber-700 hover:bg-amber-50"
                                       title="Sửa"
                                    >
                                       <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                       onClick={() => voidInvoice(i)}
                                       className="p-1.5 rounded text-red-600 hover:bg-red-50"
                                       title="Hủy HĐ"
                                    >
                                       <Ban className="w-3.5 h-3.5" />
                                    </button>
                                 </>
                              )}
                           </div>
                        </td>
                     </tr>
                  ))}
               </tbody>
            </table>
         </div>

         {selected && <InvoiceDetailDrawer invoice={selected} onClose={() => setSelected(null)} />}
         {editing && (
            <EditInvoiceModal
               invoice={editing}
               onClose={() => setEditing(null)}
               onSaved={async () => {
                  setEditing(null);
                  await reload();
               }}
               onError={setError}
            />
         )}
      </div>
   );
}

function PaymentBadge({
   method,
   className = '',
}: {
   method: PaymentMethod;
   className?: string;
}) {
   if (method === 'transfer') {
      return (
         <span
            className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 align-middle ${className}`}
            title="Chuyển khoản"
         >
            <CreditCard className="w-3 h-3" /> CK
         </span>
      );
   }
   return (
      <span
         className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 align-middle ${className}`}
         title="Tiền mặt"
      >
         <Banknote className="w-3 h-3" /> TM
      </span>
   );
}

function PeriodBtn({
   active,
   onClick,
   label,
}: {
   active: boolean;
   onClick: () => void;
   label: string;
}) {
   return (
      <button
         onClick={onClick}
         className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
            active
               ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
               : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
         }`}
      >
         {label}
      </button>
   );
}

function InvoiceDetailDrawer({
   invoice,
   onClose,
}: {
   invoice: InvoiceWithItems;
   onClose: () => void;
}) {
   return (
      <div className="fixed inset-0 z-50 flex">
         <div className="flex-1 bg-black/30 animate-fadeIn" onClick={onClose} />
         <div className="w-[500px] bg-[#FAF7F2] shadow-2xl flex flex-col animate-slideFromRight">
            <div className="bg-white border-b border-[#E8E4DC] px-6 py-4 flex items-center justify-between">
               <div>
                  <div className="font-mono text-sm text-[#7A6F65]">{invoice.invoice_no}</div>
                  <div className="text-lg font-semibold">{invoice.table_name_snap}</div>
               </div>
               <button
                  onClick={onClose}
                  className="p-2 hover:bg-[#F3EEE6] rounded-lg transition-colors"
               >
                  <X className="w-5 h-5" />
               </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
               {invoice.is_voided && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                     Hóa đơn đã bị hủy{invoice.void_reason ? `: ${invoice.void_reason}` : ''}
                  </div>
               )}
               {invoice.updated_at && !invoice.is_voided && (
                  <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                     Đã sửa lúc {invoice.updated_at}
                  </div>
               )}

               {invoice.bida_sessions.length > 0 && (
                  <div className="bg-white rounded-xl border border-[#E8E4DC] p-4">
                     <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65] mb-2">
                        Phiên Bida ({invoice.bida_sessions.length})
                     </div>
                     <div className="space-y-1">
                        {invoice.bida_sessions.map((s) => (
                           <div key={s.id} className="flex items-center justify-between text-sm">
                              <span>
                                 {fmtSessionRange(s.started_at, s.ended_at)}{' '}
                                 <span className="text-[#7A6F65]">
                                    · {s.duration_minutes}p
                                 </span>
                              </span>
                              <span className="font-medium">{fmtVND(s.fee ?? 0)}</span>
                           </div>
                        ))}
                     </div>
                  </div>
               )}

               <div className="bg-white rounded-xl border border-[#E8E4DC] p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#7A6F65] mb-2">
                     Món ({invoice.details.length})
                  </div>
                  <div className="space-y-1">
                     {invoice.details.map((d) => (
                        <div key={d.id} className="flex items-center text-sm">
                           <span className="flex-1">{d.product_name}</span>
                           <span className="w-12 text-center text-[#7A6F65]">×{d.quantity}</span>
                           <span className="w-24 text-right font-medium">
                              {fmtVND(d.line_total)}
                           </span>
                        </div>
                     ))}
                  </div>
               </div>

               <div className="bg-white rounded-xl border border-[#E8E4DC] p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                     <span className="text-[#7A6F65]">Tiền món</span>
                     <span className="font-medium">{fmtVND(invoice.food_amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                     <span className="text-[#7A6F65]">Tiền bida</span>
                     <span className="font-medium">{fmtVND(invoice.bida_amount)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-[#F3EEE6]">
                     <span className="text-[#7A6F65] text-sm">Phương thức</span>
                     <PaymentBadge method={invoice.payment_method} />
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#F3EEE6]">
                     <span className="font-semibold">Tổng</span>
                     <span className="text-xl font-bold text-[#4A2E1E]">
                        {fmtVND(invoice.total_amount)}
                     </span>
                  </div>
                  <div className="text-xs text-[#7A6F65] pt-1">
                     Thanh toán lúc{' '}
                     {new Date(invoice.paid_at.replace(' ', 'T')).toLocaleString('vi-VN')}
                  </div>
               </div>
            </div>
         </div>
      </div>
   );
}

// ============ Edit Modal ============

type DraftItem = {
   key: string;             // ổn định
   product_id: number;
   product_name: string;
   quantity: number;
   unit_price: number;
};

type DraftSession = {
   id: number;
   started_at: string;
   original_ended_at: string;
   ended_at: string;            // editable; same string format
   hourly_rate: number;
   minutes: number;             // computed
   fee: number;                 // computed
   changed: boolean;
};

function toSqlDatetime(input: string): string {
   // input from <input type="datetime-local"> => 'YYYY-MM-DDTHH:MM' → 'YYYY-MM-DD HH:MM:SS'
   if (!input) return '';
   const s = input.replace('T', ' ');
   return s.length === 16 ? `${s}:00` : s;
}

function toLocalDatetimeInput(sql: string): string {
   // 'YYYY-MM-DD HH:MM:SS' → 'YYYY-MM-DDTHH:MM'
   if (!sql) return '';
   const trimmed = sql.length >= 16 ? sql.slice(0, 16) : sql;
   return trimmed.replace(' ', 'T');
}

function EditInvoiceModal({
   invoice,
   onClose,
   onSaved,
   onError,
}: {
   invoice: InvoiceWithItems;
   onClose: () => void;
   onSaved: () => void;
   onError: (msg: string | null) => void;
}) {
   const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(invoice.payment_method);
   const [items, setItems] = useState<DraftItem[]>(() =>
      invoice.details.map((d) => ({
         key: `d-${d.id}`,
         product_id: d.product_id,
         product_name: d.product_name,
         quantity: d.quantity,
         unit_price: d.unit_price,
      }))
   );
   const [sessions, setSessions] = useState<DraftSession[]>(() =>
      invoice.bida_sessions
         .filter((s) => s.ended_at)
         .map((s) => ({
            id: s.id,
            started_at: s.started_at,
            original_ended_at: s.ended_at as string,
            ended_at: s.ended_at as string,
            hourly_rate: s.hourly_rate,
            minutes: s.duration_minutes ?? 0,
            fee: s.fee ?? 0,
            changed: false,
         }))
   );
   const [picking, setPicking] = useState(false);
   const [busy, setBusy] = useState(false);

   const foodAmount = useMemo(
      () => items.reduce((a, it) => a + it.quantity * it.unit_price, 0),
      [items]
   );
   const bidaAmount = useMemo(
      () => sessions.reduce((a, s) => a + s.fee, 0),
      [sessions]
   );
   const totalAmount = foodAmount + bidaAmount;

   const setItemQty = (key: string, qty: number) => {
      setItems((prev) =>
         prev
            .map((it) => (it.key === key ? { ...it, quantity: Math.max(0, qty) } : it))
            .filter((it) => it.quantity > 0)
      );
   };

   const removeItem = (key: string) => {
      setItems((prev) => prev.filter((it) => it.key !== key));
   };

   const addItem = (p: ProductWithCategory) => {
      setItems((prev) => {
         const existing = prev.find((it) => it.product_id === p.id);
         if (existing) {
            return prev.map((it) =>
               it.key === existing.key ? { ...it, quantity: it.quantity + 1 } : it
            );
         }
         return [
            ...prev,
            {
               key: `new-${p.id}-${Date.now()}`,
               product_id: p.id,
               product_name: p.name,
               quantity: 1,
               unit_price: p.price,
            },
         ];
      });
      setPicking(false);
   };

   const setSessionEnd = (id: number, localInput: string) => {
      const sql = toSqlDatetime(localInput);
      setSessions((prev) =>
         prev.map((s) => {
            if (s.id !== id) return s;
            const mins = diffMinutes(s.started_at, sql);
            const fee = calculateBidaFee(mins, s.hourly_rate);
            return {
               ...s,
               ended_at: sql,
               minutes: Math.round(mins),
               fee,
               changed: sql !== s.original_ended_at,
            };
         })
      );
   };

   const save = async () => {
      if (items.length === 0 && sessions.length === 0) {
         onError('HĐ trống — phải có ít nhất 1 món hoặc 1 phiên bida.');
         return;
      }
      setBusy(true);
      try {
         const payload: EditInvoiceInput = {
            invoice_id: invoice.id,
            items: items.map<EditInvoiceItem>((it) => ({
               product_id: it.product_id,
               quantity: it.quantity,
               unit_price: it.unit_price,
            })),
            sessions: sessions
               .filter((s) => s.changed)
               .map<EditInvoiceSession>((s) => ({ id: s.id, ended_at: s.ended_at })),
            payment_method: paymentMethod,
         };
         const r = await window.api.editInvoice(payload);
         if (isError(r)) {
            onError(r.error);
            return;
         }
         if (!r.success) {
            onError(r.error ?? 'Không sửa được HĐ.');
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
         <div className="absolute inset-0 bg-black/40 animate-fadeIn" onClick={onClose} />
         <div className="relative w-[760px] max-h-[92vh] flex flex-col bg-[#FAF7F2] rounded-xl shadow-2xl border border-[#E8E4DC] animate-scaleIn">
            <div className="bg-white border-b border-[#E8E4DC] px-5 py-4 flex items-center justify-between">
               <div>
                  <div className="text-lg font-semibold text-[#1F1610]">
                     Sửa hóa đơn{' '}
                     <span className="font-mono text-sm text-[#7A6F65]">{invoice.invoice_no}</span>
                  </div>
                  <div className="text-xs text-[#7A6F65]">
                     Bàn {invoice.table_name_snap}. Sửa số lượng / thêm món / đổi giờ phiên bida.
                  </div>
               </div>
               <button onClick={onClose} className="p-2 hover:bg-[#F3EEE6] rounded-lg">
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
               <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>
                     Khi lưu: tồn kho cũ revert, tồn kho mới bị trừ, HĐ đánh dấu "Đã sửa". Nếu tồn
                     không đủ cho món mới → bị block.
                  </span>
               </div>

               {/* Items */}
               <section className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                  <div className="bg-[#FAF7F2] px-4 py-2 flex items-center justify-between">
                     <div className="text-xs uppercase tracking-wider text-[#7A6F65]">
                        Món ({items.length})
                     </div>
                     <button
                        onClick={() => setPicking(true)}
                        className="px-3 py-1.5 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-xs font-medium flex items-center gap-1.5"
                     >
                        <Plus className="w-3.5 h-3.5" /> Thêm món
                     </button>
                  </div>
                  <div className="divide-y divide-[#F3EEE6]">
                     {items.length === 0 && (
                        <div className="px-4 py-3 text-sm text-[#A89684] italic">Chưa có món</div>
                     )}
                     {items.map((it) => (
                        <div key={it.key} className="px-4 py-2.5 flex items-center gap-2">
                           <div className="flex-1 min-w-0">
                              <div className="text-sm text-[#1F1610] truncate">{it.product_name}</div>
                              <div className="text-xs text-[#7A6F65]">
                                 {fmtVND(it.unit_price)} / món
                              </div>
                           </div>
                           <div className="flex items-center gap-1">
                              <button
                                 onClick={() => setItemQty(it.key, it.quantity - 1)}
                                 className="p-1 rounded border border-[#E8E4DC] hover:bg-[#F3EEE6]"
                              >
                                 <Minus className="w-3 h-3" />
                              </button>
                              <input
                                 type="number"
                                 min={1}
                                 value={it.quantity}
                                 onFocus={(e) => {
                                    const t = e.currentTarget;
                                    setTimeout(() => t.select(), 0);
                                 }}
                                 onChange={(e) =>
                                    setItemQty(it.key, Math.max(1, Number(e.target.value) || 1))
                                 }
                                 className="w-14 px-2 py-1 text-center bg-white border border-[#E8E4DC] rounded text-sm focus:outline-none focus:border-[#5A3D27]"
                              />
                              <button
                                 onClick={() => setItemQty(it.key, it.quantity + 1)}
                                 className="p-1 rounded border border-[#E8E4DC] hover:bg-[#F3EEE6]"
                              >
                                 <Plus className="w-3 h-3" />
                              </button>
                           </div>
                           <div className="w-24 text-right text-sm font-medium">
                              {fmtVND(it.quantity * it.unit_price)}
                           </div>
                           <button
                              onClick={() => removeItem(it.key)}
                              className="p-1.5 rounded text-red-600 hover:bg-red-50"
                              title="Xóa"
                           >
                              <Trash2 className="w-3.5 h-3.5" />
                           </button>
                        </div>
                     ))}
                  </div>
               </section>

               {/* Sessions */}
               {sessions.length > 0 && (
                  <section className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                     <div className="bg-[#FAF7F2] px-4 py-2 text-xs uppercase tracking-wider text-[#7A6F65]">
                        Phiên Bida ({sessions.length})
                     </div>
                     <div className="divide-y divide-[#F3EEE6]">
                        {sessions.map((s) => (
                           <div key={s.id} className="px-4 py-2.5 grid grid-cols-12 gap-2 items-center">
                              <div className="col-span-3 text-xs text-[#7A6F65]">
                                 Start: {s.started_at.slice(11, 16)}
                                 <div className="text-[10px] text-[#A89684]">
                                    {fmtVND(s.hourly_rate)}/h
                                 </div>
                              </div>
                              <label className="col-span-5 flex items-center gap-2 text-xs text-[#7A6F65]">
                                 End:
                                 <input
                                    type="datetime-local"
                                    value={toLocalDatetimeInput(s.ended_at)}
                                    onChange={(e) => setSessionEnd(s.id, e.target.value)}
                                    className="flex-1 px-2 py-1 bg-white border border-[#E8E4DC] rounded text-xs focus:outline-none focus:border-[#5A3D27]"
                                 />
                              </label>
                              <div className="col-span-2 text-xs text-[#7A6F65] text-center">
                                 {s.minutes}p
                              </div>
                              <div className="col-span-2 text-sm font-medium text-right">
                                 {fmtVND(s.fee)}
                                 {s.changed && (
                                    <div className="text-[10px] text-amber-700">đã đổi</div>
                                 )}
                              </div>
                           </div>
                        ))}
                     </div>
                  </section>
               )}

               {/* Phương thức TT */}
               <section className="bg-white rounded-xl border border-[#E8E4DC] p-4">
                  <div className="text-xs uppercase tracking-wider text-[#7A6F65] mb-2">
                     Phương thức thanh toán
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                     <button
                        onClick={() => setPaymentMethod('cash')}
                        className={`px-3 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 ${
                           paymentMethod === 'cash'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white border-[#E8E4DC] text-[#1F1610] hover:bg-[#F3EEE6]'
                        }`}
                     >
                        <Banknote className="w-4 h-4" /> Tiền mặt
                     </button>
                     <button
                        onClick={() => setPaymentMethod('transfer')}
                        className={`px-3 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 ${
                           paymentMethod === 'transfer'
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white border-[#E8E4DC] text-[#1F1610] hover:bg-[#F3EEE6]'
                        }`}
                     >
                        <CreditCard className="w-4 h-4" /> Chuyển khoản
                     </button>
                  </div>
                  {paymentMethod !== invoice.payment_method && (
                     <div className="mt-2 text-[10px] text-amber-700">
                        Đã đổi từ {PaymentMethodLabel[invoice.payment_method]} →{' '}
                        {PaymentMethodLabel[paymentMethod]}
                     </div>
                  )}
               </section>

               {/* Totals preview */}
               <section className="bg-white rounded-xl border border-[#E8E4DC] p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                     <span className="text-[#7A6F65]">Tiền món</span>
                     <span className="font-medium">{fmtVND(foodAmount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                     <span className="text-[#7A6F65]">Tiền bida</span>
                     <span className="font-medium">{fmtVND(bidaAmount)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#F3EEE6]">
                     <span className="font-semibold">Tổng mới (preview)</span>
                     <span className="text-xl font-bold text-[#4A2E1E]">{fmtVND(totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[#7A6F65]">
                     <span>Tổng cũ</span>
                     <span>{fmtVND(invoice.total_amount)}</span>
                  </div>
               </section>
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
                  <Save className="w-4 h-4" /> Lưu thay đổi
               </button>
            </div>

            {picking && (
               <ProductPicker
                  excludeIds={items.map((it) => it.product_id)}
                  onClose={() => setPicking(false)}
                  onPick={addItem}
                  onError={onError}
               />
            )}
         </div>
      </div>
   );
}

function ProductPicker({
   excludeIds,
   onClose,
   onPick,
   onError,
}: {
   excludeIds: number[];
   onClose: () => void;
   onPick: (p: ProductWithCategory) => void;
   onError: (msg: string | null) => void;
}) {
   const [products, setProducts] = useState<ProductWithCategory[]>([]);
   const [search, setSearch] = useState('');

   useEffect(() => {
      window.api.listProducts({ visibleOnly: false }).then((r) => {
         if (isError(r)) {
            onError(r.error);
            return;
         }
         setProducts(r);
      });
   }, [onError]);

   const exclude = new Set(excludeIds);
   const filtered = useMemo(() => {
      const q = removeDiacritics(search.toLowerCase().trim());
      return products
         .filter((p) => !exclude.has(p.id))
         .filter((p) => !q || removeDiacritics(p.name.toLowerCase()).includes(q));
   }, [products, search, exclude]);

   return (
      <div className="absolute inset-0 z-10 flex items-start justify-center pt-12 px-12">
         <div className="absolute inset-0 bg-black/40" onClick={onClose} />
         <div className="relative w-full max-w-md bg-white rounded-xl shadow-2xl border border-[#E8E4DC] flex flex-col max-h-[70vh]">
            <div className="border-b border-[#E8E4DC] px-4 py-3 flex items-center justify-between">
               <div className="text-sm font-semibold text-[#1F1610]">Chọn sản phẩm</div>
               <button onClick={onClose} className="p-1 hover:bg-[#F3EEE6] rounded">
                  <X className="w-4 h-4 text-[#7A6F65]" />
               </button>
            </div>
            <div className="p-3 border-b border-[#E8E4DC]">
               <div className="relative">
                  <Search className="w-4 h-4 text-[#7A6F65] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                     value={search}
                     onChange={(e) => setSearch(e.target.value)}
                     autoFocus
                     placeholder="Tìm sản phẩm..."
                     className="w-full pl-9 pr-3 py-2 text-sm border border-[#E8E4DC] rounded-lg focus:outline-none focus:border-[#5A3D27]"
                  />
               </div>
            </div>
            <div className="flex-1 overflow-y-auto">
               {filtered.length === 0 && (
                  <div className="px-4 py-6 text-center text-sm text-[#A89684] italic">
                     Không có sản phẩm phù hợp
                  </div>
               )}
               {filtered.map((p) => (
                  <button
                     key={p.id}
                     onClick={() => onPick(p)}
                     className="w-full px-4 py-2.5 text-left hover:bg-[#FAF7F2] flex items-center justify-between border-b border-[#F3EEE6] last:border-b-0"
                  >
                     <div>
                        <div className="text-sm text-[#1F1610]">{p.name}</div>
                        <div className="text-xs text-[#7A6F65]">{p.category_name}</div>
                     </div>
                     <div className="text-sm font-medium text-[#4A2E1E]">{fmtVND(p.price)}</div>
                  </button>
               ))}
            </div>
         </div>
      </div>
   );
}
