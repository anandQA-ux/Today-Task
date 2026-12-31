import { useId, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { CategoryKind } from '../types';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { addCategory, allCategories, categoryProblem, DEFAULT_CATEGORIES, removeCategory, renameCategory } from '../lib/categories';
import { Button, Card } from './ui';

function useAddCategory(kind: CategoryKind) {
  const { data, change } = useData();
  const toast = useToast();
  return async (name: string) => {
    const problem = categoryProblem(data, kind, name);
    if (problem) {
      toast(problem, 'error');
      return false;
    }
    return change({ title: 'Add this category?', message: name.trim(), success: 'Category added', update: (d) => addCategory(d, kind, name) });
  };
}

function NameInput({ label, initial = '', action, onSave, onCancel }: {
  label: string; initial?: string; action: string; onSave: (name: string) => void; onCancel?: () => void;
}) {
  const [name, setName] = useState(initial);
  const save = () => {
    onSave(name);
    if (!onCancel) setName('');
  };
  return (
    <div className="flex gap-2">
      <input className="input" aria-label={label} placeholder={label} maxLength={30} autoFocus={onCancel !== undefined} value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          // Keep Enter from submitting the surrounding form.
          if (e.key === 'Enter') { e.preventDefault(); save(); }
        }} />
      <Button variant="secondary" onClick={save}>{action}</Button>
      {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
    </div>
  );
}

const NEW = '__new__';

/** Category picker with built-in and own categories, plus "add new" in place. */
export function CategoryField({ kind, value, onChange, className = '' }: {
  kind: CategoryKind; value: string; onChange: (v: string) => void; className?: string;
}) {
  const { data } = useData();
  const add = useAddCategory(kind);
  const [adding, setAdding] = useState(false);
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400">Category</label>
      {adding ? (
        <NameInput label="New category name" action="Add" onCancel={() => setAdding(false)}
          onSave={async (name) => {
            if (!(await add(name))) return;
            onChange(name.trim());
            setAdding(false);
          }} />
      ) : (
        <select id={id} className="input" value={value} onChange={(e) => (e.target.value === NEW ? setAdding(true) : onChange(e.target.value))}>
          {[...new Set([...allCategories(data, kind), value])].map((c) => <option key={c}>{c}</option>)}
          <option value={NEW}>+ Add new category…</option>
        </select>
      )}
    </div>
  );
}

const KINDS: [CategoryKind, string][] = [['expense', 'Expenses and bills'], ['income', 'Income'], ['task', 'Tasks']];

export function CategoryManager() {
  const { data, change } = useData();
  const toast = useToast();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [editing, setEditing] = useState('');
  const add = useAddCategory(kind);
  const custom = data.settings.categories[kind];

  const rename = async (from: string, to: string) => {
    if (to.trim() === from) return setEditing('');
    // A change of letter case only is allowed.
    const problem = to.trim().toLowerCase() === from.toLowerCase() ? '' : categoryProblem(data, kind, to);
    if (problem) return toast(problem, 'error');
    const done = await change({
      title: 'Rename this category?', message: `${from} → ${to.trim()}. Existing records are updated too.`,
      success: 'Category renamed', update: (d) => renameCategory(d, kind, from, to),
    });
    if (done) setEditing('');
  };

  return (
    <Card title="Categories" className="lg:col-span-2">
      <div className="mb-3 flex flex-wrap gap-1">
        {KINDS.map(([id, label]) => (
          <Button key={id} variant={kind === id ? 'primary' : 'ghost'} aria-pressed={kind === id} onClick={() => { setKind(id); setEditing(''); }}>{label}</Button>
        ))}
      </div>
      <p className="mb-1 text-xs font-medium text-slate-500">Built in</p>
      <div className="flex flex-wrap gap-2">
        {DEFAULT_CATEGORIES[kind].map((c) => <span key={c} className="rounded-full bg-slate-100 px-3 py-1 text-sm dark:bg-slate-800">{c}</span>)}
      </div>
      <p className="mt-4 mb-1 text-xs font-medium text-slate-500">Your own</p>
      {custom.length === 0 && <p className="text-sm text-slate-500">None yet.</p>}
      <ul className="space-y-1">
        {custom.map((c) => (
          <li key={c}>
            {editing === c ? (
              <NameInput label={`New name for ${c}`} initial={c} action="Save" onSave={(to) => rename(c, to)} onCancel={() => setEditing('')} />
            ) : (
              <div className="flex items-center gap-1">
                <span className="min-w-0 flex-1 truncate text-sm">{c}</span>
                <Button variant="ghost" aria-label={`Rename ${c}`} onClick={() => setEditing(c)}><Pencil className="size-4" /></Button>
                <Button variant="ghost" aria-label={`Delete ${c}`} className="text-rose-600"
                  onClick={() => change({
                    title: `Delete category "${c}"?`, message: 'Records already using it keep the name.', label: 'Delete', danger: true,
                    success: 'Category deleted', update: (d) => removeCategory(d, kind, c),
                  })}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-start gap-2">
        <Plus className="mt-2.5 size-4 shrink-0 text-slate-400" />
        <div className="max-w-sm flex-1"><NameInput key={kind} label="Add your own category" action="Add" onSave={add} /></div>
      </div>
    </Card>
  );
}
