import type { LucideIcon } from 'lucide-react';

export default function StatCard({
   icon: Icon,
   label,
   value,
   badge,
}: {
   icon: LucideIcon;
   label: string;
   value: number | string;
   badge?: string;
}) {
   return (
      <div className="bg-white rounded-xl border border-[#E8E4DC] p-4 shadow-sm">
         <div className="flex items-start justify-between mb-3">
            <div className="w-10 h-10 rounded-lg bg-[#F3EEE6] flex items-center justify-center">
               <Icon className="w-5 h-5 text-[#5A3D27]" strokeWidth={1.8} />
            </div>
            {badge && (
               <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                  {badge}
               </span>
            )}
         </div>
         <div className="text-3xl font-bold text-[#1F1610] leading-none mb-1">{value}</div>
         <div className="text-xs text-[#7A6F65]">{label}</div>
      </div>
   );
}
