import { Paged } from '../components/Pager';
import { useState } from 'react';
import { ClipboardList, Columns3, List, Search } from 'lucide-react';
import type { Task, TaskStatus } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { dayKey } from '../lib/date';
import { blankTask, byDue, byPriority, isOverdue } from '../lib/tasks';
import { TaskForm } from '../components/TaskForm';
import { TaskItem } from '../components/TaskItem';
import { Fab, Button, Card, EmptyState, PageHeader } from '../components/ui';

type Filter = 'open' | 'today' | 'overdue' | 'done' | 'all';
const COLUMNS: [TaskStatus, string][] = [['todo', 'To do'], ['in-progress', 'In progress'], ['done', 'Done']];

export function Tasks() {
  const { data, setTaskStatus } = useData();
  const now = useNow();
  const tz = data.settings.timezone;
  const [view, setView] = useState<'list' | 'board'>('list');
  const [filter, setFilter] = useState<Filter>('open');
  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<'due' | 'priority'>('due');
  const [editing, setEditing] = useState<Task>();

  const q = query.trim().toLowerCase();
  const matching = data.tasks
    .filter((t) => !q || `${t.title} ${t.description}`.toLowerCase().includes(q))
    .filter((t) => !priority || t.priority === priority)
    .filter((t) => !category || t.category === category)
    .sort(sort === 'due' ? byDue : byPriority);

  const today = dayKey(now, tz);
  const visible = matching.filter((t) => {
    if (filter === 'open') return t.status !== 'done';
    if (filter === 'today') return t.dueDate === today;
    if (filter === 'overdue') return isOverdue(t, tz, now);
    if (filter === 'done') return t.status === 'done';
    return true;
  });
  const categories = [...new Set(data.tasks.map((t) => t.category))].sort();

  return (
    <>
      <PageHeader title="Tasks" subtitle={`${data.tasks.filter((t) => t.status !== 'done').length} open`}>
        <Button variant="secondary" onClick={() => setView(view === 'list' ? 'board' : 'list')}>
          {view === 'list' ? <><Columns3 className="size-4" /> Board</> : <><List className="size-4" /> List</>}
        </Button>
      </PageHeader>
      <Fab label="New task" onClick={() => setEditing(blankTask({ dueDate: today, reminderMinutes: null }))} />

      <div className="mb-3 grid grid-cols-2 gap-2">
        <div className="relative col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 translate-y-1 text-slate-400" />
          <input className="input pl-9!" aria-label="Search tasks" placeholder="Search tasks" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <select className="input" aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="">All priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as 'due' | 'priority')}>
          <option value="due">Sort: due date</option>
          <option value="priority">Sort: priority</option>
        </select>
      </div>

      {view === 'list' ? (
        <>
          <div className="chips mb-3">
            {(['open', 'today', 'overdue', 'done', 'all'] as const).map((f) => (
              <Button key={f} variant={filter === f ? 'primary' : 'ghost'} aria-pressed={filter === f} className="capitalize" onClick={() => setFilter(f)}>
                {f}
              </Button>
            ))}
          </div>
          <Card>
            {visible.length ? (
              <Paged items={visible} resetKey={[filter, q, priority, category, sort].join('|')}>{(shown) => (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {shown.map((t) => <TaskItem key={t.id} task={t} onOpen={setEditing} />)}
                </ul>
              )}</Paged>
            ) : (
              <EmptyState icon={ClipboardList} message="No tasks match this view." />
            )}
          </Card>
        </>
      ) : (
        <div className="grid gap-4">
          {COLUMNS.map(([status, label]) => {
            const items = matching.filter((t) => t.status === status);
            return (
              <div key={status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  setTaskStatus(e.dataTransfer.getData('text/plain'), status);
                }}
              >
                <Card title={`${label} (${items.length})`} className="h-full">
                  <div className="min-h-24 space-y-2">
                    <Paged items={items} resetKey={[q, priority, category, sort].join('|')}>{(shown) => shown.map((t) => (
                      <ul key={t.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                        className="cursor-grab rounded-xl border border-slate-200 px-3 dark:border-slate-700">
                        <TaskItem task={t} onOpen={setEditing} />
                        <li className="flex flex-wrap gap-2 pb-3">
                          {COLUMNS.filter(([to]) => to !== status).map(([to, name]) => (
                            <Button key={to} variant="secondary" className="min-h-8! py-1! text-xs!" aria-label={`Move ${t.title} to ${name}`} onClick={() => setTaskStatus(t.id, to)}>
                              → {name}
                            </Button>
                          ))}
                        </li>
                      </ul>
                    ))}</Paged>
                  </div>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      {editing && <TaskForm task={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
