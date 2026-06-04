import { useCallback, useEffect, useState } from 'react';
import { Coffee, RefreshCw, FlaskConical } from 'lucide-react';
import type {
   Table,
   Category,
   ProductWithCategory,
   Invoice,
} from '../shared/types';

const isError = <T,>(v: T | { error: string }): v is { error: string } =>
   v !== null && typeof v === 'object' && 'error' in (v as object);

function fmtVND(n: number): string {
   return n.toLocaleString('vi-VN') + 'đ';
}

export default function Home() {
   const version = (import.meta.env as { PACKAGE_VERSION?: string }).PACKAGE_VERSION ?? '0.1.0';

   const [tables, setTables] = useState<Table[]>([]);
   const [categories, setCategories] = useState<Category[]>([]);
   const [products, setProducts] = useState<ProductWithCategory[]>([]);
   const [invoices, setInvoices] = useState<Invoice[]>([]);
   const [log, setLog] = useState<string[]>([]);
   const [busy, setBusy] = useState(false);

   const pushLog = useCallback((msg: string) => {
      setLog((l) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...l].slice(0, 20));
   }, []);

   const refresh = useCallback(async () => {
      try {
         const [t, c, p, i] = await Promise.all([
            window.api.listTables(),
            window.api.listCategories(),
            window.api.listProducts(),
            window.api.listInvoicesToday(),
         ]);
         if (!isError(t)) setTables(t);
         if (!isError(c)) setCategories(c);
         if (!isError(p)) setProducts(p);
         if (!isError(i)) setInvoices(i);
      } catch (err) {
         pushLog(`refresh error: ${(err as Error).message}`);
      }
   }, [pushLog]);

   useEffect(() => {
      refresh();
   }, [refresh]);

   const runSmokeTest = async () => {
      setBusy(true);
      pushLog('=== START smoke test ===');
      try {
         // 1. Tạo product test (Cafe đen, 20k, không track stock)
         const cafeCat = categories.find((c) => c.name.toLowerCase().includes('cà phê'));
         if (!cafeCat) throw new Error('Không tìm thấy danh mục Cà phê');

         const prodRes = await window.api.createProduct({
            name: 'Cafe đen (test)',
            category_id: cafeCat.id,
            price: 20000,
         });
         if (isError(prodRes)) throw new Error(prodRes.error);
         pushLog(`✓ Tạo product #${prodRes.id} "${prodRes.name}" giá ${fmtVND(prodRes.price)}`);

         // 2. Bàn Bida 1
         const bida1 = tables.find((t) => t.name === 'Bida 1');
         if (!bida1) throw new Error('Không tìm thấy Bida 1');

         // 3. Start phiên bida
         const sessRes = await window.api.startBidaSession(bida1.id);
         if (isError(sessRes)) throw new Error(sessRes.error);
         pushLog(`✓ Start phiên bida #${sessRes.id} trên ${bida1.name}, rate ${fmtVND(sessRes.hourly_rate)}/giờ`);

         // 4. Thêm 2 cốc cafe vào order
         await window.api.addOrderItem({
            order_id: sessRes.order_id,
            product_id: prodRes.id,
            quantity: 2,
         });
         pushLog(`✓ Thêm 2x "${prodRes.name}" vào order #${sessRes.order_id}`);

         // 5. Đợi 2 giây rồi end phiên (mô phỏng "khách chơi")
         await new Promise((r) => setTimeout(r, 2000));
         const endRes = await window.api.endBidaSession(sessRes.id);
         if (isError(endRes)) throw new Error(endRes.error);
         pushLog(
            `✓ End phiên: ${endRes.duration_minutes} phút, fee ${fmtVND(endRes.fee ?? 0)}`
         );

         // 6. Checkout
         const ckRes = await window.api.checkout(sessRes.order_id);
         if (isError(ckRes)) throw new Error(ckRes.error);
         pushLog(`✓ Hoàn thành đơn → HĐ ${ckRes.invoice_no} (id=${ckRes.invoice_id})`);

         // 7. Verify invoice
         const inv = await window.api.getInvoiceWithItems(ckRes.invoice_id);
         if (isError(inv) || !inv) throw new Error('Không lấy được HĐ');
         pushLog(
            `✓ Verify HĐ: ${inv.table_name_snap}, food ${fmtVND(inv.food_amount)} + bida ${fmtVND(inv.bida_amount)} = ${fmtVND(inv.total_amount)}`
         );

         pushLog('=== ✓ Smoke test PASS ===');
      } catch (err) {
         pushLog(`✗ FAIL: ${(err as Error).message}`);
      } finally {
         setBusy(false);
         await refresh();
      }
   };

   const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
      <div className="bg-white rounded-lg border border-gray-200 p-4">
         <h3 className="text-sm font-semibold text-gray-900 mb-3">{title}</h3>
         {children}
      </div>
   );

   return (
      <div className="min-h-screen bg-gray-50 p-6">
         <div className="max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
               <div className="flex items-center gap-3">
                  <div className="p-2 bg-gray-900 rounded-lg">
                     <Coffee className="w-6 h-6 text-white" strokeWidth={1.5} />
                  </div>
                  <div>
                     <h1 className="text-xl font-bold text-gray-900">gocnho · DB Inspector</h1>
                     <p className="text-xs text-gray-500">v{version} · Phase 1 verify</p>
                  </div>
               </div>
               <div className="flex items-center gap-2">
                  <button
                     onClick={refresh}
                     className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-1.5"
                  >
                     <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </button>
                  <button
                     onClick={runSmokeTest}
                     disabled={busy}
                     className="px-3 py-1.5 text-sm bg-gray-900 text-white rounded-lg hover:bg-gray-800 disabled:opacity-50 flex items-center gap-1.5"
                  >
                     <FlaskConical className="w-3.5 h-3.5" />
                     {busy ? 'Đang chạy...' : 'Smoke test'}
                  </button>
               </div>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-4">
               {/* Tables */}
               <Section title={`Bàn (${tables.length})`}>
                  <div className="space-y-1 text-xs max-h-80 overflow-y-auto">
                     {tables.map((t) => (
                        <div
                           key={t.id}
                           className="flex items-center justify-between py-1 border-b border-gray-100 last:border-0"
                        >
                           <span className="flex items-center gap-2">
                              <span
                                 className={`w-1.5 h-1.5 rounded-full ${t.is_occupied ? 'bg-red-500' : 'bg-green-500'}`}
                              />
                              {t.name}
                           </span>
                           <span className="text-gray-500">
                              {t.type === 1 ? fmtVND(t.hourly_rate) + '/giờ' : 'CF'}
                           </span>
                        </div>
                     ))}
                  </div>
               </Section>

               {/* Categories */}
               <Section title={`Danh mục (${categories.length})`}>
                  <div className="space-y-1 text-xs">
                     {categories.map((c) => (
                        <div
                           key={c.id}
                           className="py-1 border-b border-gray-100 last:border-0"
                        >
                           {c.name}
                        </div>
                     ))}
                  </div>
               </Section>

               {/* Products */}
               <Section title={`Sản phẩm (${products.length})`}>
                  <div className="space-y-1 text-xs max-h-80 overflow-y-auto">
                     {products.length === 0 && (
                        <div className="text-gray-400 italic">Chưa có sản phẩm</div>
                     )}
                     {products.map((p) => (
                        <div
                           key={p.id}
                           className="flex items-center justify-between py-1 border-b border-gray-100 last:border-0"
                        >
                           <span>
                              {p.name}{' '}
                              <span className="text-gray-400">[{p.category_name}]</span>
                           </span>
                           <span className="text-gray-500">{fmtVND(p.price)}</span>
                        </div>
                     ))}
                  </div>
               </Section>
            </div>

            <div className="grid grid-cols-2 gap-4">
               {/* Invoices today */}
               <Section title={`HĐ hôm nay (${invoices.length})`}>
                  <div className="space-y-1 text-xs max-h-60 overflow-y-auto">
                     {invoices.length === 0 && (
                        <div className="text-gray-400 italic">Chưa có HĐ</div>
                     )}
                     {invoices.map((i) => (
                        <div
                           key={i.id}
                           className={`flex items-center justify-between py-1 border-b border-gray-100 last:border-0 ${i.is_voided ? 'text-gray-400 line-through' : ''}`}
                        >
                           <span>
                              {i.invoice_no} · {i.table_name_snap}
                           </span>
                           <span className="font-medium">{fmtVND(i.total_amount)}</span>
                        </div>
                     ))}
                  </div>
               </Section>

               {/* Log */}
               <Section title="Log">
                  <div className="space-y-0.5 text-xs font-mono max-h-60 overflow-y-auto">
                     {log.length === 0 && (
                        <div className="text-gray-400 italic">
                           Bấm "Smoke test" để chạy thử full flow Phase 1
                        </div>
                     )}
                     {log.map((line, idx) => (
                        <div
                           key={idx}
                           className={
                              line.includes('✗ FAIL')
                                 ? 'text-red-600'
                                 : line.includes('PASS')
                                   ? 'text-green-600 font-semibold'
                                   : line.includes('===')
                                     ? 'text-gray-900 font-semibold'
                                     : 'text-gray-600'
                           }
                        >
                           {line}
                        </div>
                     ))}
                  </div>
               </Section>
            </div>
         </div>
      </div>
   );
}
