import { useCallback, useEffect, useMemo, useState } from 'react';
import { Coffee, Plus, RotateCcw, Save, Target, Trash2, X } from 'lucide-react';
import type { CreateTableInput, Table } from '../shared/types';
import { TableType } from '../shared/types';
import { fmtVND, isError } from '../utils';
import { dialog } from '../components/Dialog';

type TableTab = 'bida' | 'cafe' | 'deleted';

export default function TablesConfig() {
   const [tables, setTables] = useState<Table[]>([]);
   const [tab, setTab] = useState<TableTab>('bida');
   const [showCreate, setShowCreate] = useState(false);
   const [error, setError] = useState<string | null>(null);

   const reload = useCallback(async () => {
      const r = await window.api.listAllTables();
      if (isError(r)) {
         setError(r.error);
         return;
      }
      setTables(r);
      setError(null);
   }, []);

   useEffect(() => {
      reload();
   }, [reload]);

   const visibleTables = useMemo(() => {
      if (tab === 'deleted') return tables.filter((t) => t.is_deleted);
      const type = tab === 'bida' ? TableType.Billiard : TableType.Coffee;
      return tables.filter((t) => !t.is_deleted && t.type === type);
   }, [tables, tab]);

   const updateTable = async (id: number, patch: { name?: string; hourly_rate?: number; note?: string }) => {
      const r = await window.api.updateTable({ id, ...patch });
      if (isError(r)) setError(r.error);
      else await reload();
   };

   const deleteTable = async (table: Table) => {
      const ok = await dialog.confirm({
         title: 'Xóa bàn',
         message: `Xóa bàn "${table.name}"? Có thể khôi phục từ tab "Đã xóa".`,
         tone: 'danger',
         confirmText: 'Xóa',
      });
      if (!ok) return;
      const r = await window.api.deleteTable(table.id);
      if (isError(r)) {
         setError(r.error);
         return;
      }
      if (!r.success) {
         await dialog.alert({
            title: 'Không thể xóa',
            message: r.error ?? 'Không thể xóa bàn.',
            tone: 'danger',
         });
         return;
      }
      await reload();
   };

   const restoreTable = async (table: Table) => {
      const r = await window.api.restoreTable(table.id);
      if (isError(r)) setError(r.error);
      else await reload();
   };

   return (
      <div className="p-6 space-y-4">
         <div className="flex items-end justify-between">
            <div>
               <h1 className="text-3xl font-bold text-[#1F1610]">Cài đặt bàn</h1>
               <p className="text-sm text-[#7A6F65]">Thêm, sửa, xóa bàn</p>
            </div>
            <button
               onClick={() => setShowCreate(true)}
               className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium flex items-center gap-2"
            >
               <Plus className="w-4 h-4" /> Thêm bàn
            </button>
         </div>

         {error && (
            <div className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
               {error}
            </div>
         )}

         <div className="flex items-center gap-2">
            <TabButton active={tab === 'bida'} onClick={() => setTab('bida')} label="Bida" />
            <TabButton active={tab === 'cafe'} onClick={() => setTab('cafe')} label="Cafe" />
            <TabButton active={tab === 'deleted'} onClick={() => setTab('deleted')} label="Đã xóa" />
         </div>

         <div className="bg-white rounded-xl border border-[#E8E4DC] overflow-hidden">
            <table className="w-full text-sm">
               <thead className="bg-[#FAF7F2] text-[#7A6F65] text-xs uppercase">
                  <tr>
                     <th className="text-left px-4 py-3 font-medium">Tên</th>
                     <th className="text-left px-4 py-3 font-medium">Loại</th>
                     {tab === 'bida' && (
                        <th className="text-right px-4 py-3 font-medium">Giá/giờ</th>
                     )}
                     <th className="text-left px-4 py-3 font-medium">Ghi chú</th>
                     <th className="text-left px-4 py-3 font-medium">Trạng thái</th>
                     <th className="text-right px-4 py-3 font-medium">Action</th>
                  </tr>
               </thead>
               <tbody>
                  {visibleTables.length === 0 && (
                     <tr>
                        <td
                           colSpan={tab === 'bida' ? 6 : 5}
                           className="py-14 text-center text-[#A89684]"
                        >
                           Không có bàn trong tab này
                        </td>
                     </tr>
                  )}
                  {visibleTables.map((table) => (
                     <tr key={table.id} className="border-t border-[#F3EEE6] hover:bg-[#FAF7F2]">
                        <td className="px-4 py-3">
                           <InlineEdit
                              value={table.name}
                              onSave={(value) => updateTable(table.id, { name: value })}
                           />
                        </td>
                        <td className="px-4 py-3">
                           <TypeBadge type={table.type} />
                        </td>
                        {tab === 'bida' && (
                           <td className="px-4 py-3 text-right">
                              <InlineEdit
                                 value={String(table.hourly_rate)}
                                 display={fmtVND(table.hourly_rate)}
                                 align="right"
                                 numeric
                                 onSave={(value) =>
                                    updateTable(table.id, { hourly_rate: Number(value) || 0 })
                                 }
                              />
                           </td>
                        )}
                        <td className="px-4 py-3">
                           <InlineEdit
                              value={table.note ?? ''}
                              placeholder="Thêm ghi chú"
                              onSave={(value) =>
                                 updateTable(table.id, { note: value.trim() })
                              }
                           />
                        </td>
                        <td className="px-4 py-3">
                           <StatusBadge table={table} />
                        </td>
                        <td className="px-4 py-3 text-right">
                           {table.is_deleted ? (
                              <button
                                 onClick={() => restoreTable(table)}
                                 className="px-3 py-1.5 rounded-lg border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6] text-xs font-medium inline-flex items-center gap-1.5"
                              >
                                 <RotateCcw className="w-3.5 h-3.5" /> Khôi phục
                              </button>
                           ) : (
                              <button
                                 onClick={() => deleteTable(table)}
                                 className="px-3 py-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 text-xs font-medium inline-flex items-center gap-1.5"
                              >
                                 <Trash2 className="w-3.5 h-3.5" /> Xóa
                              </button>
                           )}
                        </td>
                     </tr>
                  ))}
               </tbody>
            </table>
         </div>

         {showCreate && (
            <CreateTableModal
               onClose={() => setShowCreate(false)}
               onCreated={async () => {
                  setShowCreate(false);
                  await reload();
               }}
               onError={setError}
            />
         )}
      </div>
   );
}

function TabButton({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
   return (
      <button
         onClick={onClick}
         className={`px-3 py-2 rounded-lg text-xs font-medium border ${
            active
               ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
               : 'bg-white text-[#1F1610] border-[#E8E4DC] hover:bg-[#F3EEE6]'
         }`}
      >
         {label}
      </button>
   );
}

function TypeBadge({ type }: { type: number }) {
   const isBida = type === TableType.Billiard;
   const Icon = isBida ? Target : Coffee;
   return (
      <span
         className={`inline-flex items-center gap-1.5 text-[11px] px-2 py-1 rounded-full ${
            isBida ? 'bg-[#FAF0E6] text-[#5A3D27]' : 'bg-emerald-50 text-emerald-700'
         }`}
      >
         <Icon className="w-3 h-3" />
         {isBida ? 'Bida' : 'Cafe'}
      </span>
   );
}

function StatusBadge({ table }: { table: Table }) {
   if (table.is_deleted) {
      return <span className="text-[11px] px-2 py-1 rounded-full bg-slate-100 text-slate-600">Đã xóa</span>;
   }
   if (table.is_occupied) {
      return <span className="text-[11px] px-2 py-1 rounded-full bg-amber-100 text-amber-800">Có khách</span>;
   }
   return <span className="text-[11px] px-2 py-1 rounded-full bg-emerald-100 text-emerald-700">Trống</span>;
}

function InlineEdit({
   value,
   display,
   placeholder,
   align = 'left',
   numeric,
   onSave,
}: {
   value: string;
   display?: string;
   placeholder?: string;
   align?: 'left' | 'right';
   numeric?: boolean;
   onSave: (value: string) => void;
}) {
   const [editing, setEditing] = useState(false);
   const [draft, setDraft] = useState(value);

   useEffect(() => {
      setDraft(value);
   }, [value]);

   const commit = () => {
      const next = numeric ? String(Number(draft.replace(/\D/g, '')) || 0) : draft.trim();
      setEditing(false);
      if (next !== value) onSave(next);
   };

   if (editing) {
      return (
         <input
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
               if (e.key === 'Enter') commit();
               if (e.key === 'Escape') {
                  setDraft(value);
                  setEditing(false);
               }
            }}
            className={`w-full px-2 py-1 bg-white border border-[#5A3D27] rounded text-sm focus:outline-none ${
               align === 'right' ? 'text-right' : ''
            }`}
         />
      );
   }

   return (
      <button
         onClick={() => setEditing(true)}
         className={`w-full min-h-7 px-2 py-1 rounded hover:bg-[#F3EEE6] text-sm ${
            align === 'right' ? 'text-right' : 'text-left'
         } ${!value ? 'text-[#A89684] italic' : 'text-[#1F1610]'}`}
      >
         {value ? display ?? value : placeholder ?? 'Trống'}
      </button>
   );
}

function CreateTableModal({
   onClose,
   onCreated,
   onError,
}: {
   onClose: () => void;
   onCreated: () => void;
   onError: (msg: string | null) => void;
}) {
   const [name, setName] = useState('');
   const [type, setType] = useState<TableType>(TableType.Billiard);
   const [hourlyRate, setHourlyRate] = useState(30000);
   const [note, setNote] = useState('');
   const [busy, setBusy] = useState(false);

   const create = async () => {
      if (!name.trim()) {
         onError('Vui lòng nhập tên bàn.');
         return;
      }
      const input: CreateTableInput = {
         name: name.trim(),
         type,
         hourly_rate: type === TableType.Billiard ? hourlyRate : 0,
         note: note.trim() || undefined,
      };
      setBusy(true);
      try {
         const r = await window.api.createTable(input);
         if (isError(r)) onError(r.error);
         else onCreated();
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
                  <div className="text-lg font-semibold text-[#1F1610]">Thêm bàn</div>
                  <div className="text-xs text-[#7A6F65]">Tên, loại, giá giờ và ghi chú</div>
               </div>
               <button onClick={onClose} className="p-2 hover:bg-[#F3EEE6] rounded-lg">
                  <X className="w-5 h-5 text-[#7A6F65]" />
               </button>
            </div>

            <div className="p-5 space-y-4">
               <label className="block">
                  <span className="text-xs font-medium text-[#7A6F65]">Tên</span>
                  <input
                     value={name}
                     onChange={(e) => setName(e.target.value)}
                     autoFocus
                     className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                  />
               </label>

               <div>
                  <span className="text-xs font-medium text-[#7A6F65]">Loại</span>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                     <button
                        onClick={() => setType(TableType.Billiard)}
                        className={`px-3 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 ${
                           type === TableType.Billiard
                              ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                              : 'bg-white border-[#E8E4DC] hover:bg-[#F3EEE6]'
                        }`}
                     >
                        <Target className="w-4 h-4" /> Bida
                     </button>
                     <button
                        onClick={() => setType(TableType.Coffee)}
                        className={`px-3 py-2 rounded-lg border text-sm flex items-center justify-center gap-2 ${
                           type === TableType.Coffee
                              ? 'bg-[#4A2E1E] text-white border-[#4A2E1E]'
                              : 'bg-white border-[#E8E4DC] hover:bg-[#F3EEE6]'
                        }`}
                     >
                        <Coffee className="w-4 h-4" /> Cafe
                     </button>
                  </div>
               </div>

               {type === TableType.Billiard && (
                  <label className="block">
                     <span className="text-xs font-medium text-[#7A6F65]">Giá/giờ</span>
                     <input
                        type="number"
                        min={0}
                        value={hourlyRate}
                        onChange={(e) => setHourlyRate(Number(e.target.value))}
                        className="mt-1 w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
                     />
                  </label>
               )}

               <label className="block">
                  <span className="text-xs font-medium text-[#7A6F65]">Ghi chú</span>
                  <textarea
                     value={note}
                     onChange={(e) => setNote(e.target.value)}
                     rows={3}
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
                  onClick={create}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg bg-[#4A2E1E] hover:bg-[#5C3924] text-white text-sm font-medium disabled:opacity-50 flex items-center gap-1.5"
               >
                  <Save className="w-4 h-4" /> Lưu
               </button>
            </div>
         </div>
      </div>
   );
}
