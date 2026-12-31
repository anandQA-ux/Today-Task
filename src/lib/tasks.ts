import { addDays, addMonths, addWeeks, format, getDaysInMonth, parseISO, setDate } from 'date-fns';
import type { Task } from '../types';
import { toWall } from './date';

export const uid = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export function blankTask(overrides: Partial<Task> = {}): Task {
  const now = new Date().toISOString();
  return {
    id: uid(),
    title: '',
    description: '',
    priority: 'medium',
    status: 'todo',
    category: 'Work',
    dueDate: '',
    dueTime: '',
    progress: 0,
    subtasks: [],
    recurrence: 'none',
    anchorDay: null,
    spawnedNext: false,
    reminderMinutes: null,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    ...overrides,
  };
}

export function nextDueDate(task: Task): string {
  const date = parseISO(task.dueDate);
  let next: Date;
  if (task.recurrence === 'daily') next = addDays(date, 1);
  else if (task.recurrence === 'weekly') next = addWeeks(date, 1);
  else {
    const month = addMonths(date, 1);
    next = setDate(month, Math.min(task.anchorDay ?? date.getDate(), getDaysInMonth(month)));
  }
  return format(next, 'yyyy-MM-dd');
}

/**
 * Applies a status change. Returns the updated task and, when a repeating task
 * is completed for the first time, the next occurrence.
 */
export function changeStatus(task: Task, status: Task['status']): { task: Task; next?: Task } {
  const now = new Date().toISOString();
  const done = status === 'done';
  const updated: Task = {
    ...task,
    status,
    progress: done ? 100 : task.status === 'done' ? 0 : task.progress,
    completedAt: done ? (task.completedAt ?? now) : null,
    updatedAt: now,
  };
  if (!done || task.recurrence === 'none' || !task.dueDate || task.spawnedNext) {
    return { task: updated };
  }
  updated.spawnedNext = true;
  const next = blankTask({
    ...task,
    id: uid(),
    status: 'todo',
    progress: 0,
    subtasks: task.subtasks.map((s) => ({ ...s, done: false })),
    dueDate: nextDueDate(task),
    anchorDay: task.anchorDay ?? parseISO(task.dueDate).getDate(),
    spawnedNext: false,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  });
  return { task: updated, next };
}

export function isOverdue(task: Task, tz: string, now: Date = new Date()): boolean {
  if (task.status === 'done' || !task.dueDate) return false;
  return `${task.dueDate}T${task.dueTime || '23:59'}` < toWall(now, tz);
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 } as const;

export const byDue = (a: Task, b: Task) =>
  (a.dueDate || '9999').localeCompare(b.dueDate || '9999') ||
  (a.dueTime || '99').localeCompare(b.dueTime || '99') ||
  PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];

export const byPriority = (a: Task, b: Task) =>
  PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || byDue(a, b);
