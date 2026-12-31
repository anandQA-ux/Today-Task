import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from './ui';

const SIZES = [10, 25, 50];

/**
 * Page position for a list of `count` rows. Goes back to page 1 when `resetKey` changes,
 * and steps back by itself when rows are removed from the last page.
 */
export function usePages(count: number, resetKey = '') {
  const [size, setSize] = useState(SIZES[0]);
  const [at, setAt] = useState({ key: resetKey, page: 0 });
  const pages = Math.max(1, Math.ceil(count / size));
  const page = Math.min(at.key === resetKey ? at.page : 0, pages - 1);
  const from = page * size;
  const to = Math.min(from + size, count);
  const go = (next: number) => setAt({ key: resetKey, page: next });

  const controls = count > SIZES[0] && (
    <nav aria-label="Pagination" className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm print:hidden">
      <span className="text-slate-500">{from + 1}–{to} of {count}</span>
      <div className="flex items-center gap-1">
        <select className="input w-auto!" aria-label="Rows per page" value={size} onChange={(e) => { setSize(Number(e.target.value)); go(0); }}>
          {SIZES.map((n) => <option key={n} value={n}>{n} per page</option>)}
        </select>
        <Button variant="ghost" aria-label="Previous page" disabled={page === 0} onClick={() => go(page - 1)}><ChevronLeft className="size-4" /></Button>
        <span className="tabular-nums" aria-live="polite">{page + 1} / {pages}</span>
        <Button variant="ghost" aria-label="Next page" disabled={page === pages - 1} onClick={() => go(page + 1)}><ChevronRight className="size-4" /></Button>
      </div>
    </nav>
  );
  return { from, to, controls };
}

/** Renders one page of `items`, with controls underneath when there is more than one page. */
export function Paged<T>({ items, resetKey, children }: { items: T[]; resetKey?: string; children: (shown: T[]) => ReactNode }) {
  const { from, to, controls } = usePages(items.length, resetKey);
  return (
    <>
      {children(items.slice(from, to))}
      {controls}
    </>
  );
}
