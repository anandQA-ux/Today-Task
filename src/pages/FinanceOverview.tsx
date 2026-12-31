import { useState } from 'react';
import { Minus, PiggyBank, Plus, Receipt, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import type { Bill, Transaction } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney, groupTotals, inRange, monthlyTotals, monthRange, summarize, total, isOpen } from '../lib/finance';
import { accountBalance, isCredit, pendingTotals } from '../lib/accounts';
import { ChartCard } from '../components/Charts';
import { BillForm, newTransaction, PayForm, TransactionForm } from '../components/FinanceForms';
import { BillList, TransactionList } from '../components/FinanceLists';
import { MonthlyReportBanner } from '../components/MonthlyReport';
import { UnlinkedBanner } from '../components/UnlinkedBanner';
import { StatTile } from '../components/StatTile';
import { SmsPaste } from '../components/SmsPaste';
import { Button, Card, EmptyState, PageHeader } from '../components/ui';

export function FinanceOverview() {
  const { data } = useData();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [editing, setEditing] = useState<Transaction>();
  const [bill, setBill] = useState<Bill>();
  const [paying, setPaying] = useState<Bill>();

  const month = inRange(data.transactions, monthRange(today));
  const sum = summarize(month);
  const unpaid = data.bills.filter(isOpen).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = unpaid.filter((b) => b.dueDate < today);
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const sixMonths = { from: monthRange(today, -5).from, to: monthRange(today).to };

  return (
    <>
      <PageHeader title="Finance overview" subtitle={formatKey(today, 'MMMM yyyy')}>
        <Button onClick={() => setEditing(newTransaction('income', today))}><Plus className="size-4" /> Income</Button>
        <Button variant="secondary" onClick={() => setEditing(newTransaction('expense', today))}><Minus className="size-4" /> Expense</Button>
        <SmsPaste />
      </PageHeader>

      <div className="tiles">
        <StatTile icon={TrendingUp} label="Income this month" value={money(sum.income)} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={TrendingDown} label="Expenses this month" value={money(sum.expense)} tint="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" />
        <StatTile icon={sum.net < 0 ? Wallet : PiggyBank} label="Balance this month" value={money(sum.net)} hint={sum.income ? `${sum.savingsRate}% of income saved` : undefined} tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <StatTile icon={Receipt} label="To pay" value={money(total(unpaid))} hint={overdue.length ? `${overdue.length} overdue` : `${unpaid.length} unpaid bills`} tint="bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" />
      </div>

      <UnlinkedBanner />
      <MonthlyReportBanner className="mt-4" />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Accounts" className="lg:col-span-2" action={<a className="text-sm font-medium text-indigo-600 dark:text-indigo-300" href="#/accounts">Manage</a>}>
          <ul className="grid grid-cols-2 gap-2">
            {data.accounts.filter((a) => a.type !== 'person').map((a) => {
              const amount = accountBalance(a, data.transactions);
              return (
                <li key={a.id} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
                  <p className="truncate text-xs text-slate-500">{a.name}</p>
                  <p className="font-semibold">{money(amount)}</p>
                  <p className="text-xs text-slate-500">{isCredit(a.type) ? `owed · ${money(Math.round((a.limit - amount) * 100) / 100)} limit left` : 'balance'}</p>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Lend and borrow" className="lg:col-span-2" action={<a className="text-sm font-medium text-indigo-600 dark:text-indigo-300" href="#/people">Manage</a>}>
          <div className="flex flex-wrap gap-x-10 gap-y-2 text-sm">
            <p>To receive: <b className="text-emerald-600 dark:text-emerald-400">{money(pendingTotals(data).receive)}</b></p>
            <p>To pay back: <b className="text-rose-600 dark:text-rose-400">{money(pendingTotals(data).pay)}</b></p>
          </div>
        </Card>
        <Card title="Bills to pay" action={<a className="text-sm font-medium text-indigo-600 dark:text-indigo-300" href="#/bills">All bills</a>}>
          {unpaid.length ? <BillList items={unpaid.slice(0, 5)} today={today} onOpen={setBill} onPay={setPaying} /> : <EmptyState icon={Receipt} message="Nothing waiting to be paid." />}
        </Card>
        <Card title="Recent entries" action={<a className="text-sm font-medium text-indigo-600 dark:text-indigo-300" href="#/transactions">All entries</a>}>
          {recent.length ? <TransactionList items={recent} onOpen={setEditing} /> : <EmptyState icon={Wallet} message="No income or expenses yet." />}
        </Card>
        <ChartCard title="Last 6 months" format={money} rows={data.transactions.length ? monthlyTotals(data.transactions, sixMonths) : []}
          series={[{ key: 'income', name: 'Income', color: 'var(--series-1)' }, { key: 'expense', name: 'Expenses', color: 'var(--series-2)' }]} />
        <ChartCard title="This month's spending" format={money} horizontal rows={groupTotals(month.filter((t) => t.type === 'expense'), 'category')}
          series={[{ key: 'amount', name: 'Spent', color: 'var(--series-1)' }]} />
      </div>

      {editing && <TransactionForm transaction={editing} onClose={() => setEditing(undefined)} />}
      {bill && <BillForm bill={bill} onClose={() => setBill(undefined)} />}
      {paying && <PayForm bill={paying} onClose={() => setPaying(undefined)} />}
    </>
  );
}
