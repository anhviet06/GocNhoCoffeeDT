/** Loading spinner đơn giản dùng chung. */
export function Spinner({ size = 16, className = '' }: { size?: number; className?: string }) {
   return (
      <span
         className={`gn-spinner inline-block ${className}`}
         style={{ width: size, height: size }}
         aria-label="loading"
      />
   );
}

/** Loading block + label, dùng cho empty state đang tải. */
export function LoadingBlock({ label = 'Đang tải...' }: { label?: string }) {
   return (
      <div className="py-12 text-center text-sm text-[#7A6F65] flex flex-col items-center gap-2">
         <Spinner size={24} />
         <span>{label}</span>
      </div>
   );
}

/** Skeleton row cho table. */
export function SkeletonRow({ cols = 4 }: { cols?: number }) {
   return (
      <tr className="border-t border-[#F3EEE6] animate-pulse">
         {Array.from({ length: cols }).map((_, i) => (
            <td key={i} className="px-4 py-3">
               <div className="h-3 bg-[#F3EEE6] rounded w-3/4" />
            </td>
         ))}
      </tr>
   );
}
