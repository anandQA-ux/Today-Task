import { CalendarPlus, Pencil, Plus } from 'lucide-react';
import type { Appointment, Task } from '../types';
import { useData } from '../context/DataContext';
import { dayKey, formatClock, formatInstant, formatKey } from '../lib/date';
import { REMINDER_OPTIONS, Button, Modal } from './ui';

export type Selection =
  | { kind: 'task'; id: string }
  | { kind: 'appointment'; id: string }
  | { kind: 'day'; day: string; time?: string };

const STATUS = { todo: 'To do', 'in-progress': 'In progress', done: 'Done' };

const reminderLabel = (value: number | null) =>
  REMINDER_OPTIONS.find(([, v]) => v === value)?.[0] ?? `${value} minutes before`;

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2 text-sm">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
            <dd className="wrap-break-word whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

/** Read-only view of a calendar day or item. Editing happens only via the Edit button. */
export function CalendarDetails({
  selection,
  onSelect,
  onClose,
  onEditTask,
  onEditAppointment,
  onAddTask,
  onAddAppointment,
}: {
  selection: Selection;
  onSelect: (s: Selection) => void;
  onClose: () => void;
  onEditTask: (t: Task) => void;
  onEditAppointment: (a: Appointment) => void;
  onAddTask: (day: string) => void;
  onAddAppointment: (day: string, time?: string) => void;
}) {
  const { data } = useData();
  const tz = data.settings.timezone;

  if (selection.kind === 'task') {
    const t = data.tasks.find((x) => x.id === selection.id);
    if (!t) return null;
    return (
      <Modal title="Task details" onClose={onClose}>
        <h3 className="mb-3 text-base font-semibold wrap-break-word">{t.title}</h3>
        <Rows
          rows={[
            ['Status', STATUS[t.status]],
            ['Priority', t.priority[0].toUpperCase() + t.priority.slice(1)],
            ['Category', t.category],
            ['Due', t.dueDate && `${formatKey(t.dueDate)}${t.dueTime ? `, ${formatClock(t.dueTime)}` : ''}`],
            ['Progress', `${t.progress}%`],
            ['Repeats', t.recurrence === 'none' ? '' : t.recurrence],
            ['Reminder', t.reminderMinutes === null ? '' : reminderLabel(t.reminderMinutes)],
            ['Description', t.description],
            ['Checklist', t.subtasks.map((s) => `${s.done ? '✓' : '○'} ${s.title}`).join('\n')],
          ]}
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onEditTask(t)}><Pencil className="size-4" /> Edit</Button>
          <Button onClick={onClose}>Close</Button>
        </div>
      </Modal>
    );
  }

  if (selection.kind === 'appointment') {
    const a = data.appointments.find((x) => x.id === selection.id);
    if (!a) return null;
    return (
      <Modal title="Appointment details" onClose={onClose}>
        <h3 className="mb-3 text-base font-semibold wrap-break-word">{a.title}</h3>
        <Rows
          rows={[
            ['Starts', formatInstant(a.start, tz, 'EEE, d MMM yyyy, h:mm a')],
            ['Ends', formatInstant(a.end, tz, 'EEE, d MMM yyyy, h:mm a')],
            ['Location', a.location],
            ['Notes', a.notes],
            ['Reminder', a.reminderMinutes === null ? '' : reminderLabel(a.reminderMinutes)],
          ]}
        />
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onEditAppointment(a)}><Pencil className="size-4" /> Edit</Button>
          <Button onClick={onClose}>Close</Button>
        </div>
      </Modal>
    );
  }

  const { day, time } = selection;
  const items = [
    ...data.appointments
      .filter((a) => dayKey(a.start, tz) <= day && dayKey(Date.parse(a.end) - 1, tz) >= day)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((a) => ({
        kind: 'appointment' as const,
        id: a.id,
        title: a.title,
        detail: `${formatInstant(a.start, tz, 'h:mm a')} – ${formatInstant(a.end, tz, 'h:mm a')}${a.location ? ` · ${a.location}` : ''}`,
      })),
    ...data.tasks
      .filter((t) => t.dueDate === day)
      .sort((a, b) => a.dueTime.localeCompare(b.dueTime))
      .map((t) => ({
        kind: 'task' as const,
        id: t.id,
        title: t.title,
        detail: `Task · ${STATUS[t.status]}${t.dueTime ? ` · ${formatClock(t.dueTime)}` : ''}`,
      })),
  ];

  return (
    <Modal title={formatKey(day)} onClose={onClose}>
      {items.length === 0 && <p className="text-sm text-slate-500">Nothing scheduled on this day.</p>}
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <button
              onClick={() => onSelect({ kind: item.kind, id: item.id })}
              className={`w-full rounded-xl border-l-4 bg-slate-50 px-3 py-2 text-left hover:bg-slate-100 dark:bg-slate-800/60 dark:hover:bg-slate-800 ${item.kind === 'task' ? 'border-teal-600' : 'border-indigo-500'}`}
            >
              <span className="block text-sm font-medium wrap-break-word">{item.title}</span>
              <span className="block text-xs text-slate-500 dark:text-slate-400">{item.detail}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => onAddTask(day)}><Plus className="size-4" /> Add task</Button>
        <Button variant="secondary" onClick={() => onAddAppointment(day, time)}><CalendarPlus className="size-4" /> Add appointment</Button>
      </div>
    </Modal>
  );
}
