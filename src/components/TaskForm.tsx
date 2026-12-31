import { useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Priority, Recurrence, Task, TaskStatus } from '../types';
import { useData } from '../context/DataContext';
import { uid } from '../lib/tasks';
import { CategoryField } from './Categories';
import { Button, Field, Modal, ReminderSelect } from './ui';

export function TaskForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const { data, saveTask, deleteTask } = useData();
  const existing = data.tasks.find((t) => t.id === task.id);
  const [draft, setDraft] = useState(task);
  const [subtitle, setSubtitle] = useState('');
  const set = (patch: Partial<Task>) => setDraft((d) => ({ ...d, ...patch }));

  const addSubtask = () => {
    if (!subtitle.trim()) return;
    set({ subtasks: [...draft.subtasks, { id: uid(), title: subtitle.trim(), done: false }] });
    setSubtitle('');
  };

  // Ticking checklist items drives the progress figure.
  const setSubtasks = (subtasks: Task['subtasks']) =>
    set({
      subtasks,
      progress: subtasks.length ? Math.round((subtasks.filter((s) => s.done).length / subtasks.length) * 100) : draft.progress,
    });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const clean: Task = {
      ...draft,
      title: draft.title.trim(),
      category: draft.category || 'Work',
      dueTime: draft.dueDate ? draft.dueTime : '',
      recurrence: draft.dueDate ? draft.recurrence : 'none',
      reminderMinutes: draft.dueDate ? draft.reminderMinutes : null,
      anchorDay: draft.dueDate === task.dueDate ? draft.anchorDay : null,
    };
    if (await saveTask(clean)) onClose();
  };

  return (
    <Modal title={existing ? 'Edit task' : 'New task'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Title" className="col-span-2">
          <input className="input" autoFocus required value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Description" className="col-span-2">
          <textarea className="input" rows={2} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <Field label="Priority">
          <select className="input" value={draft.priority} onChange={(e) => set({ priority: e.target.value as Priority })}>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={draft.status} onChange={(e) => set({ status: e.target.value as TaskStatus })}>
            <option value="todo">To do</option>
            <option value="in-progress">In progress</option>
            <option value="done">Done</option>
          </select>
        </Field>
        <Field label="Due date">
          <input type="date" className="input" value={draft.dueDate} onChange={(e) => set({ dueDate: e.target.value })} />
        </Field>
        <Field label="Due time">
          <input type="time" className="input" disabled={!draft.dueDate} value={draft.dueTime} onChange={(e) => set({ dueTime: e.target.value })} />
        </Field>
        <CategoryField kind="task" value={draft.category} onChange={(category) => set({ category })} />
        <Field label="Repeat">
          <select className="input" disabled={!draft.dueDate} value={draft.recurrence} onChange={(e) => set({ recurrence: e.target.value as Recurrence })}>
            <option value="none">Does not repeat</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </Field>
        <Field label="Reminder" className="col-span-2">
          {draft.dueDate ? (
            <ReminderSelect value={draft.reminderMinutes} onChange={(reminderMinutes) => set({ reminderMinutes })} />
          ) : (
            <input className="input" disabled value="Set a due date to add a reminder" />
          )}
        </Field>
        <Field label={`Progress: ${draft.status === 'done' ? 100 : draft.progress}%`} className="col-span-2">
          <input type="range" min={0} max={100} step={5} className="w-full accent-indigo-600" disabled={draft.status === 'done'}
            value={draft.status === 'done' ? 100 : draft.progress} onChange={(e) => set({ progress: Number(e.target.value) })} />
        </Field>

        <div className="col-span-2">
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Checklist</span>
          {draft.subtasks.map((s) => (
            <div key={s.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" className="size-4 accent-indigo-600" checked={s.done} aria-label={s.title}
                onChange={() => setSubtasks(draft.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
              <span className={`flex-1 ${s.done ? 'line-through opacity-60' : ''}`}>{s.title}</span>
              <button type="button" aria-label={`Remove ${s.title}`} onClick={() => setSubtasks(draft.subtasks.filter((x) => x.id !== s.id))}>
                <Trash2 className="size-4 text-slate-400" />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <input className="input" placeholder="Add a step" value={subtitle} onChange={(e) => setSubtitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSubtask();
                }
              }} />
            <Button variant="secondary" aria-label="Add step" onClick={addSubtask}>
              <Plus className="size-4" />
            </Button>
          </div>
        </div>

        <div className="col-span-2 mt-2 flex justify-between gap-2">
          {existing ? (
            <Button variant="ghost" className="text-rose-600" onClick={async () => { if (await deleteTask(existing)) onClose(); }}>
              <Trash2 className="size-4" /> Delete
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit">Save task</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
