import { Paged } from './Pager';
import { CalendarClock, IndianRupee, Plus, Repeat } from 'lucide-react';
import type { Bill } from '../types';
import { useData } from '../context/DataContext';
import { accountBalance, isCredit } from '../lib/accounts';
import { formatKey } from '../lib/date';
import { formatMoney, isOpen, recurringCost, resumeBill } from '../lib/finance';
import { BillForm, methodFor, newBill } from './FinanceForms';
import { StatTile } from './StatTile';
import { Button, Card, EmptyState } from './ui';
import { useState } from 'react';

/** Auto-payments whose date has come, waiting for the person to confirm the debit. */
export function AutoPayDue({ today, onOther }: { today: string; onOther: (b: Bill) => void }) {
  const { data, payBill } = useData();
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const due = data.bills.filter((b) => isOpen(b) && b.autopay && b.dueDate <= today);
  if (!due.length) return null;
  return (
    <div role="region" aria-label="Auto-pay to confirm" className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
      <p className="font-semibold">Auto-pay date reached. Check your bank or card, then confirm.</p>
      <ul className="mt-2 space-y-2">
        {due.map((b) => {
          const account = data.accounts.find((a) => a.id === b.accountId);
          const recorded = data.transactions.some((t) => t.type === 'expense' && t.amount === b.amount && t.date === b.dueDate);
          return (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {b.name} · {money(b.amount)} · {formatKey(b.dueDate, 'd MMM')}
                {account && ` · ${account.name}`}
                {recorded && <span className="block text-xs font-semibold text-rose-600">An expense with this amount and date already exists. Check before confirming.</span>}
              </span>
              <span className="flex gap-2">
                <Button onClick={() => (account ? payBill(b, { amount: b.amount, date: b.dueDate, accountId: account.id, method: methodFor(data.accounts, account.id, '') }) : onOther(b))}>Debited</Button>
                <Button variant="secondary" onClick={() => onOther(b)}>Change</Button>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Repeating payments: what they cost, when they renew and from where. */
export function Recurring({ today, onOpen, onPay }: { today: string; onOpen: (b: Bill) => void; onPay: (b: Bill) => void }) {
  const { data, change } = useData();
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [adding, setAdding] = useState<Bill>();
  const repeating = data.bills.filter((b) => b.repeat !== 'none');
  const active = repeating.filter(isOpen).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const stopped = repeating.filter((b) => b.stopped && !b.paidDate);
  const cost = recurringCost(active);

  const setStopped = (bill: Bill, stop: boolean) =>
    change({
      title: stop ? `Stop tracking ${bill.name}?` : `Resume ${bill.name}?`,
      message: stop ? 'This does not cancel it with the provider or bank. Cancel there as well.' : undefined,
      success: stop ? `${bill.name} stopped` : `${bill.name} resumed`,
      update: (d) => ({
        ...d,
        bills: d.bills.map((b) => (b.id === bill.id ? { ...(stop ? { ...b, stopped: true } : resumeBill(b, today)), updatedAt: new Date().toISOString() } : b)),
      }),
    });

  return (
    <>
      <div className="tiles">
        <StatTile icon={IndianRupee} label="Per month" value={money(cost.monthly)} hint="average" tint="bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300" />
        <StatTile icon={CalendarClock} label="Per year" value={money(cost.yearly)} tint="bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" />
        <StatTile icon={Repeat} label="Active" value={active.length} hint={`${active.filter((b) => b.autopay).length} on auto-pay`} tint="bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" />
      </div>
      <Button className="my-4" onClick={() => setAdding({ ...newBill(today), category: 'Subscription', autopay: true })}><Plus className="size-4" /> Add subscription</Button>

      {active.length === 0 && <Card><EmptyState icon={Repeat} message="No subscriptions or repeating payments yet." /></Card>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Paged items={active}>{(shown) => shown.map((b) => {
          const account = data.accounts.find((a) => a.id === b.accountId);
          const balance = account ? accountBalance(account, data.transactions) : 0;
          const short = account && b.autopay && (isCredit(account.type) ? account.limit - balance : balance) < b.amount;
          return (
            <Card key={b.id} title={b.name} action={<span className="font-semibold">{money(b.amount)}</span>}>
              <p className="text-sm text-slate-500">
                {b.repeat} · next {formatKey(b.dueDate, 'd MMM yyyy')}
                <br />
                {b.autopay ? 'Auto-pay' : 'Manual payment'}{account && ` · ${account.name}`}
              </p>
              {short && <p className="mt-1 text-sm font-semibold text-rose-600">Not enough in {account.name} for the next payment.</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => onPay(b)}>Mark paid</Button>
                <Button variant="ghost" onClick={() => onOpen(b)}>Edit</Button>
                <Button variant="ghost" className="text-rose-600" onClick={() => setStopped(b, true)}>Stop</Button>
              </div>
            </Card>
          );
        })}</Paged>
      </div>

      {stopped.length > 0 && (
        <Card title="Stopped" className="mt-4">
          <Paged items={stopped}>{(shown) => (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {shown.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{b.name} · {money(b.amount)} {b.repeat}</span>
                <Button variant="secondary" onClick={() => setStopped(b, false)}>Resume</Button>
              </li>
            ))}
          </ul>
          )}</Paged>
        </Card>
      )}
      {adding && <BillForm bill={adding} onClose={() => setAdding(undefined)} />}
    </>
  );
}
