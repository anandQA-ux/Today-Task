import { useState } from 'react';
import type { Account, Bill, BillRepeat, Transaction, TxType } from '../types';
import { useData } from '../context/DataContext';
import { dayKey } from '../lib/date';
import { BANK_METHODS, CATEGORIES, isDonation } from '../lib/finance';
import { TransferForm } from './AccountForms';
import { PersonEntryForm } from './PeopleForms';
import { AccountSelect, AmountInput, Footer, Form, FundsWarning, Select } from './FormParts';
import { uid } from '../lib/tasks';
import { CategoryField } from './Categories';
import { Field } from './ui';

export const newTransaction = (type: TxType, date: string): Transaction => ({
  id: uid(), type, amount: 0, date, category: CATEGORIES[type][0], method: BANK_METHODS[0], note: '', accountId: null, toAccountId: null, billId: null, updatedAt: '',
});

export const newBill = (dueDate: string): Bill => ({
  id: uid(), name: '', amount: 0, dueDate, category: 'Utilities', repeat: 'monthly', anchorDay: null,
  reminderDays: 1, paidDate: null, spawnedNext: false, notes: '', updatedAt: '',
});

/** Bank payments record how they were made; other accounts imply it. */
export function methodFor(accounts: Account[], accountId: string | null, chosen: string) {
  const type = accounts.find((a) => a.id === accountId)?.type;
  if (type === 'bank') return BANK_METHODS.includes(chosen) ? chosen : BANK_METHODS[0];
  return type === 'cash' ? 'Cash' : type === 'card' ? 'Card' : type === 'paylater' ? 'Pay later' : chosen;
}

export function TransactionForm(props: { transaction: Transaction; onClose: () => void }) {
  const { data } = useData();
  const { transaction: t } = props;
  if (t.type !== 'transfer') return <EntryForm {...props} />;
  const person = data.accounts.find((a) => a.type === 'person' && (a.id === t.accountId || a.id === t.toAccountId));
  if (!person) return <TransferForm {...props} />;
  return <PersonEntryForm person={person} gave={t.toAccountId === person.id} transaction={t} onClose={props.onClose} />;
}

function EntryForm({ transaction, onClose }: { transaction: Transaction; onClose: () => void }) {
  const { data, saveTransaction, deleteTransaction } = useData();
  const existing = data.transactions.find((t) => t.id === transaction.id);
  const [draft, setDraft] = useState(transaction);
  const set = (patch: Partial<Transaction>) => setDraft((d) => ({ ...d, ...patch }));
  const donation = draft.donation ?? { recipient: '', receiptNo: '', taxReceipt: false };
  const setDonation = (patch: Partial<typeof donation>) => set({ donation: { ...donation, ...patch } });
  return (
    <Form title={`${existing ? 'Edit' : 'Add'} ${isDonation(draft) ? 'donation' : draft.type}`} onClose={onClose}
      onSubmit={() => saveTransaction({
        ...draft,
        method: methodFor(data.accounts, draft.accountId, draft.method),
        donation: isDonation(draft) ? { ...donation, recipient: donation.recipient.trim() } : undefined,
      })}>
      <Field label="Type">
        <select className="input" value={draft.type} disabled={draft.billId !== null}
          onChange={(e) => { const type = e.target.value as TxType; set({ type, category: CATEGORIES[type][0] }); }}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </Field>
      <Field label={`Amount (${data.settings.currency})`}><AmountInput value={draft.amount} onChange={(amount) => set({ amount })} /></Field>
      <Field label="Date"><input type="date" className="input" required value={draft.date} onChange={(e) => set({ date: e.target.value })} /></Field>
      <CategoryField kind={draft.type === 'income' ? 'income' : 'expense'} value={draft.category} onChange={(category) => set({ category })} />
      <Field label={draft.type === 'income' ? 'Received in' : 'Paid from'}>
        <AccountSelect value={draft.accountId} optional={existing !== undefined && existing.accountId === null} onChange={(accountId) => set({ accountId })} />
      </Field>
      {data.accounts.find((a) => a.id === draft.accountId)?.type === 'bank' && (
        <Field label="Payment method"><Select value={methodFor(data.accounts, draft.accountId, draft.method)} options={BANK_METHODS} onChange={(method) => set({ method })} /></Field>
      )}
      {isDonation(draft) && (
        <>
          <Field label="Given to" className="sm:col-span-2">
            <input className="input" required placeholder="Temple, trust, charity or person" value={donation.recipient} onChange={(e) => setDonation({ recipient: e.target.value })} />
          </Field>
          <Field label="Receipt number (optional)"><input className="input" value={donation.receiptNo} onChange={(e) => setDonation({ receiptNo: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-sm sm:self-end sm:pb-2">
            <input type="checkbox" className="size-4 accent-indigo-600" checked={donation.taxReceipt} onChange={(e) => setDonation({ taxReceipt: e.target.checked })} />
            I have an 80G receipt
          </label>
        </>
      )}
      <Field label="Note"><input className="input" value={draft.note} onChange={(e) => set({ note: e.target.value })} /></Field>
      {draft.type === 'expense' && (
        <FundsWarning accountId={draft.accountId} amount={draft.amount} previous={existing && existing.accountId === draft.accountId ? existing.amount : 0} />
      )}
      <Footer onClose={onClose} label="Save" onDelete={existing && (() => deleteTransaction(existing))} />
    </Form>
  );
}

export function BillForm({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { data, saveBill, deleteBill } = useData();
  const existing = data.bills.find((b) => b.id === bill.id);
  const [draft, setDraft] = useState(bill);
  const set = (patch: Partial<Bill>) => setDraft((d) => ({ ...d, ...patch }));
  return (
    <Form title={existing ? 'Edit bill' : 'New bill'} onClose={onClose}
      onSubmit={() => draft.name.trim() !== '' && saveBill({ ...draft, name: draft.name.trim(), anchorDay: draft.dueDate === bill.dueDate ? draft.anchorDay : null })}>
      <Field label="Bill name" className="sm:col-span-2"><input className="input" required autoFocus value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label={`Amount (${data.settings.currency})`}><AmountInput value={draft.amount} onChange={(amount) => set({ amount })} /></Field>
      <Field label="Due date"><input type="date" className="input" required value={draft.dueDate} onChange={(e) => set({ dueDate: e.target.value })} /></Field>
      <CategoryField kind="expense" value={draft.category} onChange={(category) => set({ category })} />
      <Field label="Repeats">
        <select className="input" value={draft.repeat} onChange={(e) => set({ repeat: e.target.value as BillRepeat })}>
          <option value="none">Does not repeat</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Every 3 months</option>
          <option value="yearly">Yearly</option>
        </select>
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" className="size-4 accent-indigo-600" checked={draft.autopay === true} onChange={(e) => set({ autopay: e.target.checked })} />
        Auto-pay is set up with my bank or card
      </label>
      <Field label="Usually paid from" className="sm:col-span-2">
        <AccountSelect value={draft.accountId ?? null} optional onChange={(id) => set({ accountId: id ?? undefined })} />
      </Field>
      <Field label="Reminder (9:00 AM)" className="sm:col-span-2">
        <select className="input" value={draft.reminderDays ?? ''} onChange={(e) => set({ reminderDays: e.target.value === '' ? null : Number(e.target.value) })}>
          <option value="">No reminder</option>
          <option value="0">On the due date</option>
          <option value="1">1 day before</option>
          <option value="3">3 days before</option>
          <option value="7">1 week before</option>
        </select>
      </Field>
      <Field label="Notes" className="sm:col-span-2"><input className="input" value={draft.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      <Footer onClose={onClose} label="Save" onDelete={existing && (() => deleteBill(existing))} />
    </Form>
  );
}

export function PayForm({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { data, payBill } = useData();
  const [amount, setAmount] = useState(bill.amount);
  const [date, setDate] = useState(() => dayKey(new Date(), data.settings.timezone));
  const [method, setMethod] = useState(BANK_METHODS[0]);
  const [accountId, setAccountId] = useState<string | null>(() => data.accounts.find((a) => a.id === bill.accountId)?.id ?? null);
  return (
    <Form title={`Pay ${bill.name}`} onClose={onClose}
      onSubmit={() => accountId !== null && payBill(bill, { amount, date, accountId, method: methodFor(data.accounts, accountId, method) })}>
      <p className="text-sm text-slate-500 sm:col-span-2">This records the payment here and adds it to your expenses. It does not send any money.</p>
      <Field label={`Amount (${data.settings.currency})`}><AmountInput value={amount} onChange={setAmount} /></Field>
      <Field label="Paid on"><input type="date" className="input" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Pay from" className="sm:col-span-2"><AccountSelect value={accountId} onChange={setAccountId} /></Field>
      {data.accounts.find((a) => a.id === accountId)?.type === 'bank' && (
        <Field label="Payment method" className="sm:col-span-2"><Select value={method} options={BANK_METHODS} onChange={setMethod} /></Field>
      )}
      <FundsWarning accountId={accountId} amount={amount} />
      <Footer onClose={onClose} label="Mark as paid" />
    </Form>
  );
}
