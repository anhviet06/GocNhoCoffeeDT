import { NavLink, useLocation } from 'react-router-dom';
import {
   BarChart3,
   Boxes,
   Coffee,
   Cog,
   LayoutGrid,
   Menu,
   PackagePlus,
   Receipt,
   RefreshCw,
   Settings2,
} from 'lucide-react';
import { fmtTodayHeader } from '../utils';

const NAV = [
   { to: '/', label: 'Tổng quan', icon: LayoutGrid },
   { to: '/menu', label: 'Menu', icon: Coffee },
   { to: '/tables-config', label: 'Cài đặt bàn', icon: Settings2 },
   { to: '/imports', label: 'Nhập hàng', icon: PackagePlus },
   { to: '/inventory', label: 'Tồn kho', icon: Boxes },
   { to: '/invoices', label: 'Hóa đơn', icon: Receipt },
   { to: '/stats', label: 'Thống kê', icon: BarChart3 },
   { to: '/settings', label: 'Cấu hình', icon: Cog },
];

export default function Layout({
   children,
   onRefresh,
}: {
   children: React.ReactNode;
   onRefresh?: () => void;
}) {
   const location = useLocation();
   const currentNav = NAV.find((n) => n.to === location.pathname) ?? NAV[0];

   return (
      <div className="h-screen flex bg-[#FAF7F2] text-[#1F1610] overflow-hidden">
         {/* Sidebar */}
         <aside className="w-56 shrink-0 bg-[#3D2817] text-[#E8DCC7] flex flex-col">
            <div className="p-4 flex items-center gap-3">
               <div className="w-10 h-10 rounded-lg bg-[#5A3D27] flex items-center justify-center">
                  <Coffee className="w-5 h-5 text-[#E8DCC7]" strokeWidth={1.8} />
               </div>
               <div className="leading-tight">
                  <div className="font-semibold text-sm">Góc Nhỏ Coffee</div>
                  <div className="text-xs text-[#A89684]">Quản lý quán</div>
               </div>
            </div>

            <nav className="flex-1 px-2 py-2 space-y-0.5">
               {NAV.map((n) => {
                  const Icon = n.icon;
                  return (
                     <NavLink
                        key={n.to}
                        to={n.to}
                        end={n.to === '/'}
                        className={({ isActive }) =>
                           `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                              isActive
                                 ? 'bg-[#5A3D27] text-white'
                                 : 'text-[#C9B89C] hover:bg-[#4A3221] hover:text-white'
                           }`
                        }
                     >
                        <Icon className="w-4 h-4" strokeWidth={1.8} />
                        <span className="flex-1">{n.label}</span>
                     </NavLink>
                  );
               })}
            </nav>

            {onRefresh && (
               <button
                  onClick={onRefresh}
                  className="m-2 px-3 py-2 rounded-lg flex items-center gap-2 text-sm text-[#C9B89C] hover:bg-[#4A3221] hover:text-white transition-colors"
               >
                  <RefreshCw className="w-4 h-4" />
                  Làm mới
               </button>
            )}
         </aside>

         {/* Main */}
         <div className="flex-1 flex flex-col overflow-hidden">
            {/* Header */}
            <header className="h-14 shrink-0 bg-white border-b border-[#E8E4DC] px-6 flex items-center justify-between">
               <div className="flex items-center gap-3 text-sm">
                  <Menu className="w-4 h-4 text-[#7A6F65]" />
                  <span className="text-[#7A6F65]">Góc Nhỏ Coffee</span>
                  <span className="text-[#7A6F65]">›</span>
                  <span className="font-medium text-[#1F1610]">{currentNav.label}</span>
               </div>
               <div className="flex items-center gap-4">
                  {onRefresh && (
                     <button
                        onClick={onRefresh}
                        className="p-1.5 hover:bg-[#F3EEE6] rounded transition-colors"
                        title="Làm mới"
                     >
                        <RefreshCw className="w-4 h-4 text-[#7A6F65]" />
                     </button>
                  )}
                  <div className="text-right leading-tight">
                     <div className="text-sm font-medium">Quản lý</div>
                     <div className="text-xs text-[#7A6F65]">{fmtTodayHeader()}</div>
                  </div>
               </div>
            </header>

            <main className="flex-1 overflow-y-auto">{children}</main>
         </div>
      </div>
   );
}
