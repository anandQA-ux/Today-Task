import { Paged } from '../components/Pager';
import { useState, type FormEvent } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Flame, ListTodo, Sun } from 'lucide-react';
import type { Appointment, Task } from '../types';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useNotificationSetting } from '../hooks/useNotificationSetting';
import { useNow } from '../hooks/useNow';
import { dailyStats, streak } from '../lib/analytics';
import { dayKey, formatInstant } from '../lib/date';
import { blankTask, byPriority, isOverdue } from '../lib/tasks';
import { AppointmentForm } from '../components/AppointmentForm';
import { activitySeries, ChartCard } from '../components/Charts';
import { StatTile } from '../components/StatTile';
import { TaskForm } from '../components/TaskForm';
import { TaskItem } from '../components/TaskItem';
import { Button, Fab, Card, EmptyState, PageHeader, ProgressBar } from '../components/ui';

export function Dashboard() {
  const { data, saveTask } = useData();
  const { user } = useAuth();
  const notifications = useNotificationSetting();
  const now = useNow();
  const tz = data.settings.timezone;
  const today = dayKey(now, tz);
  const [quick, setQuick] = useState('');
  const [editing, setEditing] = useState<Task>();
  const [appt, setAppt] = useState<Appointment>();

  const open = data.tasks.filter((t) => t.status !== 'done');
  const overdue = open.filter((t) => isOverdue(t, tz, now));
  const doneToday = data.tasks.filter((t) => t.completedAt && dayKey(t.completedAt, tz) === today);
  const focus = open.filter((t) => t.dueDate && t.dueDate <= today).sort(byPriority);
  const dayTotal = focus.length + doneToday.length;
  const dayPercent = dayTotal ? Math.round((doneToday.length / dayTotal) * 100) : 0;
  const upcoming = data.appointments
    .filter((a) => Date.parse(a.end) > now.getTime())
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 5);

  const hour = Number(formatInstant(now.toISOString(), tz, 'H'));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const addQuick = async (e: FormEvent) => {
    e.preventDefault();
    if (!quick.trim()) return;
    if (await saveTask(blankTask({ title: quick.trim(), dueDate: today }))) setQuick('');
  };

  return (
    <>
      <PageHeader
        title={`${greeting}, ${data.settings.userName || user.name}`}
        subtitle={formatInstant(now.toISOString(), tz, 'EEEE, d MMMM yyyy · h:mm a')}
      />
      <Fab label="New task" onClick={() => setEditing(blankTask({ dueDate: today }))} />

      {!notifications.enabled && notifications.permission !== 'denied' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-sm dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <span>Turn on notifications to get reminders outside this window.</span>
          <Button onClick={() => notifications.setEnabled(true)}>Turn on</Button>
        </div>
      )}

      <div className="tiles">
        <StatTile icon={ListTodo} label="Open tasks" value={open.length} hint={`${focus.length} due by today`} tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <StatTile icon={CheckCircle2} label="Done today" value={doneToday.length} hint={`${dayPercent}% of today`} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={AlertTriangle} label="Overdue" value={overdue.length} hint={overdue.length ? 'Needs attention' : 'All on track'} tint="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" />
        <StatTile icon={Flame} label="Streak" value={streak(data.tasks, tz, now)} hint="days with a task done" tint="bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Today's focus" className="lg:col-span-2" action={<span className="text-sm text-slate-500">{dayPercent}%</span>}>
          <ProgressBar value={dayPercent} />
          <form onSubmit={addQuick} className="mt-3 flex gap-2">
            <input className="input" aria-label="Quick add a task for today" placeholder="Quick add a task for today…" value={quick} onChange={(e) => setQuick(e.target.value)} />
            <Button type="submit" variant="secondary">Add</Button>
          </form>
          {focus.length ? (
            <Paged items={focus}>{(shown) => (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {shown.map((t) => <TaskItem key={t.id} task={t} onOpen={setEditing} />)}
              </ul>
            )}</Paged>
          ) : (
            <EmptyState icon={Sun} message="Nothing due today. Enjoy the clear runway." />
          )}
        </Card>

        <Card title="Upcoming appointments">
          {upcoming.length ? (
            <ul className="space-y-2">
              {upcoming.map((a) => (
                <li key={a.id}>
                  <button onClick={() => setAppt(a)} className="w-full rounded-xl border-l-4 border-indigo-500 bg-slate-50 px-3 py-2 text-left hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800">
                    <span className="block text-sm font-medium wrap-break-word">{a.title}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{formatInstant(a.start, tz)}{a.location && ` · ${a.location}`}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CalendarClock} message="No upcoming appointments." />
          )}
        </Card>

        <ChartCard title="Last 7 days" rows={dailyStats(data.tasks, tz, 7, now)} series={activitySeries} className="lg:col-span-3" />
      </div>

      {editing && <TaskForm task={editing} onClose={() => setEditing(undefined)} />}
      {appt && <AppointmentForm appointment={appt} onClose={() => setAppt(undefined)} />}
    </>
  );
}
