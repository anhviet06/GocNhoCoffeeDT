import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
   AlertTriangle,
   Armchair,
   ChevronDown,
   ChevronUp,
   LayoutGrid,
   ShoppingCart,
   Target,
} from 'lucide-react';
import type { Table, Order, BidaSession, ProductWithCategory } from '../shared/types';
import { isError } from '../utils';
import StatCard from '../components/StatCard';
import TableCard from '../components/TableCard';
import TableDrawer from '../components/TableDrawer';
import { useTick } from '../hooks/useTick';
import { dialog } from '../components/Dialog';

type TableSnapshot = {
   table: Table;
   order: Order | null;
   runningSession: BidaSession | null;
};

export default function Overview() {
   const [snapshots, setSnapshots] = useState<TableSnapshot[]>([]);
   const [selectedTable, setSelectedTable] = useState<Table | null>(null);
   const [lowStock, setLowStock] = useState<ProductWithCategory[]>([]);
   const [error, setError] = useState<string | null>(null);
   const nowMs = useTick(1000);

   const reload = useCallback(async () => {
      try {
         const [tRes, lowRes] = await Promise.all([
            window.api.listTables(),
            window.api.getLowStockProducts(),
         ]);
         if (isError(tRes)) {
            setError(tRes.error);
            return;
         }
         // For each table, fetch pending order + running session in parallel
         const snaps = await Promise.all(
            tRes.map(async (table): Promise<TableSnapshot> => {
               const [orderRes, sessRes] = await Promise.all([
                  window.api.getPendingOrderByTable(table.id),
                  table.type === 1
                     ? window.api.getRunningBidaSession(table.id)
                     : Promise.resolve(null),
               ]);
               return {
                  table,
                  order: isError(orderRes) ? null : orderRes,
                  runningSession: !sessRes || isError(sessRes) ? null : sessRes,
               };
            })
         );
         setSnapshots(snaps);
         setLowStock(isError(lowRes) ? [] : lowRes);
         setError(null);
      } catch (e) {
         setError((e as Error).message);
      }
   }, []);

   useEffect(() => {
      reload();
      // Poll every 5s để bắt thay đổi (vd nếu mở 2 window)
      const id = setInterval(reload, 5000);
      return () => clearInterval(id);
   }, [reload]);

   const stats = useMemo(() => {
      const playingBida = snapshots.filter((s) => s.runningSession).length;
      const hasOrder = snapshots.filter((s) => s.order && !s.runningSession).length;
      const empty = snapshots.filter((s) => !s.order && !s.runningSession).length;
      const total = snapshots.length;
      return { playingBida, hasOrder, empty, total };
   }, [snapshots]);

   const bidaTables = snapshots.filter((s) => s.table.type === 1);

   // Khu Cafe: bàn có order Pending lên trước, bàn trống xuống cuối.
   // Trong cùng nhóm giữ thứ tự theo id (Cafe 1 → Cafe 15).
   const cafeTables = snapshots
      .filter((s) => s.table.type === 2)
      .sort((a, b) => {
         const aActive = a.order ? 0 : 1;
         const bActive = b.order ? 0 : 1;
         if (aActive !== bActive) return aActive - bActive;
         return a.table.id - b.table.id;
      });

   const openDrawer = (t: Table) => setSelectedTable(t);
   const closeDrawer = () => {
      setSelectedTable(null);
      reload();
   };

   const startBidaFromCard = async (tableId: number) => {
      const r = await window.api.startBidaSession(tableId);
      if (isError(r)) {
         await dialog.alert({ title: 'Lỗi', message: r.error, tone: 'danger' });
      } else {
         // Mở drawer luôn
         const t = snapshots.find((s) => s.table.id === tableId)?.table;
         if (t) setSelectedTable(t);
      }
      reload();
   };

   const endBidaFromCard = async (sessionId: number) => {
      const ok = await dialog.confirm({
         title: 'Kết thúc phiên bida',
         message: 'Kết thúc phiên bida này? Phí sẽ được chốt theo thời điểm hiện tại.',
         tone: 'warning',
         confirmText: 'Kết thúc',
      });
      if (!ok) return;
      const r = await window.api.endBidaSession(sessionId);
      if (isError(r)) await dialog.alert({ title: 'Lỗi', message: r.error, tone: 'danger' });
      reload();
   };

   return (
      <div className="p-6 space-y-4">
         {/* Title */}
         <div>
            <h1 className="text-3xl font-bold text-[#1F1610]">Quản lý bàn</h1>
            <p className="text-sm text-[#7A6F65]">Trạng thái theo thời gian thực</p>
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
               {error}
            </div>
         )}

         {/* Stats */}
         <div className="grid grid-cols-4 gap-3">
            <StatCard
               icon={Target}
               label="Bàn đang chơi Bida"
               value={stats.playingBida}
               badge={stats.playingBida > 0 ? `${stats.playingBida} Live` : undefined}
            />
            <StatCard icon={ShoppingCart} label="Bàn có order" value={stats.hasOrder} />
            <StatCard icon={Armchair} label="Bàn trống" value={stats.empty} />
            <StatCard icon={LayoutGrid} label="Tổng số bàn" value={stats.total} />
         </div>

         {/* Sắp hết */}
         {lowStock.length > 0 && <LowStockSection items={lowStock} />}

         {/* Khu Bida */}
         <SectionHeader title="Khu Bida" count={bidaTables.length} />
         <div className="grid grid-cols-4 gap-3">
            {bidaTables.map((s) => (
               <TableCard
                  key={s.table.id}
                  data={s}
                  nowMs={nowMs}
                  onPrimary={() => openDrawer(s.table)}
                  onSecondary={(action) => {
                     if (action === 'start-bida') startBidaFromCard(s.table.id);
                     else if (action === 'end-bida' && s.runningSession)
                        endBidaFromCard(s.runningSession.id);
                  }}
               />
            ))}
         </div>

         {/* Khu Cafe */}
         <SectionHeader title="Khu Cafe" count={cafeTables.length} />
         <div className="grid grid-cols-4 gap-3">
            {cafeTables.map((s) => (
               <TableCard
                  key={s.table.id}
                  data={s}
                  nowMs={nowMs}
                  onPrimary={() => openDrawer(s.table)}
                  onSecondary={() => {}}
               />
            ))}
         </div>

         {selectedTable && (
            <TableDrawer
               table={selectedTable}
               onClose={closeDrawer}
               onChanged={reload}
            />
         )}
      </div>
   );
}

function SectionHeader({ title, count }: { title: string; count: number }) {
   return (
      <div className="flex items-center gap-2 pt-2">
         <span className="w-2 h-2 rounded-full bg-[#5A3D27]"></span>
         <h2 className="text-sm font-semibold text-[#1F1610]">{title}</h2>
         <span className="text-[10px] px-2 py-0.5 rounded bg-[#F3EEE6] text-[#7A6F65]">
            {count} bàn
         </span>
      </div>
   );
}

function LowStockSection({ items }: { items: ProductWithCategory[] }) {
   const [open, setOpen] = useState(true);
   const navigate = useNavigate();
   const visible = items.slice(0, 5);
   const remaining = items.length - visible.length;

   return (
      <div className="rounded-xl border border-amber-300 bg-amber-50">
         <button
            onClick={() => setOpen((v) => !v)}
            className="w-full px-4 py-3 flex items-center gap-2 text-left"
         >
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            <span className="text-sm font-semibold text-amber-900">Sắp hết</span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-medium">
               {items.length} sản phẩm
            </span>
            <div className="ml-auto flex items-center gap-2">
               <span
                  onClick={(e) => {
                     e.stopPropagation();
                     navigate('/inventory');
                  }}
                  className="text-xs text-amber-800 hover:text-amber-900 underline cursor-pointer"
               >
                  Xem tất cả →
               </span>
               {open ? (
                  <ChevronUp className="w-4 h-4 text-amber-700" />
               ) : (
                  <ChevronDown className="w-4 h-4 text-amber-700" />
               )}
            </div>
         </button>
         {open && (
            <div className="px-4 pb-3 space-y-1">
               {visible.map((p) => (
                  <div
                     key={p.id}
                     className="flex items-center justify-between text-sm bg-white rounded-lg px-3 py-1.5 border border-amber-200"
                  >
                     <span className="text-[#1F1610]">{p.name}</span>
                     <span className="text-xs font-medium text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                        Tồn: {p.stock_qty}
                     </span>
                  </div>
               ))}
               {remaining > 0 && (
                  <div className="text-xs text-amber-800 italic pt-1">
                     … và {remaining} sản phẩm khác
                  </div>
               )}
            </div>
         )}
      </div>
   );
}
