import { Target, Coffee, Timer, ShoppingCart } from 'lucide-react';
import type { Table, Order, BidaSession } from '../shared/types';
import { fmtVND, fmtDuration, parseLocalDt, roundUpToThousand } from '../utils';

export type TableCardData = {
   table: Table;
   order: Order | null;
   runningSession: BidaSession | null;
};

export default function TableCard({
   data,
   nowMs,
   onPrimary,
   onSecondary,
}: {
   data: TableCardData;
   nowMs: number;
   onPrimary: (action: 'view' | 'create-order') => void;
   onSecondary: (action: 'start-bida' | 'end-bida' | null) => void;
}) {
   const { table, order, runningSession } = data;
   const isBida = table.type === 1;
   const Icon = isBida ? Target : Coffee;

   // State logic
   const hasRunningSession = !!runningSession;
   const hasOrder = !!order;

   // Timer + fee tạm tính (chỉ khi đang chạy)
   let timerStr = '';
   let runtimeBidaFee = 0;
   if (runningSession) {
      const elapsedSec = Math.max(0, (nowMs - parseLocalDt(runningSession.started_at)) / 1000);
      timerStr = fmtDuration(elapsedSec);
      const minutes = elapsedSec / 60;
      runtimeBidaFee = roundUpToThousand((minutes / 60) * runningSession.hourly_rate);
   }

   // Tổng tiền tạm tính
   const totalEstimate = (order?.food_amount ?? 0) + runtimeBidaFee + (order?.bida_amount ?? 0);

   // Badge + label
   let badgeText: string;
   let badgeCls: string;
   if (hasRunningSession) {
      badgeText = 'Đang Bida';
      badgeCls = 'bg-emerald-100 text-emerald-700';
   } else if (hasOrder) {
      badgeText = 'Có khách';
      badgeCls = 'bg-amber-100 text-amber-800';
   } else {
      badgeText = 'Trống';
      badgeCls = 'bg-slate-100 text-slate-600';
   }

   // Buttons
   const primaryLabel = hasOrder || hasRunningSession ? 'Xem & Thêm món' : 'Tạo order';
   const primaryAction = hasOrder || hasRunningSession ? 'view' : 'create-order';

   let secondaryLabel: string | null = null;
   let secondaryAction: 'start-bida' | 'end-bida' | null = null;
   if (isBida) {
      if (hasRunningSession) {
         secondaryLabel = 'Kết thúc';
         secondaryAction = 'end-bida';
      } else {
         secondaryLabel = 'Bắt đầu Bida';
         secondaryAction = 'start-bida';
      }
   }

   return (
      <div className="bg-white rounded-xl border border-[#E8E4DC] p-4 shadow-sm flex flex-col">
         {/* Header */}
         <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
               <Icon className="w-4 h-4 text-[#5A3D27]" strokeWidth={2} />
               <span className="font-semibold text-[#1F1610]">{table.name}</span>
            </div>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded ${badgeCls}`}>
               {badgeText}
            </span>
         </div>

         {/* Body */}
         <div className="flex-1 mb-3">
            {hasRunningSession ? (
               <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#F3EEE6] flex items-center justify-center shrink-0">
                     <Timer className="w-5 h-5 text-[#5A3D27]" strokeWidth={1.8} />
                  </div>
                  <div className="flex-1 grid grid-cols-2 gap-2 text-xs">
                     <div>
                        <div className="text-[10px] uppercase tracking-wider text-[#7A6F65] mb-0.5">
                           Thời gian
                        </div>
                        <div className="font-mono font-semibold text-[#1F1610]">{timerStr}</div>
                     </div>
                     <div className="text-right">
                        <div className="text-[10px] uppercase tracking-wider text-[#7A6F65] mb-0.5">
                           Bida
                        </div>
                        <div className="font-semibold text-[#1F1610]">{fmtVND(runtimeBidaFee)}</div>
                     </div>
                     {hasOrder && (
                        <div className="col-span-2 text-right pt-1 border-t border-[#F3EEE6]">
                           <div className="text-[10px] uppercase tracking-wider text-[#7A6F65] mb-0.5">
                              Nước/Món
                           </div>
                           <div className="font-semibold text-[#1F1610]">
                              {fmtVND(order?.food_amount ?? 0)}
                           </div>
                        </div>
                     )}
                  </div>
               </div>
            ) : hasOrder ? (
               <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                     <ShoppingCart className="w-5 h-5 text-amber-700" strokeWidth={1.8} />
                  </div>
                  <div className="flex-1">
                     <div className="text-[10px] uppercase tracking-wider text-[#7A6F65] mb-0.5">
                        Tổng tạm tính
                     </div>
                     <div className="font-semibold text-[#1F1610]">{fmtVND(totalEstimate)}</div>
                  </div>
               </div>
            ) : (
               <div className="flex items-center gap-3 opacity-50">
                  <div className="w-10 h-10 rounded-lg bg-[#F3EEE6] flex items-center justify-center shrink-0">
                     <Icon className="w-5 h-5 text-[#A89684]" strokeWidth={1.5} />
                  </div>
                  <div>
                     <div className="text-[10px] uppercase tracking-wider text-[#7A6F65] mb-0.5">
                        Trạng thái
                     </div>
                     <div className="text-sm text-[#7A6F65]">Chờ khách</div>
                  </div>
               </div>
            )}
         </div>

         {/* Buttons */}
         <div className="flex gap-2">
            <button
               onClick={() => onPrimary(primaryAction)}
               className="flex-1 px-3 py-2 rounded-lg text-xs font-medium bg-[#4A2E1E] text-white hover:bg-[#5C3924] transition-colors"
            >
               {primaryLabel}
            </button>
            {secondaryLabel && (
               <button
                  onClick={() => onSecondary(secondaryAction)}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-medium border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] transition-colors"
               >
                  {secondaryLabel}
               </button>
            )}
         </div>
      </div>
   );
}
