import { CalendarDays, CheckCircle2, Circle, ListChecks, Repeat } from 'lucide-react';
import type { Task } from '../types';
import { useData } from '../context/DataContext';
import { formatClock, formatKey } from '../lib/date';
import { isOverdue } from '../lib/tasks';
import { Badge, ProgressBar } from './ui';

export function TaskItem({ task, onOpen }: { task: Task; onOpen: (task: Task) => void }) {
  const { data, setTaskStatus } = useData();
  const done = task.status === 'done';
  const overdue = isOverdue(task, data.settings.timezone);
  return (
    <li className="flex items-start gap-3 py-3">
      <button
        aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
        onClick={() => setTaskStatus(task.id, done ? 'todo' : 'done')}
        className="mt-0.5 shrink-0 rounded-full text-slate-400 hover:text-indigo-500"
      >
        {done ? <CheckCircle2 className="size-5 text-emerald-500" /> : <Circle className="size-5" />}
      </button>
      <button className="min-w-0 flex-1 text-left" onClick={() => onOpen(task)}>
        <span className={`block font-medium wrap-break-word ${done ? 'text-slate-400 line-through' : ''}`}>{task.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <Badge priority={task.priority}>{task.priority}</Badge>
          <span>{task.category}</span>
          {task.dueDate && (
            <span className={`inline-flex items-center gap-1 ${overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : ''}`}>
              <CalendarDays className="size-3" />
              {overdue && 'Overdue · '}
              {formatKey(task.dueDate, 'EEE, d MMM')}
              {task.dueTime && `, ${formatClock(task.dueTime)}`}
            </span>
          )}
          {task.recurrence !== 'none' && (
            <span className="inline-flex items-center gap-1"><Repeat className="size-3" />{task.recurrence}</span>
          )}
          {task.subtasks.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <ListChecks className="size-3" />
              {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
            </span>
          )}
        </span>
        {!done && task.progress > 0 && (
          <span className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <span className="block max-w-48 flex-1"><ProgressBar value={task.progress} /></span>
            {task.progress}%
          </span>
        )}
      </button>
    </li>
  );
}
