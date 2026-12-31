import { useState } from 'react';
import { ArrowLeftRight, Banknote, CreditCard, Landmark, Timer, type LucideIcon } from 'lucide-react';
import type { Account, AccountType, Transaction } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { accountBalance, ACCOUNT_LABELS, isCredit, nextDueDate } from '../lib/accounts';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney, total } from '../lib/finance';
import { AccountForm, AccountHistory, newAccount, newTransfer, TransferForm } from '../components/AccountForms';
import { TransactionForm } from '../components/FinanceForms';
import { Fab, Button, Card, Modal, PageHeader } from '../components/ui';
import { UnlinkedBanner } from '../components/UnlinkedBanner';
import { StatTile } from '../components/StatTile';

const ICONS: Record<AccountType, LucideIcon> = { bank: Landmark, cash: Banknote, card: CreditCard, paylater: Timer, person: Banknote };

export function Accounts() {
  const { data } = useData();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [editing, setEditing] = useState<Account>();
  const [viewing, setViewing] = useState<Account>();
  const [transfer, setTransfer] = useState<Transaction>();
  const [entry, setEntry] = useState<Transaction>();

  const rows = data.accounts.filter((a) => a.type !== 'person').map((a) => ({ account: a, amount: accountBalance(a, data.transactions) }));
  const sumOf = (types: AccountType[]) => total(rows.filter((r) => types.includes(r.account.type)));
  const owed = sumOf(['card', 'paylater']);
  const limit = total(data.accounts.filter((a) => isCredit(a.type)).map((a) => ({ amount: a.limit })));

  return (
    <>
      <PageHeader title="Accounts" subtitle="Bank, cash, credit cards and pay later">
        <Button variant="secondary" onClick={() => setTransfer(newTransfer(today))}><ArrowLeftRight className="size-4" /> Transfer</Button>
      </PageHeader>
      <Fab label="Add account" onClick={() => setEditing(newAccount('bank'))} />

      <div className="tiles">
        <StatTile icon={Banknote} label="Cash in hand" value={money(sumOf(['cash']))} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
        <StatTile icon={Landmark} label="In bank" value={money(sumOf(['bank']))} tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <StatTile icon={CreditCard} label="Owed on credit" value={money(owed)} tint="bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" />
        <StatTile icon={Timer} label="Credit limit left" value={money(Math.round((limit - owed) * 100) / 100)} hint={`of ${money(limit)}`} tint="bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" />
      </div>

      <UnlinkedBanner />

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ account: a, amount }) => {
          const Icon = ICONS[a.type];
          const credit = isCredit(a.type);
          const percent = a.limit ? Math.round((amount / a.limit) * 100) : 0;
          return (
            <Card key={a.id}>
              <button className="w-full text-left" onClick={() => setViewing(a)}>
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <Icon className="size-4" /> {ACCOUNT_LABELS[a.type]}{a.last4 && ` ·· ${a.last4}`}
                </span>
                <span className="mt-1 block truncate font-semibold">{a.name}</span>
                <span className={`mt-2 block text-2xl font-bold ${amount < 0 && !credit ? 'text-rose-600' : ''}`}>{money(amount)}</span>
                <span className="block text-xs text-slate-500">{credit ? 'owed' : 'balance'}</span>
              </button>
              {credit && (
                <div className="mt-3">
                  <div role="progressbar" aria-label={`${a.name} limit used`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div className={`h-full ${percent >= 80 ? 'bg-rose-500' : percent >= 50 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
                  </div>
                  <p className="mt-1 flex justify-between text-xs text-slate-500">
                    <span>{percent}% of {money(a.limit)} used</span>
                    <span>{money(Math.round((a.limit - amount) * 100) / 100)} left</span>
                  </p>
                  {percent >= 80 && <p className="mt-1 text-xs font-semibold text-rose-600">{percent >= 100 ? 'Limit reached' : 'Close to the limit'}</p>}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-500">{a.dueDay && amount > 0 ? `Pay by ${formatKey(nextDueDate(a.dueDay, today), 'd MMM')}` : ''}</span>
                    <Button variant="secondary" disabled={amount <= 0} onClick={() => setTransfer(newTransfer(today, a.id, amount))}>Repay</Button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {viewing && !editing && !entry && (
        <Modal title={viewing.name} onClose={() => setViewing(undefined)}>
          <AccountHistory account={viewing} onOpen={setEntry} onEdit={() => { setEditing(viewing); setViewing(undefined); }} />
        </Modal>
      )}
      {editing && <AccountForm account={editing} onClose={() => setEditing(undefined)} />}
      {transfer && <TransferForm transaction={transfer} onClose={() => setTransfer(undefined)} />}
      {entry && <TransactionForm transaction={entry} onClose={() => setEntry(undefined)} />}
    </>
  );
}
