import type { Task } from '../types';
import { addDaysKey, dayKey, formatKey } from './date';

export interface DayStat {
  key: string;
  label: string;
  completed: number;
  created: number;
}

export function dailyStats(tasks: Task[], tz: string, days: number, now = new Date()): DayStat[] {
  const today = dayKey(now, tz);
  const stats: DayStat[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDaysKey(today, -i);
    stats.push({ key, label: formatKey(key, 'd MMM'), completed: 0, created: 0 });
  }
  const index = new Map(stats.map((s) => [s.key, s]));
  for (const t of tasks) {
    const created = index.get(dayKey(t.createdAt, tz));
    if (created) created.created++;
    if (t.completedAt) {
      const completed = index.get(dayKey(t.completedAt, tz));
      if (completed) completed.completed++;
    }
  }
  return stats;
}

/** Consecutive days with at least one completion. An empty today does not break it. */
export function streak(tasks: Task[], tz: string, now = new Date()): number {
  const days = new Set(tasks.flatMap((t) => (t.completedAt ? [dayKey(t.completedAt, tz)] : [])));
  let key = dayKey(now, tz);
  if (!days.has(key)) key = addDaysKey(key, -1);
  let count = 0;
  while (days.has(key)) {
    count++;
    key = addDaysKey(key, -1);
  }
  return count;
}

export const completionRate = (tasks: Task[]) =>
  tasks.length ? Math.round((tasks.filter((t) => t.status === 'done').length / tasks.length) * 100) : 0;
