import { usePages } from '../components/Pager';
import { useState, type ReactNode } from 'react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { CalendarDays, Download, PiggyBank, Printer, TrendingDown, TrendingUp } from 'lucide-react';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { downloadFile } from '../lib/backup';
import { accountBalance, isCredit } from '../lib/accounts';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney, groupTotals, inRange, isOpen, monthlyTotals, monthRange, previousRange, summarize, toCsv, total, type Range } from '../lib/finance';
import { ChartCard } from '../components/Charts';
import { StatTile } from '../components/StatTile';
import { Button, Card, PageHeader } from '../components/ui';

const PERIODS = [['month', 'This month'], ['last', 'Last month'], ['3', '3 months'], ['6', '6 months'], ['year', 'This year'], ['custom', 'Custom']] as const;
type Period = (typeof PERIODS)[number][0];

function periodRange(period: Period, today: string, custom: Range): Range {
  if (period === 'custom') return custom;
  if (period === 'month') return monthRange(today);
  if (period === 'last') return monthRange(today, -1);
  if (period === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` };
  return { from: monthRange(today, 1 - Number(period)).from, to: monthRange(today).to };
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  const { from, to, controls } = usePages(rows.length);
  if (!rows.length) return <p className="text-sm text-slate-500">No data for this period.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-slate-500">
            {head.map((h, i) => <th key={h} className={`py-1 pr-2 font-medium ${i ? 'text-right' : ''}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className={`border-t border-slate-100 dark:border-slate-800 ${r < from || r >= to ? 'hidden print:table-row' : ''}`}>
              {row.map((cell, i) => <td key={i} className={`py-1.5 pr-2 ${i ? 'text-right tabular-nums' : ''}`}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {controls}
    </div>
  );
}

export function Reports() {
  const { data } = useData();
  const confirm = useConfirm();
  const toast = useToast();
  const now = useNow(60_000);
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [period, setPeriod] = useState<Period>('6');
  const [custom, setCustom] = useState<Range>(() => monthRange(today));
  const range = periodRange(period, today, custom);
  const valid = range.from !== '' && range.to !== '' && range.from <= range.to;
  const safe = valid ? range : monthRange(today);

  const txs = inRange(data.transactions, safe);
  const expenses = txs.filter((t) => t.type === 'expense');
  const sum = summarize(txs);
  const prevRange = previousRange(safe);
  const prevTxs = inRange(data.transactions, prevRange);
  const prev = summarize(prevTxs);

  const change = (nowValue: number, before: number) => {
    if (!before) return nowValue ? 'new' : '—';
    const pct = Math.round(((nowValue - before) / Math.abs(before)) * 100);
    return `${pct > 0 ? '▲' : pct < 0 ? '▼' : ''} ${Math.abs(pct)}%`;
  };

  // Daily average counts only days that have happened.
  const end = safe.to > today ? today : safe.to;
  const days = Math.max(1, differenceInCalendarDays(parseISO(end), parseISO(safe.from)) + 1);
  const monthly = txs.length ? monthlyTotals(data.transactions, safe) : [];
  const spending = groupTotals(expenses, 'category');
  const before = new Map(groupTotals(prevTxs.filter((t) => t.type === 'expense'), 'category').map((g) => [g.label, g.amount]));
  const allCategories = [...new Set([...spending.map((s) => s.label), ...before.keys()])];
  const byAccount = data.accounts
    .map((a) => ({ label: a.name, amount: total(expenses.filter((t) => t.accountId === a.id)) }))
    .filter((r) => r.amount > 0);
  const repaid = (id: string) => total(txs.filter((t) => t.type === 'transfer' && t.toAccountId === id));
  const creditRows = data.accounts.filter((a) => isCredit(a.type)).map((a) => {
    const owed = accountBalance(a, data.transactions);
    return [a.name, money(total(expenses.filter((t) => t.accountId === a.id))), money(repaid(a.id)), money(owed),
      a.limit ? `${Math.round((owed / a.limit) * 100)}% of ${money(a.limit)}` : '—'];
  });
  const peopleRows = data.accounts.filter((a) => a.type === 'person').map((a) => {
    const balance = accountBalance(a, data.transactions);
    const gave = total(txs.filter((t) => t.toAccountId === a.id));
    const got = total(txs.filter((t) => t.type === 'transfer' && t.accountId === a.id));
    return [a.name, money(gave), money(got), balance ? `${money(Math.abs(balance))} ${balance > 0 ? 'to receive' : 'to pay'}` : 'Settled'];
  });
  const bills = data.bills.filter((b) => b.dueDate >= safe.from && b.dueDate <= safe.to);
  const billGroups = [
    ['Paid', bills.filter((b) => b.paidDate)],
    ['Unpaid', bills.filter((b) => isOpen(b) && b.dueDate >= today)],
    ['Overdue', bills.filter((b) => isOpen(b) && b.dueDate < today)],
  ] as const;

  return (
    <>
      <PageHeader title="Financial reports" subtitle={valid ? `${formatKey(safe.from, 'd MMM yyyy')} to ${formatKey(safe.to, 'd MMM yyyy')}` : 'Choose a valid date range'}>
        <Button variant="secondary" className="print:hidden" disabled={!txs.length}
          onClick={async () => {
            if (!(await confirm({ title: 'Download this report as CSV?', message: 'The file is not encrypted.', label: 'Download' }))) return;
            try {
              downloadFile(`myday-finance-${safe.from}-to-${safe.to}.csv`, `\uFEFF${toCsv(txs, data.accounts)}`, 'text/csv;charset=utf-8');
              toast('Download started');
            } catch {
              toast('The file could not be downloaded.', 'error');
            }
          }}>
          <Download className="size-4" /> CSV
        </Button>
        <Button variant="secondary" className="print:hidden" onClick={() => print()}><Printer className="size-4" /> Print / PDF</Button>
      </PageHeader>

      <div className="chips mb-4 items-center print:hidden">
        {PERIODS.map(([id, label]) => (
          <Button key={id} variant={period === id ? 'primary' : 'ghost'} aria-pressed={period === id} onClick={() => setPeriod(id)}>{label}</Button>
        ))}
        {period === 'custom' && (
          <>
            <input type="date" className="input w-auto!" aria-label="From" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
            <input type="date" className="input w-auto!" aria-label="To" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </>
        )}
      </div>

      <div className="tiles">
        <StatTile icon={TrendingUp} label="Income" value={money(sum.income)} hint={`${change(sum.income, prev.income)} vs previous`} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={TrendingDown} label="Expenses" value={money(sum.expense)} hint={`${change(sum.expense, prev.expense)} vs previous`} tint="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" />
        <StatTile icon={PiggyBank} label="Net savings" value={money(sum.net)} hint={sum.income ? `Savings rate ${sum.savingsRate}%` : 'No income recorded'} tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <StatTile icon={CalendarDays} label="Average spend per day" value={money(Math.round(sum.expense / days))} hint={`${expenses.length} expense entries`} tint="bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Income and expenses by month" className="lg:col-span-2" format={money} rows={monthly}
          series={[{ key: 'income', name: 'Income', color: 'var(--series-1)' }, { key: 'expense', name: 'Expenses', color: 'var(--series-2)' }]} />
        <ChartCard title="Spending by category" horizontal format={money} rows={spending} series={[{ key: 'amount', name: 'Spent', color: 'var(--series-1)' }]} />
        <ChartCard title="Income by source" horizontal format={money} rows={groupTotals(txs.filter((t) => t.type === 'income'), 'category')} series={[{ key: 'amount', name: 'Received', color: 'var(--series-1)' }]} />
        <ChartCard title="Spending by payment method" horizontal format={money} rows={groupTotals(expenses, 'method')} series={[{ key: 'amount', name: 'Spent', color: 'var(--series-1)' }]} />
        <ChartCard title="Spending by account" horizontal format={money} rows={byAccount} series={[{ key: 'amount', name: 'Spent', color: 'var(--series-1)' }]} />
        <Card title="Credit cards and pay later" className="lg:col-span-2">
          <Table head={['Account', 'Spent', 'Repaid', 'Owed now', 'Limit used']} rows={creditRows} />
        </Card>
        <Card title="Lending and borrowing" className="lg:col-span-2">
          <Table head={['Person', 'You gave', 'You got', 'Pending now']} rows={peopleRows} />
        </Card>
        <Card title="Bills due in this period">
          <Table head={['Status', 'Bills', 'Amount']} rows={bills.length ? billGroups.map(([label, list]) => [label, list.length, money(total(list))]) : []} />
        </Card>
        <Card title="Monthly statement" className="lg:col-span-2">
          <Table head={['Month', 'Income', 'Expenses', 'Net']} rows={monthly.map((m) => [m.label, money(m.income), money(m.expense), money(m.net)])} />
        </Card>
        <Card title="Category comparison" className="lg:col-span-2">
          <p className="mb-2 text-xs text-slate-500">Previous period: {formatKey(prevRange.from, 'd MMM yyyy')} to {formatKey(prevRange.to, 'd MMM yyyy')}</p>
          <Table head={['Category', 'This period', 'Share', 'Previous', 'Change']}
            rows={allCategories.map((c) => {
              const current = spending.find((s) => s.label === c)?.amount ?? 0;
              return [c, money(current), `${sum.expense ? Math.round((current / sum.expense) * 100) : 0}%`, money(before.get(c) ?? 0), change(current, before.get(c) ?? 0)];
            })} />
        </Card>
        <Card title="Top 10 expenses" className="lg:col-span-2">
          <Table head={['Description', 'Date', 'Category', 'Amount']}
            rows={[...expenses].sort((a, b) => b.amount - a.amount).slice(0, 10).map((t) => [t.note || t.category, formatKey(t.date, 'd MMM yyyy'), t.category, money(t.amount)])} />
        </Card>
      </div>
    </>
  );
}
