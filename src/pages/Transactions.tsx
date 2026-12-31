import { useState } from 'react';
import { Minus, Plus, Search, Wallet } from 'lucide-react';
import type { Transaction } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { dayKey } from '../lib/date';
import { formatMoney, summarize } from '../lib/finance';
import { newTransaction, TransactionForm } from '../components/FinanceForms';
import { TransactionList } from '../components/FinanceLists';
import { SmsPaste } from '../components/SmsPaste';
import { Button, Card, EmptyState, PageHeader } from '../components/ui';

export function Transactions() {
  const { data } = useData();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [account, setAccount] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Transaction>();

  const q = query.trim().toLowerCase();
  const list = data.transactions
    .filter((t) => (!month || t.date.startsWith(month)) && (!type || t.type === type) && (!category || t.category === category))
    .filter((t) => !account || t.accountId === account || t.toAccountId === account)
    .filter((t) => !q || `${t.note} ${t.category} ${t.method}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));
  const sum = summarize(list);
  const categories = [...new Set(data.transactions.map((t) => t.category))].sort();

  return (
    <>
      <PageHeader title="Income and expenses" subtitle={`In ${money(sum.income)} · Out ${money(sum.expense)} · Net ${money(sum.net)}`}>
        <Button onClick={() => setEditing(newTransaction('income', today))}><Plus className="size-4" /> Income</Button>
        <Button variant="secondary" onClick={() => setEditing(newTransaction('expense', today))}><Minus className="size-4" /> Expense</Button>
        <SmsPaste />
      </PageHeader>
      <div className="mb-4 grid grid-cols-2 gap-2">
        <input type="month" className="input" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)} />
        <Button variant={month ? 'ghost' : 'primary'} onClick={() => setMonth(month ? '' : today.slice(0, 7))}>All months</Button>
        <select className="input" aria-label="Type" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Income and expenses</option>
          <option value="income">Income</option>
          <option value="expense">Expenses</option>
          <option value="transfer">Transfers and repayments</option>
        </select>
        <select className="input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className="input" aria-label="Account" value={account} onChange={(e) => setAccount(e.target.value)}>
          <option value="">All accounts</option>
          {data.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <div className="relative col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 translate-y-1 text-slate-400" />
          <input className="input pl-9!" aria-label="Search entries" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      <Card>
        {list.length ? <TransactionList items={list} onOpen={setEditing} resetKey={[month, type, category, account, q].join('|')} /> : <EmptyState icon={Wallet} message="No entries match." />}
      </Card>
      {editing && <TransactionForm transaction={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
