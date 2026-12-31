import { useState } from 'react';
import { Receipt } from 'lucide-react';
import type { Bill } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { addDaysKey, dayKey } from '../lib/date';
import { formatMoney, isOpen, total } from '../lib/finance';
import { BillForm, newBill, PayForm } from '../components/FinanceForms';
import { AutoPayDue, Recurring } from '../components/Subscriptions';
import { BillList } from '../components/FinanceLists';
import { Fab, Button, Card, EmptyState, PageHeader } from '../components/ui';

export function Bills() {
  const { data } = useData();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const [editing, setEditing] = useState<Bill>();
  const [paying, setPaying] = useState<Bill>();
  const [tab, setTab] = useState<'bills' | 'recurring'>('bills');

  const unpaid = data.bills.filter(isOpen).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const soon = addDaysKey(today, 7);
  const groups: [string, Bill[]][] = [
    ['Overdue', unpaid.filter((b) => b.dueDate < today)],
    ['Due in the next 7 days', unpaid.filter((b) => b.dueDate >= today && b.dueDate <= soon)],
    ['Later', unpaid.filter((b) => b.dueDate > soon)],
    ['Paid', data.bills.filter((b) => b.paidDate).sort((a, b) => b.paidDate!.localeCompare(a.paidDate!))],
  ];

  return (
    <>
      <PageHeader title="Bills and payments" subtitle={`${money(total(unpaid))} still to pay`} />
      <Fab label="New bill" onClick={() => setEditing(newBill(today))} />
      <div className="chips mb-4">
        <Button variant={tab === 'bills' ? 'primary' : 'ghost'} aria-pressed={tab === 'bills'} onClick={() => setTab('bills')}>All bills</Button>
        <Button variant={tab === 'recurring' ? 'primary' : 'ghost'} aria-pressed={tab === 'recurring'} onClick={() => setTab('recurring')}>Subscriptions and auto-pay</Button>
      </div>
      <AutoPayDue today={today} onOther={setPaying} />

      {tab === 'recurring' ? <Recurring today={today} onOpen={setEditing} onPay={setPaying} /> : <>
      {data.bills.length === 0 && <Card><EmptyState icon={Receipt} message="No bills yet. Add rent, electricity or an EMI to track it." /></Card>}
      <div className="space-y-4">
        {groups.filter(([, items]) => items.length).map(([title, items]) => (
          <Card key={title} title={title} action={<span className="text-sm font-semibold text-slate-500">{money(total(items))}</span>}>
            <BillList items={items} today={today} onOpen={setEditing} onPay={setPaying} />
          </Card>
        ))}
      </div>
      </>}
      {editing && <BillForm bill={editing} onClose={() => setEditing(undefined)} />}
      {paying && <PayForm bill={paying} onClose={() => setPaying(undefined)} />}
    </>
  );
}
