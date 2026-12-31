import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ArrowLeft, Plus, X, type LucideIcon } from 'lucide-react';
import type { Priority } from '../types';

const variants = {
  primary: 'bg-indigo-600 text-white hover:bg-indigo-700',
  secondary: 'border border-slate-300 bg-white hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800',
  ghost: 'hover:bg-slate-200/70 dark:hover:bg-slate-800',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
};

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ title, action, className = '', children }: { title?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-3xl border border-slate-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`}>
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function Field({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">{label}</span>
      {children}
    </label>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  // The native dialog gives focus trapping, Escape handling and an inert background.
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="sheet max-h-[92dvh] p-0"
    >
      <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
      <div className="flex items-center justify-between gap-2 px-5 pt-1 pb-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button variant="ghost" aria-label="Close" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function EmptyState({ icon: Icon, message, action }: { icon: LucideIcon; message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
      <Icon className="size-8 opacity-50" />
      <p>{message}</p>
      {action}
    </div>
  );
}

/** The app bar at the top of every screen, followed by that screen's actions. */
export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <>
      <header className="app-bar sticky top-0 z-30 -mx-4 flex min-h-14 items-center gap-1 bg-indigo-600 px-2 pt-[env(safe-area-inset-top)] text-white print:static">
        <a href="#/home" aria-label="Back to home" className="rounded-full p-2 active:bg-white/20 print:hidden">
          <ArrowLeft className="size-6" />
        </a>
        <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{title}</h1>
      </header>
      {subtitle && <p className="pt-3 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      {children ? <div className="chips mt-3 mb-4 print:hidden">{children}</div> : <div className="h-4" />}
    </>
  );
}

/** The screen's main "add" button, floating above the tab bar. */
export function Fab({ label, icon: Icon = Plus, onClick }: { label: string; icon?: LucideIcon; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="fab fixed z-30 flex size-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/40 transition active:scale-90 print:hidden">
      <Icon className="size-6" />
    </button>
  );
}

const priorityStyles: Record<Priority, string> = {
  high: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export function Badge({ priority, children }: { priority?: Priority; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${priorityStyles[priority ?? 'low']}`}>
      {children}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

export const REMINDER_OPTIONS: [string, number | null][] = [
  ['No reminder', null],
  ['At the time', 0],
  ['5 minutes before', 5],
  ['15 minutes before', 15],
  ['30 minutes before', 30],
  ['1 hour before', 60],
  ['1 day before', 1440],
];

export function ReminderSelect({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
      {REMINDER_OPTIONS.map(([label, v]) => (
        <option key={label} value={v ?? ''}>
          {label}
        </option>
      ))}
      {value !== null && !REMINDER_OPTIONS.some(([, v]) => v === value) && <option value={value}>{value} minutes before</option>}
    </select>
  );
}
