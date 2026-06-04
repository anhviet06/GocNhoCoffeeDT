import { useCallback, useEffect, useMemo, useState } from 'react';
import {
   BarChart3,
   Banknote,
   Calendar,
   CreditCard,
   FileDown,
   Package,
   Receipt,
   TrendingUp,
   Trophy,
   X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { StatsForRange } from '../shared/types';
import { fmtVND, isError } from '../utils';

type Period = 'today' | '7d' | '30d' | 'custom';

function pad(n: number): string {
   return String(n).padStart(2, '0');
}

function toDateStr(d: Date): string {
   return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getRange(p: Period, customFrom: string, customTo: string) {
   const now = new Date();
   if (p === 'today') {
      const t = toDateStr(now);
      return { from: t, to: t, label: `Hôm nay (${t})` };
   }
   if (p === '7d') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      return {
         from: toDateStr(start),
         to: toDateStr(now),
         label: `7 ngày gần nhất (${toDateStr(start)} → ${toDateStr(now)})`,
      };
   }
   if (p === '30d') {
      const start = new Date(now);
      start.setDate(now.getDate() - 29);
      return {
         from: toDateStr(start),
         to: toDateStr(now),
         label: `30 ngày gần nhất (${toDateStr(start)} → ${toDateStr(now)})`,
      };
   }
   return { from: customFrom, to: customTo, label: `${customFrom} → ${customTo}` };
}

export default function Stats() {
   const [period, setPeriod] = useState<Period>('today');
   const [customFrom, setCustomFrom] = useState(() => {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      return toDateStr(d);
   });
   const [customTo, setCustomTo] = useState(toDateStr(new Date()));
   const [stats, setStats] = useState<StatsForRange | null>(null);
   const [showAllTop, setShowAllTop] = useState(false);
   const [error, setError] = useState<string | null>(null);
   const [busy, setBusy] = useState(false);

   const range = useMemo(
      () => getRange(period, customFrom, customTo),
      [period, customFrom, customTo]
   );

   const reload = useCallback(async () => {
      const r = await window.api.getStatsForRange(range.from, range.to);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setStats(r);
      setError(null);
   }, [range.from, range.to]);

   useEffect(() => {
      reload();
   }, [reload]);

   const exportExcel = async () => {
      setBusy(true);
      try {
         const r = await window.api.exportStatsXlsx({
            from_date: range.from,
            to_date: range.to,
            suggested_name: `bao-cao-${range.from}_${range.to}.xlsx`,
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

   const top5 = stats?.top_products.slice(0, 5) ?? [];

   return (
      <div className="p-6 space-y-4">
         <div className="flex items-end justify-between flex-wrap gap-3">
            <div>
               <h1 className="text-3xl font-bold text-[#1F1610]">Thống kê</h1>
               <p className="text-sm text-[#7A6F65]">{range.label}</p>
            </div>
            <button
               onClick={exportExcel}
               disabled={busy || !stats}
               className="px-4 py-2 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-sm font-medium flex items-center gap-2 disabled:opacity-50"
            >
               <FileDown className="w-4 h-4" /> Xuất báo cáo Excel
            </button>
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
            <PeriodBtn active={period === '7d'} onClick={() => setPeriod('7d')} label="7 ngày" />
            <PeriodBtn active={period === '30d'} onClick={() => setPeriod('30d')} label="30 ngày" />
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
         </div>

         {!stats ? (
            <div className="py-16 text-center text-[#A89684]">
               <BarChart3 className="w-12 h-12 mx-auto opacity-30 mb-2" />
               Đang tải…
            </div>
         ) : (
            <>
               {/* Stat cards */}
               <div className="grid grid-cols-4 gap-3">
                  <StatBox
                     icon={TrendingUp}
                     label="Tổng doanh thu"
                     value={fmtVND(stats.revenue.total)}
                     accent="primary"
                  />
                  <StatBox
                     icon={Receipt}
                     label="Số HĐ"
                     value={String(stats.invoice_count)}
                  />
                  <StatBox
                     icon={Package}
                     label="Số món bán"
                     value={String(stats.product_count)}
                  />
                  <StatBox
                     icon={BarChart3}
                     label="Tiền món / Bida"
                     value={`${fmtVND(stats.revenue.food)} / ${fmtVND(stats.revenue.bida)}`}
                     small
                  />
               </div>

               {/* Phương thức thanh toán */}
               <div className="grid grid-cols-2 gap-3">
                  <PaymentRevenueBox
                     icon={Banknote}
                     label="Tiền mặt"
                     value={stats.revenue_by_method.cash}
                     total={stats.revenue.total}
                     color="emerald"
                  />
                  <PaymentRevenueBox
                     icon={CreditCard}
                     label="Chuyển khoản"
                     value={stats.revenue_by_method.transfer}
                     total={stats.revenue.total}
                     color="sky"
                  />
               </div>

               <div className="grid grid-cols-2 gap-4">
                  {/* Top products */}
                  <section className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                     <div className="bg-[#FAF7F2] px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                           <Trophy className="w-4 h-4 text-[#5A3D27]" />
                           <h2 className="text-sm font-semibold text-[#1F1610]">Top sản phẩm</h2>
                        </div>
                        {stats.top_products.length > 5 && (
                           <button
                              onClick={() => setShowAllTop(true)}
                              className="text-xs text-[#5A3D27] hover:underline"
                           >
                              Xem tất cả ({stats.top_products.length}) →
                           </button>
                        )}
                     </div>
                     <div className="divide-y divide-[#F3EEE6]">
                        {top5.length === 0 && (
                           <div className="px-4 py-8 text-center text-sm text-[#A89684] italic">
                              Chưa có dữ liệu bán hàng
                           </div>
                        )}
                        {top5.map((p, idx) => (
                           <TopProductRow
                              key={p.product_id}
                              rank={idx + 1}
                              name={p.product_name}
                              category={p.category_name}
                              qty={p.qty}
                              revenue={p.revenue}
                              maxQty={top5[0]?.qty ?? 1}
                           />
                        ))}
                     </div>
                  </section>

                  {/* By category */}
                  <section className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
                     <div className="bg-[#FAF7F2] px-4 py-3 flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-[#5A3D27]" />
                        <h2 className="text-sm font-semibold text-[#1F1610]">Theo danh mục</h2>
                     </div>
                     <div className="divide-y divide-[#F3EEE6]">
                        {stats.by_category.length === 0 && (
                           <div className="px-4 py-8 text-center text-sm text-[#A89684] italic">
                              Chưa có dữ liệu
                           </div>
                        )}
                        {stats.by_category.map((c) => (
                           <CategoryRow
                              key={c.category_id}
                              name={c.category_name}
                              qty={c.qty}
                              revenue={c.revenue}
                              foodTotal={stats.revenue.food}
                           />
                        ))}
                     </div>
                  </section>
               </div>
            </>
         )}

         {showAllTop && stats && (
            <TopProductsModal
               products={stats.top_products}
               onClose={() => setShowAllTop(false)}
            />
         )}
      </div>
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

function PaymentRevenueBox({
   icon: Icon,
   label,
   value,
   total,
   color,
}: {
   icon: LucideIcon;
   label: string;
   value: number;
   total: number;
   color: 'emerald' | 'sky';
}) {
   const percent = total > 0 ? Math.round((value / total) * 100) : 0;
   const colorMap = {
      emerald: { text: 'text-emerald-700', bar: 'bg-emerald-600', bg: 'bg-emerald-50' },
      sky: { text: 'text-sky-700', bar: 'bg-sky-600', bg: 'bg-sky-50' },
   };
   const c = colorMap[color];
   return (
      <div className="bg-white rounded-xl border border-[#E8E4DC] p-4">
         <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
               <div className={`w-8 h-8 rounded-lg ${c.bg} flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${c.text}`} strokeWidth={1.8} />
               </div>
               <div>
                  <div className="text-xs text-[#7A6F65] uppercase tracking-wider">{label}</div>
                  <div className={`text-xl font-bold ${c.text}`}>{fmtVND(value)}</div>
               </div>
            </div>
            <div className="text-right">
               <div className="text-xs text-[#7A6F65]">% tổng</div>
               <div className="text-sm font-semibold text-[#1F1610]">{percent}%</div>
            </div>
         </div>
         <div className="h-1.5 bg-[#F3EEE6] rounded-full overflow-hidden">
            <div className={`h-1.5 ${c.bar}`} style={{ width: `${percent}%` }} />
         </div>
      </div>
   );
}

function StatBox({
   icon: Icon,
   label,
   value,
   accent,
   small,
}: {
   icon: LucideIcon;
   label: string;
   value: string;
   accent?: 'primary';
   small?: boolean;
}) {
   return (
      <div
         className={`bg-white rounded-xl border border-[#E8E4DC] p-4 ${
            accent === 'primary' ? 'border-[#5A3D27]' : ''
         }`}
      >
         <div className="flex items-center gap-2 text-xs text-[#7A6F65] uppercase tracking-wider">
            <Icon className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>{label}</span>
         </div>
         <div
            className={`mt-2 font-bold text-[#1F1610] ${
               small ? 'text-base' : 'text-2xl'
            } ${accent === 'primary' ? 'text-[#4A2E1E]' : ''}`}
         >
            {value}
         </div>
      </div>
   );
}

function TopProductRow({
   rank,
   name,
   category,
   qty,
   revenue,
   maxQty,
}: {
   rank: number;
   name: string;
   category: string;
   qty: number;
   revenue: number;
   maxQty: number;
}) {
   const percent = maxQty > 0 ? Math.round((qty / maxQty) * 100) : 0;
   return (
      <div className="px-4 py-3">
         <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-[#7A6F65] w-5">#{rank}</span>
            <div className="flex-1 min-w-0">
               <div className="text-sm text-[#1F1610] truncate">{name}</div>
               <div className="text-[10px] text-[#7A6F65]">{category}</div>
            </div>
            <div className="text-right">
               <div className="text-sm font-semibold text-[#4A2E1E]">{fmtVND(revenue)}</div>
               <div className="text-[10px] text-[#7A6F65]">×{qty}</div>
            </div>
         </div>
         <div className="h-1 bg-[#F3EEE6] rounded-full overflow-hidden">
            <div className="h-1 bg-[#5A3D27]" style={{ width: `${percent}%` }} />
         </div>
      </div>
   );
}

function CategoryRow({
   name,
   qty,
   revenue,
   foodTotal,
}: {
   name: string;
   qty: number;
   revenue: number;
   foodTotal: number;
}) {
   const percent = foodTotal > 0 ? Math.round((revenue / foodTotal) * 100) : 0;
   return (
      <div className="px-4 py-3">
         <div className="flex items-center justify-between mb-1">
            <span className="text-sm text-[#1F1610]">{name}</span>
            <div className="flex items-center gap-3">
               <span className="text-xs text-[#7A6F65]">×{qty}</span>
               <span className="text-sm font-semibold text-[#4A2E1E]">{fmtVND(revenue)}</span>
               <span className="text-xs text-[#7A6F65] w-10 text-right">{percent}%</span>
            </div>
         </div>
         <div className="h-1 bg-[#F3EEE6] rounded-full overflow-hidden">
            <div className="h-1 bg-emerald-600" style={{ width: `${percent}%` }} />
         </div>
      </div>
   );
}

function TopProductsModal({
   products,
   onClose,
}: {
   products: StatsForRange['top_products'];
   onClose: () => void;
}) {
   return (
      <div className="fixed inset-0 z-50 flex items-center justify-center">
         <div className="absolute inset-0 bg-black/40" onClick={onClose} />
         <div className="relative w-[640px] max-h-[80vh] bg-[#FAF7F2] rounded-xl shadow-2xl border border-[#E8E4DC] flex flex-col">
            <div className="bg-white border-b border-[#E8E4DC] px-5 py-4 flex items-center justify-between">
               <div>
                  <div className="text-lg font-semibold text-[#1F1610]">
                     Tất cả sản phẩm đã bán
                  </div>
                  <div className="text-xs text-[#7A6F65]">{products.length} sản phẩm</div>
               </div>
               <button onClick={onClose} className="p-2 hover:bg-[#F3EEE6] rounded-lg">
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>
            <div className="overflow-y-auto">
               <table className="w-full text-sm">
                  <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase sticky top-0">
                     <tr>
                        <th className="text-left px-4 py-2 font-medium">#</th>
                        <th className="text-left px-4 py-2 font-medium">Sản phẩm</th>
                        <th className="text-left px-4 py-2 font-medium">Danh mục</th>
                        <th className="text-right px-4 py-2 font-medium">Số lượng</th>
                        <th className="text-right px-4 py-2 font-medium">Doanh thu</th>
                     </tr>
                  </thead>
                  <tbody>
                     {products.map((p, idx) => (
                        <tr key={p.product_id} className="border-t border-[#F3EEE6]">
                           <td className="px-4 py-2 text-[#7A6F65]">{idx + 1}</td>
                           <td className="px-4 py-2 text-[#1F1610]">{p.product_name}</td>
                           <td className="px-4 py-2 text-[#7A6F65]">{p.category_name}</td>
                           <td className="px-4 py-2 text-right">{p.qty}</td>
                           <td className="px-4 py-2 text-right font-medium text-[#4A2E1E]">
                              {fmtVND(p.revenue)}
                           </td>
                        </tr>
                     ))}
                  </tbody>
               </table>
            </div>
         </div>
      </div>
   );
}
