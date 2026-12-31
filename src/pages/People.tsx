import { Paged } from '../components/Pager';
import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, HandCoins, Pencil, UserPlus } from 'lucide-react';
import type { Account, Transaction } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { accountBalance, pendingTotals } from '../lib/accounts';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney } from '../lib/finance';
import { newAccount } from '../components/AccountForms';
import { PersonEntryForm, PersonForm } from '../components/PeopleForms';
import { StatTile } from '../components/StatTile';
import { Fab, Button, Card, EmptyState, PageHeader } from '../components/ui';

export function People() {
  const { data } = useData();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [editing, setEditing] = useState<Account>();
  const [entry, setEntry] = useState<{ person: Account; gave: boolean; amount?: number; transaction?: Transaction }>();
  const totals = pendingTotals(data);
  const people = data.accounts
    .filter((a) => a.type === 'person')
    .map((person) => ({
      person,
      balance: accountBalance(person, data.transactions),
      history: data.transactions.filter((t) => t.accountId === person.id || t.toAccountId === person.id).sort((a, b) => b.date.localeCompare(a.date)),
    }))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));

  return (
    <>
      <PageHeader title="Lend and borrow" subtitle="Money you gave or took, and repayments" />
      <Fab label="Add person" icon={UserPlus} onClick={() => setEditing(newAccount('person'))} />

      <div className="tiles">
        <StatTile icon={ArrowDownLeft} label="To receive" value={money(totals.receive)} hint="others owe you" tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={ArrowUpRight} label="To pay back" value={money(totals.pay)} hint="you owe others" tint="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" />
      </div>

      {people.length === 0 && <Card className="mt-4"><EmptyState icon={HandCoins} message="Add a person to record money you gave or took." /></Card>}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Paged items={people}>{(shown) => shown.map(({ person, balance, history }) => {
          const overdue = balance !== 0 && person.dueDate !== '' && person.dueDate < today;
          return (
            <Card key={person.id} title={person.name} action={<Button variant="ghost" aria-label={`Edit ${person.name}`} onClick={() => setEditing(person)}><Pencil className="size-4" /></Button>}>
              <p className={`text-2xl font-bold ${balance > 0 ? 'text-emerald-600 dark:text-emerald-400' : balance < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                {money(Math.abs(balance))}
              </p>
              <p className="text-xs text-slate-500">
                {balance > 0 ? 'owes you' : balance < 0 ? 'you owe' : 'settled'}
                {balance !== 0 && person.dueDate && <span className={overdue ? 'font-semibold text-rose-600' : ''}> · {overdue ? 'overdue since' : 'settle by'} {formatKey(person.dueDate, 'd MMM yyyy')}</span>}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setEntry({ person, gave: true })}><ArrowUpRight className="size-4" /> I gave</Button>
                <Button variant="secondary" onClick={() => setEntry({ person, gave: false })}><ArrowDownLeft className="size-4" /> I got</Button>
                {balance !== 0 && <Button onClick={() => setEntry({ person, gave: balance < 0, amount: Math.abs(balance) })}>Settle up</Button>}
              </div>
              {person.openingBalance !== 0 && <p className="mt-3 text-xs text-slate-500">Includes {money(Math.abs(person.openingBalance))} pending from before.</p>}
              <Paged items={history}>{(entries) => (
              <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
                {entries.map((t) => (
                  <li key={t.id}>
                    <button className="flex w-full justify-between gap-3 py-2 text-left text-sm" onClick={() => setEntry({ person, gave: t.toAccountId === person.id, transaction: t })}>
                      <span className="min-w-0">
                        <span className="block truncate">{t.category}</span>
                        <span className="block truncate text-xs text-slate-500">{formatKey(t.date, 'd MMM yyyy')}{t.note && !t.note.startsWith(t.category) && ` · ${t.note}`}</span>
                      </span>
                      <span className="tabular-nums">{t.toAccountId === person.id ? 'Gave ' : 'Got '}{money(t.amount)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              )}</Paged>
            </Card>
          );
        })}</Paged>
      </div>

      {editing && <PersonForm person={editing} onClose={() => setEditing(undefined)} />}
      {entry && <PersonEntryForm {...entry} date={today} onClose={() => setEntry(undefined)} />}
    </>
  );
}
