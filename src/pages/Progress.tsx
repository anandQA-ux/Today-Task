import { Paged } from '../components/Pager';
import { useState } from 'react';
import { CheckCircle2, Flame, Percent, Timer } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { completionRate, dailyStats, streak } from '../lib/analytics';
import { activitySeries, ChartCard } from '../components/Charts';
import { StatTile } from '../components/StatTile';
import { Button, Card, PageHeader, ProgressBar } from '../components/ui';

export function Progress() {
  const { data } = useData();
  const now = useNow(60_000);
  const tz = data.settings.timezone;
  const [days, setDays] = useState(14);
  const stats = dailyStats(data.tasks, tz, days, now);
  const completed = stats.reduce((n, s) => n + s.completed, 0);
  const best = stats.reduce((a, b) => (b.completed > a.completed ? b : a), stats[0]);
  const inProgress = data.tasks.filter((t) => t.status === 'in-progress');

  const count = (label: string, list: typeof data.tasks) => ({
    label,
    done: list.filter((t) => t.status === 'done').length,
    open: list.filter((t) => t.status !== 'done').length,
  });
  const categories = [...new Set(data.tasks.map((t) => t.category))].sort().map((c) => count(c, data.tasks.filter((t) => t.category === c)));
  const priorities = data.tasks.length
    ? (['high', 'medium', 'low'] as const).map((p) => count(p[0].toUpperCase() + p.slice(1), data.tasks.filter((t) => t.priority === p)))
    : [];
  const series = [
    { key: 'done' as const, name: 'Completed', color: 'var(--series-1)' },
    { key: 'open' as const, name: 'Open', color: 'var(--series-2)' },
  ];

  return (
    <>
      <PageHeader title="Progress" subtitle="How your work is moving">
        {[7, 14, 30].map((d) => (
          <Button key={d} variant={days === d ? 'primary' : 'secondary'} aria-pressed={days === d} onClick={() => setDays(d)}>
            {d} days
          </Button>
        ))}
      </PageHeader>
      <div className="tiles">
        <StatTile icon={CheckCircle2} label={`Completed, ${days} days`} value={completed} hint={`${(completed / days).toFixed(1)} per day`} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={Percent} label="Completion rate" value={`${completionRate(data.tasks)}%`} hint="of all tasks" tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <StatTile icon={Flame} label="Streak" value={streak(data.tasks, tz, now)} hint={best.completed ? `Best day: ${best.label}` : 'Finish a task to start'} tint="bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" />
        <StatTile icon={Timer} label="In progress" value={inProgress.length} hint="tasks under way" tint="bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Daily activity" rows={stats} series={activitySeries} className="lg:col-span-2" />
        <ChartCard title="By category" rows={categories} series={series} horizontal />
        <ChartCard title="By priority" rows={priorities} series={series} horizontal />
        <Card title="Work under way" className="lg:col-span-2">
          {inProgress.length === 0 && <p className="text-sm text-slate-500">Nothing is marked "In progress".</p>}
          <ul className="space-y-3">
            <Paged items={inProgress}>{(shown) => shown.map((t) => (
              <li key={t.id}>
                <div className="mb-1 flex justify-between gap-2 text-sm"><span className="min-w-0 truncate">{t.title}</span><span className="tabular-nums">{t.progress}%</span></div>
                <ProgressBar value={t.progress} />
              </li>
            ))}</Paged>
          </ul>
        </Card>
      </div>
    </>
  );
}
