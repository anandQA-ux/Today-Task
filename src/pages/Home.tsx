import { ArrowRight, CheckSquare, Wallet } from 'lucide-react';
import { MonthlyReportBanner } from '../components/MonthlyReport';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney, total, isOpen } from '../lib/finance';

/** The first screen: choose which tracker to open. */
export function Home() {
  const { data } = useData();
  const { user, signOut } = useAuth();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const due = data.tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate <= today).length;
  const bills = data.bills.filter(isOpen);

  const choices = [
    {
      href: '#/dashboard', icon: CheckSquare, title: 'Activity Tracker',
      text: 'Tasks, calendar, appointments and progress',
      status: `${due} task${due === 1 ? '' : 's'} due by today`, gradient: 'from-indigo-500 to-violet-600',
    },
    {
      href: '#/finance', icon: Wallet, title: 'Finance Tracker',
      text: 'Income, expenses, bills to pay and reports',
      status: bills.length ? `${formatMoney(total(bills), data.settings.currency)} in unpaid bills` : 'No unpaid bills', gradient: 'from-emerald-500 to-teal-600',
    },
  ];

  return (
    <main className="flex min-h-dvh flex-col pb-6">
      <header className="app-bar rounded-b-[2rem] bg-indigo-600 px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-14 text-white">
        <p className="flex items-center gap-2 text-sm font-semibold text-indigo-100">
          <CheckSquare className="size-5" /> MyDay Planner
        </p>
        <div className="mt-5 flex items-center gap-3">
          <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white/20 text-xl font-bold uppercase">
            {(data.settings.userName || user.name).charAt(0)}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold">Hello, {data.settings.userName || user.name}</h1>
            <p className="text-sm text-indigo-100">{formatKey(today, 'EEEE, d MMMM')}</p>
          </div>
        </div>
      </header>
      <div className="-mt-8 px-4">
        <MonthlyReportBanner className="mb-4 shadow-lg" />
      <div className="grid gap-4">
        <p className="sr-only">What would you like to open?</p>
        {choices.map(({ href, icon: Icon, title, text, status, gradient }) => (
          <a key={href} href={href} className={`group rounded-3xl ring-4 ring-slate-50 dark:ring-slate-950 bg-linear-to-br ${gradient} p-6 text-white shadow-lg transition hover:-translate-y-1 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500`}>
            <Icon className="size-10" />
            <h2 className="mt-4 text-xl font-bold">{title}</h2>
            <p className="mt-1 text-sm text-white/85">{text}</p>
            <p className="mt-5 flex items-center justify-between gap-2 text-sm font-semibold">
              {status}
              <ArrowRight className="size-5 shrink-0 transition group-hover:translate-x-1" />
            </p>
          </a>
        ))}
      </div>
      </div>
      <p className="mt-auto px-4 pt-8 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="wrap-break-word">{user.email}</span>
        <button type="button" onClick={signOut} className="underline">Sign out</button>
        <a href="#/privacy" className="underline">Privacy policy</a>
      </p>
    </main>
  );
}
