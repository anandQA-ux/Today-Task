import { Paged } from './Pager';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import type { Bill, Transaction } from '../types';
import { useData } from '../context/DataContext';
import { formatKey } from '../lib/date';
import { formatMoney } from '../lib/finance';
import { Button } from './ui';

export function TransactionList({ items, onOpen, resetKey }: { items: Transaction[]; onOpen: (t: Transaction) => void; resetKey?: string }) {
  const { data } = useData();
  return (
    <Paged items={items} resetKey={resetKey}>{(shown) => (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {shown.map((t) => {
        const income = t.type === 'income';
        const transfer = t.type === 'transfer';
        const Icon = transfer ? ArrowLeftRight : income ? ArrowDownLeft : ArrowUpRight;
        const name = (id: string | null) => data.accounts.find((a) => a.id === id)?.name;
        const where = transfer ? `${name(t.accountId)} → ${name(t.toAccountId)}` : (name(t.accountId) ?? 'No account');
        return (
          <li key={t.id}>
            <button onClick={() => onOpen(t)} className="flex w-full items-center gap-3 py-3 text-left">
              <span className={`rounded-full p-2 ${transfer ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' : income ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'}`}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{t.note || t.category}</span>
                <span className="block text-xs text-slate-500">{formatKey(t.date, 'd MMM yyyy')} · {t.category} · {where}</span>
              </span>
              <span className={`text-sm font-semibold tabular-nums ${income ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                {transfer ? '' : income ? '+' : '−'}{formatMoney(t.amount, data.settings.currency)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
    )}</Paged>
  );
}

export function BillList({ items, today, onOpen, onPay }: { items: Bill[]; today: string; onOpen: (b: Bill) => void; onPay: (b: Bill) => void }) {
  const { data } = useData();
  return (
    <Paged items={items}>{(shown) => (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {shown.map((b) => {
        const overdue = !b.paidDate && !b.stopped && b.dueDate < today;
        return (
          <li key={b.id} className="flex items-center gap-3 py-3">
            <button onClick={() => onOpen(b)} className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm font-medium">{b.name}</span>
              <span className={`block text-xs ${overdue ? 'font-semibold text-rose-600 dark:text-rose-400' : 'text-slate-500'}`}>
                {b.paidDate ? `Paid ${formatKey(b.paidDate, 'd MMM yyyy')}` : `${overdue ? 'Overdue · ' : b.dueDate === today ? 'Due today · ' : 'Due '}${formatKey(b.dueDate, 'd MMM yyyy')}`}
                {b.repeat !== 'none' && ` · ${b.repeat}`}
                {b.autopay && ' · auto-pay'}
              </span>
            </button>
            <span className="text-sm font-semibold tabular-nums">{formatMoney(b.amount, data.settings.currency)}</span>
            {!b.paidDate && <Button variant="secondary" onClick={() => onPay(b)}>Pay</Button>}
          </li>
        );
      })}
    </ul>
    )}</Paged>
  );
}
