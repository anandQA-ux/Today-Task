import { useEffect, useState } from 'react';
import {
  ArrowLeftRight, BarChart3, CalendarClock, CalendarDays, CheckSquare, LayoutDashboard, Moon, Receipt,
  HandCoins, Heart, Landmark, LogOut, Repeat2, Settings as Cog, MoreHorizontal, Sun, TrendingUp, Wallet, type LucideIcon,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { Modal } from './components/ui';
import { useData } from './context/DataContext';
import { useHashRoute, type Route } from './hooks/useHashRoute';
import { useReminders } from './hooks/useReminders';
import { useTheme } from './hooks/useTheme';
import { Home } from './pages/Home';
import { Dashboard } from './pages/Dashboard';
import { Tasks } from './pages/Tasks';
import { CalendarPage } from './pages/CalendarPage';
import { Appointments } from './pages/Appointments';
import { Progress } from './pages/Progress';
import { FinanceOverview } from './pages/FinanceOverview';
import { Accounts } from './pages/Accounts';
import { People } from './pages/People';
import { Transactions } from './pages/Transactions';
import { Donations } from './pages/Donations';
import { Bills } from './pages/Bills';
import { Reports } from './pages/Reports';
import { Privacy } from './pages/Privacy';
import { Settings } from './pages/Settings';

type Tracker = 'activity' | 'finance';

const NAV: Record<Tracker, [Route, string, LucideIcon][]> = {
  activity: [
    ['dashboard', 'Dashboard', LayoutDashboard],
    ['tasks', 'Tasks', CheckSquare],
    ['calendar', 'Calendar', CalendarDays],
    ['appointments', 'Appointments', CalendarClock],
    ['progress', 'Progress', TrendingUp],
  ],
  finance: [
    ['finance', 'Overview', Wallet],
    ['accounts', 'Accounts', Landmark],
    ['transactions', 'Money', ArrowLeftRight],
    ['bills', 'Bills', Receipt],
    ['people', 'People', HandCoins],
    ['donations', 'Donations', Heart],
    ['reports', 'Reports', BarChart3],
  ],
};

/** Screens with their own tab; the others are under More. */
const TABS = 4;
const tile = 'flex flex-col items-center gap-2 rounded-2xl bg-slate-100 px-2 py-4 text-center text-xs font-semibold active:scale-95 dark:bg-slate-800';

const PAGES = {
  home: Home, dashboard: Dashboard, tasks: Tasks, calendar: CalendarPage, appointments: Appointments, progress: Progress,
  finance: FinanceOverview, accounts: Accounts, people: People, transactions: Transactions, bills: Bills, donations: Donations, reports: Reports, settings: Settings, privacy: Privacy,
};

const trackerOf = (route: Route): Tracker | null =>
  NAV.finance.some(([id]) => id === route) ? 'finance' : NAV.activity.some(([id]) => id === route) ? 'activity' : null;

export default function App() {
  const route = useHashRoute();
  const { data, updateSettings } = useData();
  useTheme(data.settings.theme);
  useReminders();
  const { signOut } = useAuth();
  const Page = PAGES[route];
  const [more, setMore] = useState(false);

  // Settings is shared, so it keeps the menu of whichever tracker was last open.
  const [last, setLast] = useState<Tracker>(trackerOf(route) ?? 'activity');
  const tracker = trackerOf(route) ?? last;
  useEffect(() => setLast(tracker), [tracker]);
  useEffect(() => {
    setMore(false);
    window.scrollTo(0, 0);
  }, [route]);

  const toggleTheme = () =>
    updateSettings({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });

  if (route === 'home') {
    return (
      <div className="app-frame bg-slate-50 dark:bg-slate-950">
        <Home />
      </div>
    );
  }

  const tabs = NAV[tracker].slice(0, TABS);
  const rest = [...NAV[tracker].slice(TABS), ['settings', 'Settings', Cog] as const];
  const inMore = rest.some(([id]) => id === route) || route === 'privacy';
  const title = tracker === 'finance' ? 'Finance Tracker' : 'Activity Tracker';

  const tab = (label: string, Icon: LucideIcon, active: boolean) => (
    <>
      <span className={`rounded-full px-4 py-1 transition ${active ? 'bg-indigo-100 dark:bg-indigo-500/25' : ''}`}>
        <Icon className="size-5" />
      </span>
      <span className="max-w-full truncate">{label}</span>
    </>
  );
  const tabClass = (active: boolean) =>
    `flex min-w-0 flex-1 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-semibold ${active ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500 dark:text-slate-400'}`;

  return (
    <div className="app-frame bg-slate-50 dark:bg-slate-950">
      <main className="min-w-0 px-4 pb-40">
        <Page />
      </main>

      <nav aria-label="Main" className="tab-bar fixed bottom-0 z-40 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900">
        {tabs.map(([id, label, Icon]) => (
          <a key={id} href={`#/${id}`} aria-current={route === id ? 'page' : undefined} className={tabClass(route === id)}>
            {tab(label, Icon, route === id)}
          </a>
        ))}
        <button type="button" aria-haspopup="dialog" onClick={() => setMore(true)} className={tabClass(inMore)}>
          {tab('More', MoreHorizontal, inMore)}
        </button>
      </nav>

      {more && (
        <Modal title={title} onClose={() => setMore(false)}>
          <div className="grid grid-cols-3 gap-3">
            {rest.map(([id, label, Icon]) => (
              <a key={id} href={`#/${id}`} onClick={() => setMore(false)} aria-current={route === id ? 'page' : undefined} className={tile}>
                <Icon className="size-6 text-indigo-600 dark:text-indigo-300" />
                {label}
              </a>
            ))}
            <a href="#/home" className={tile}>
              <Repeat2 className="size-6 text-indigo-600 dark:text-indigo-300" />
              Switch tracker
            </a>
            <button type="button" onClick={() => { setMore(false); void toggleTheme(); }} className={tile}>
              <Sun className="hidden size-6 text-indigo-600 dark:block dark:text-indigo-300" />
              <Moon className="size-6 text-indigo-600 dark:hidden" />
              Theme
            </button>
            <button type="button" onClick={() => { setMore(false); void signOut(); }} className={tile}>
              <LogOut className="size-6 text-indigo-600 dark:text-indigo-300" />
              Sign out
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
