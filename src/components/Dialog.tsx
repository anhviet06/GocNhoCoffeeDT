import { useCallback, useEffect, useRef, useState } from 'react';
import {
   AlertTriangle,
   CheckCircle2,
   HelpCircle,
   Info,
   X,
   XCircle,
} from 'lucide-react';

/**
 * Custom dialog system thay native confirm/alert/prompt.
 *
 *  Cách dùng:
 *     await dialog.confirm({ title, message, tone, confirmText, cancelText })
 *     await dialog.alert({ title, message, tone })
 *     await dialog.prompt({ title, message, placeholder, defaultValue, multiline })
 *
 *  Mount <DialogProvider/> 1 lần ở root (App.tsx) để dialog hoạt động.
 */

type Tone = 'primary' | 'danger' | 'warning' | 'success' | 'info';

interface ConfirmOpts {
   title?: string;
   message: string;
   confirmText?: string;
   cancelText?: string;
   tone?: Tone;
}

interface AlertOpts {
   title?: string;
   message: string;
   okText?: string;
   tone?: Tone;
}

interface PromptOpts {
   title?: string;
   message: string;
   placeholder?: string;
   defaultValue?: string;
   confirmText?: string;
   cancelText?: string;
   multiline?: boolean;
}

export interface ChoiceAction<T extends string = string> {
   label: string;
   value: T;
   tone?: Tone;
}

interface ChoiceOpts<T extends string = string> {
   title?: string;
   message: string;
   tone?: Tone;
   actions: ChoiceAction<T>[];
   cancelLabel?: string;     // null = không show nút cancel
}

interface DialogRequest {
   id: number;
   kind: 'confirm' | 'alert' | 'prompt' | 'choice';
   opts: ConfirmOpts | AlertOpts | PromptOpts | ChoiceOpts;
   resolve: (value: unknown) => void;
}

let openFn: ((req: Omit<DialogRequest, 'id'>) => void) | null = null;
let counter = 0;

function open<T>(req: Omit<DialogRequest, 'id' | 'resolve'>): Promise<T> {
   return new Promise<T>((resolve) => {
      if (!openFn) {
         // Fallback native (chưa mount provider)
         console.warn('[dialog] Provider chưa mount, fallback native.');
         if (req.kind === 'confirm') {
            const o = req.opts as ConfirmOpts;
            resolve(window.confirm(o.message) as unknown as T);
         } else if (req.kind === 'alert') {
            window.alert((req.opts as AlertOpts).message);
            resolve(undefined as T);
         } else {
            const o = req.opts as PromptOpts;
            resolve(window.prompt(o.message, o.defaultValue) as unknown as T);
         }
         return;
      }
      openFn({ ...req, resolve: resolve as (v: unknown) => void });
   });
}

export const dialog = {
   confirm: (opts: ConfirmOpts) => open<boolean>({ kind: 'confirm', opts }),
   alert: (opts: AlertOpts) => open<void>({ kind: 'alert', opts }),
   prompt: (opts: PromptOpts) => open<string | null>({ kind: 'prompt', opts }),
   choice: <T extends string>(opts: ChoiceOpts<T>) =>
      open<T | null>({ kind: 'choice', opts: opts as ChoiceOpts }),
};

// ============ Provider + UI ============

export function DialogProvider() {
   const [stack, setStack] = useState<DialogRequest[]>([]);

   useEffect(() => {
      openFn = (req) => {
         counter += 1;
         setStack((s) => [...s, { ...req, id: counter }]);
      };
      return () => {
         openFn = null;
      };
   }, []);

   const handleResolve = useCallback((id: number, value: unknown) => {
      setStack((s) => {
         const req = s.find((r) => r.id === id);
         if (req) req.resolve(value);
         return s.filter((r) => r.id !== id);
      });
   }, []);

   return (
      <>
         {stack.map((req) => (
            <DialogShell key={req.id} req={req} onResolve={handleResolve} />
         ))}
      </>
   );
}

function DialogShell({
   req,
   onResolve,
}: {
   req: DialogRequest;
   onResolve: (id: number, value: unknown) => void;
}) {
   const opts = req.opts;
   const tone = ('tone' in opts ? opts.tone : undefined) ?? 'primary';

   const close = (value: unknown) => onResolve(req.id, value);

   const handleBackdrop = () => {
      if (req.kind === 'alert') close(undefined);
      else if (req.kind === 'confirm') close(false);
      else close(null);
   };

   const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
         e.preventDefault();
         handleBackdrop();
      }
   };

   useEffect(() => {
      document.addEventListener('keydown', handleEsc);
      return () => document.removeEventListener('keydown', handleEsc);
      // eslint-disable-next-line react-hooks/exhaustive-deps
   }, []);

   return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center">
         <div
            className="absolute inset-0 bg-black/45 animate-fadeIn"
            onClick={handleBackdrop}
         />
         <div className="relative w-[440px] max-w-[92vw] bg-white rounded-2xl shadow-2xl border border-[#E8E4DC] animate-scaleIn overflow-hidden">
            {req.kind === 'confirm' && (
               <ConfirmBody opts={opts as ConfirmOpts} tone={tone} onResolve={close} />
            )}
            {req.kind === 'alert' && (
               <AlertBody opts={opts as AlertOpts} tone={tone} onResolve={close} />
            )}
            {req.kind === 'prompt' && (
               <PromptBody opts={opts as PromptOpts} onResolve={close} />
            )}
            {req.kind === 'choice' && (
               <ChoiceBody opts={opts as ChoiceOpts} tone={tone} onResolve={close} />
            )}
         </div>
      </div>
   );
}

// ============ Body components ============

function ToneIcon({ tone }: { tone: Tone }) {
   const cls = 'w-6 h-6';
   if (tone === 'danger') return <XCircle className={`${cls} text-red-600`} />;
   if (tone === 'warning') return <AlertTriangle className={`${cls} text-amber-600`} />;
   if (tone === 'success') return <CheckCircle2 className={`${cls} text-emerald-600`} />;
   if (tone === 'info') return <Info className={`${cls} text-sky-600`} />;
   return <HelpCircle className={`${cls} text-[#5A3D27]`} />;
}

function toneIconBg(tone: Tone): string {
   if (tone === 'danger') return 'bg-red-50';
   if (tone === 'warning') return 'bg-amber-50';
   if (tone === 'success') return 'bg-emerald-50';
   if (tone === 'info') return 'bg-sky-50';
   return 'bg-[#FAF0E6]';
}

function confirmBtnClass(tone: Tone): string {
   if (tone === 'danger') return 'bg-red-600 hover:bg-red-700 text-white';
   if (tone === 'warning') return 'bg-amber-600 hover:bg-amber-700 text-white';
   if (tone === 'success') return 'bg-emerald-600 hover:bg-emerald-700 text-white';
   return 'bg-[#4A2E1E] hover:bg-[#5C3924] text-white';
}

function CloseButton({ onClick }: { onClick: () => void }) {
   return (
      <button
         onClick={onClick}
         className="absolute top-3 right-3 p-1.5 rounded-lg text-[#7A6F65] hover:bg-[#F3EEE6]"
         title="Đóng"
      >
         <X className="w-4 h-4" />
      </button>
   );
}

function ConfirmBody({
   opts,
   tone,
   onResolve,
}: {
   opts: ConfirmOpts;
   tone: Tone;
   onResolve: (v: boolean) => void;
}) {
   const confirmRef = useRef<HTMLButtonElement>(null);

   useEffect(() => {
      const t = setTimeout(() => confirmRef.current?.focus(), 50);
      return () => clearTimeout(t);
   }, []);

   return (
      <>
         <CloseButton onClick={() => onResolve(false)} />
         <div className="px-6 pt-6 pb-4 flex items-start gap-4">
            <div
               className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${toneIconBg(tone)}`}
            >
               <ToneIcon tone={tone} />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
               {opts.title && (
                  <div className="text-base font-semibold text-[#1F1610] mb-1">
                     {opts.title}
                  </div>
               )}
               <div className="text-sm text-[#5A3D27] whitespace-pre-wrap">{opts.message}</div>
            </div>
         </div>
         <div className="bg-[#FAF7F2] border-t border-[#E8E4DC] px-5 py-3 flex items-center justify-end gap-2">
            <button
               onClick={() => onResolve(false)}
               className="px-4 py-2 rounded-lg border border-[#E8E4DC] text-sm text-[#1F1610] bg-white hover:bg-[#F3EEE6]"
            >
               {opts.cancelText ?? 'Hủy'}
            </button>
            <button
               ref={confirmRef}
               onClick={() => onResolve(true)}
               className={`px-4 py-2 rounded-lg text-sm font-medium ${confirmBtnClass(tone)}`}
            >
               {opts.confirmText ?? 'Đồng ý'}
            </button>
         </div>
      </>
   );
}

function AlertBody({
   opts,
   tone,
   onResolve,
}: {
   opts: AlertOpts;
   tone: Tone;
   onResolve: (v: undefined) => void;
}) {
   const okRef = useRef<HTMLButtonElement>(null);
   useEffect(() => {
      const t = setTimeout(() => okRef.current?.focus(), 50);
      return () => clearTimeout(t);
   }, []);

   return (
      <>
         <CloseButton onClick={() => onResolve(undefined)} />
         <div className="px-6 pt-6 pb-4 flex items-start gap-4">
            <div
               className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${toneIconBg(tone)}`}
            >
               <ToneIcon tone={tone} />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
               {opts.title && (
                  <div className="text-base font-semibold text-[#1F1610] mb-1">
                     {opts.title}
                  </div>
               )}
               <div className="text-sm text-[#5A3D27] whitespace-pre-wrap">{opts.message}</div>
            </div>
         </div>
         <div className="bg-[#FAF7F2] border-t border-[#E8E4DC] px-5 py-3 flex justify-end">
            <button
               ref={okRef}
               onClick={() => onResolve(undefined)}
               className={`px-4 py-2 rounded-lg text-sm font-medium ${confirmBtnClass(tone)}`}
            >
               {opts.okText ?? 'OK'}
            </button>
         </div>
      </>
   );
}

function ChoiceBody({
   opts,
   tone,
   onResolve,
}: {
   opts: ChoiceOpts;
   tone: Tone;
   onResolve: (v: string | null) => void;
}) {
   return (
      <>
         <CloseButton onClick={() => onResolve(null)} />
         <div className="px-6 pt-6 pb-4 flex items-start gap-4">
            <div
               className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${toneIconBg(tone)}`}
            >
               <ToneIcon tone={tone} />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
               {opts.title && (
                  <div className="text-base font-semibold text-[#1F1610] mb-1">
                     {opts.title}
                  </div>
               )}
               <div className="text-sm text-[#5A3D27] whitespace-pre-wrap">{opts.message}</div>
            </div>
         </div>
         <div className="bg-[#FAF7F2] border-t border-[#E8E4DC] px-5 py-3 flex items-center gap-2 flex-wrap justify-end">
            {opts.cancelLabel !== undefined && (
               <button
                  onClick={() => onResolve(null)}
                  className="px-4 py-2 rounded-lg border border-[#E8E4DC] text-sm text-[#1F1610] bg-white hover:bg-[#F3EEE6]"
               >
                  {opts.cancelLabel}
               </button>
            )}
            {opts.actions.map((a) => (
               <button
                  key={a.value}
                  onClick={() => onResolve(a.value)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${confirmBtnClass(a.tone ?? 'primary')}`}
               >
                  {a.label}
               </button>
            ))}
         </div>
      </>
   );
}

function PromptBody({
   opts,
   onResolve,
}: {
   opts: PromptOpts;
   onResolve: (v: string | null) => void;
}) {
   const [value, setValue] = useState(opts.defaultValue ?? '');
   const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

   useEffect(() => {
      const t = setTimeout(() => {
         inputRef.current?.focus();
         if (inputRef.current && 'select' in inputRef.current) {
            inputRef.current.select();
         }
      }, 50);
      return () => clearTimeout(t);
   }, []);

   const submit = () => onResolve(value);

   return (
      <>
         <CloseButton onClick={() => onResolve(null)} />
         <div className="px-6 pt-6 pb-2 flex items-start gap-4">
            <div className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 bg-[#FAF0E6]">
               <HelpCircle className="w-6 h-6 text-[#5A3D27]" />
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
               {opts.title && (
                  <div className="text-base font-semibold text-[#1F1610] mb-1">
                     {opts.title}
                  </div>
               )}
               <div className="text-sm text-[#5A3D27] whitespace-pre-wrap">{opts.message}</div>
            </div>
         </div>
         <div className="px-6 pb-4">
            {opts.multiline ? (
               <textarea
                  ref={(el) => {
                     inputRef.current = el;
                  }}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => {
                     if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        submit();
                     }
                  }}
                  placeholder={opts.placeholder}
                  rows={3}
                  className="w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27] resize-none"
               />
            ) : (
               <input
                  ref={(el) => {
                     inputRef.current = el;
                  }}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => {
                     if (e.key === 'Enter') {
                        e.preventDefault();
                        submit();
                     }
                  }}
                  placeholder={opts.placeholder}
                  className="w-full px-3 py-2 bg-white border border-[#E8E4DC] rounded-lg text-sm focus:outline-none focus:border-[#5A3D27]"
               />
            )}
         </div>
         <div className="bg-[#FAF7F2] border-t border-[#E8E4DC] px-5 py-3 flex items-center justify-end gap-2">
            <button
               onClick={() => onResolve(null)}
               className="px-4 py-2 rounded-lg border border-[#E8E4DC] text-sm text-[#1F1610] bg-white hover:bg-[#F3EEE6]"
            >
               {opts.cancelText ?? 'Hủy'}
            </button>
            <button
               onClick={submit}
               className="px-4 py-2 rounded-lg text-sm font-medium bg-[#4A2E1E] hover:bg-[#5C3924] text-white"
            >
               {opts.confirmText ?? 'OK'}
            </button>
         </div>
      </>
   );
}
