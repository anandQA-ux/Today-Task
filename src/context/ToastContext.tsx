import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Bell, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { uid } from '../lib/tasks';

type Kind = 'success' | 'error' | 'reminder';
interface Toast {
  id: string;
  kind: Kind;
  message: string;
  action?: { label: string; run: () => void };
}
type Show = (message: string, kind?: Kind, action?: Toast['action']) => void;

const ToastContext = createContext<Show>(() => {});
export const useToast = () => useContext(ToastContext);

const headings = { success: 'Success', error: 'Failed', reminder: 'Reminder' };
const edges = { success: 'border-l-emerald-500', error: 'border-l-rose-500', reminder: 'border-l-indigo-500' };
const icons = { success: CheckCircle2, error: AlertTriangle, reminder: Bell };
const tints = { success: 'text-emerald-500', error: 'text-rose-500', reminder: 'text-indigo-500' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: string) => setToasts((list) => list.filter((t) => t.id !== id)), []);
  const show = useCallback<Show>(
    (message, kind = 'success', action) => {
      const id = uid();
      setToasts((list) => [...list.slice(-3), { id, kind, message, action }]);
      // Reminders and errors stay until dismissed.
      if (kind === 'success') setTimeout(() => dismiss(id), action ? 7000 : 3500);
    },
    [dismiss],
  );
  // The top layer keeps alerts visible above open dialogs; re-showing moves them to the front.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (toasts.length) el.showPopover();
  }, [toasts]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div ref={box} popover="manual" aria-live="polite" className="fixed inset-x-0 top-3 bottom-auto z-60 m-0 mx-auto w-[min(24rem,calc(100vw-1.5rem))] flex-col gap-2 overflow-visible border-0 bg-transparent p-0 text-inherit [&:popover-open]:flex">
        {toasts.map((t) => {
          const Icon = icons[t.kind];
          return (
            <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-xl border border-l-4 border-slate-200 bg-white p-3 ${edges[t.kind]} text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900`}>
              <Icon className={`mt-0.5 size-4 shrink-0 ${tints[t.kind]}`} />
              <span className="min-w-0 flex-1 wrap-break-word"><b className="block">{headings[t.kind]}</b>{t.message}</span>
              {t.action && (
                <button
                  className="font-semibold text-indigo-600 dark:text-indigo-400"
                  onClick={() => {
                    t.action!.run();
                    dismiss(t.id);
                  }}
                >
                  {t.action.label}
                </button>
              )}
              <button aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <X className="size-4 text-slate-400" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
