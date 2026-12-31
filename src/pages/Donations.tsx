import { Paged } from '../components/Pager';
import { useState } from 'react';
import { CalendarDays, Download, FileCheck, Heart } from 'lucide-react';
import type { Transaction } from '../types';
import { useConfirm } from '../context/ConfirmContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useNow } from '../hooks/useNow';
import { downloadFile } from '../lib/backup';
import { dayKey, formatKey } from '../lib/date';
import { financialYear, formatMoney, isDonation, recipientOf, total } from '../lib/finance';
import { ChartCard } from '../components/Charts';
import { newTransaction, TransactionForm } from '../components/FinanceForms';
import { StatTile } from '../components/StatTile';
import { Fab, Button, Card, EmptyState, PageHeader } from '../components/ui';

const cell = (v: string | number) => {
  const s = String(v);
  // Stop spreadsheet programs treating typed text as a formula.
  return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export function Donations() {
  const { data } = useData();
  const confirm = useConfirm();
  const toast = useToast();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [year, setYear] = useState(financialYear(today).label);
  const [editing, setEditing] = useState<Transaction>();

  const all = data.transactions.filter(isDonation).sort((a, b) => b.date.localeCompare(a.date));
  const years = [...new Set([financialYear(today).label, ...all.map((t) => financialYear(t.date).label)])].sort().reverse();
  const list = year ? all.filter((t) => financialYear(t.date).label === year) : all;
  const receipted = list.filter((t) => t.donation?.taxReceipt);

  const byRecipient = new Map<string, Transaction[]>();
  for (const t of list) byRecipient.set(recipientOf(t), [...(byRecipient.get(recipientOf(t)) ?? []), t]);
  const recipients = [...byRecipient].map(([label, items]) => ({ label, amount: total(items) })).sort((a, b) => b.amount - a.amount);

  const exportCsv = async () => {
    if (!(await confirm({ title: 'Download donations as CSV?', message: 'The file is not encrypted.', label: 'Download' }))) return;
    try {
      const rows = list.map((t) => [t.date, recipientOf(t), t.amount, t.donation?.receiptNo ?? '', t.donation?.taxReceipt ? 'Yes' : 'No', t.method, t.note].map(cell).join(','));
      downloadFile(`myday-donations-${year || 'all'}.csv`, `\uFEFF${['Date,Given to,Amount,Receipt number,80G receipt,Method,Note', ...rows].join('\r\n')}`, 'text/csv;charset=utf-8');
      toast('Download started');
    } catch {
      toast('The file could not be downloaded.', 'error');
    }
  };

  return (
    <>
      <PageHeader title="Donations" subtitle={year || 'All years'}>
        <Button variant="secondary" disabled={!list.length} onClick={exportCsv}><Download className="size-4" /> CSV</Button>
      </PageHeader>
      <Fab label="Add donation" onClick={() => setEditing({ ...newTransaction('expense', today), category: 'Donation' })} />

      <select className="input mb-4 w-auto!" aria-label="Financial year" value={year} onChange={(e) => setYear(e.target.value)}>
        {years.map((y) => <option key={y}>{y}</option>)}
        <option value="">All years</option>
      </select>

      <div className="tiles">
        <StatTile icon={Heart} label="Total donated" value={money(total(list))} hint={`${list.length} donation${list.length === 1 ? '' : 's'}`} tint="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" />
        <StatTile icon={FileCheck} label="With 80G receipt" value={money(total(receipted))} hint={`${receipted.length} of ${list.length}`} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={CalendarDays} label="This month" value={money(total(all.filter((t) => t.date.startsWith(today.slice(0, 7)))))} tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Donation history">
          {list.length === 0 && <EmptyState icon={Heart} message="No donations recorded for this period." />}
          <Paged items={list} resetKey={year}>{(shown) => (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {shown.map((t) => (
              <li key={t.id}>
                <button className="flex w-full justify-between gap-3 py-3 text-left text-sm" onClick={() => setEditing(t)}>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{recipientOf(t)}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {formatKey(t.date, 'd MMM yyyy')} · {data.accounts.find((a) => a.id === t.accountId)?.name ?? 'No account'}
                      {t.donation?.receiptNo && ` · Receipt ${t.donation.receiptNo}`}
                      {t.donation?.taxReceipt && ' · 80G'}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums">{money(t.amount)}</span>
                </button>
              </li>
            ))}
          </ul>
          )}</Paged>
        </Card>
        <ChartCard title="By recipient" horizontal format={money} rows={recipients} series={[{ key: 'amount', name: 'Donated', color: 'var(--series-1)' }]} />
      </div>

      {editing && <TransactionForm transaction={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
