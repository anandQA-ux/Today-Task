import { useState } from 'react';
import type { Account, Transaction } from '../types';
import { useData } from '../context/DataContext';
import { accountBalance, personCategory } from '../lib/accounts';
import { formatMoney } from '../lib/finance';
import { uid } from '../lib/tasks';
import { AccountSelect, AmountInput, Footer, Form, FundsWarning } from './FormParts';
import { Field } from './ui';

export function PersonForm({ person, onClose }: { person: Account; onClose: () => void }) {
  const { data, saveAccount, deleteAccount } = useData();
  const existing = data.accounts.find((a) => a.id === person.id);
  const used = data.transactions.some((t) => t.accountId === person.id || t.toAccountId === person.id);
  const [name, setName] = useState(person.name);
  const [dueDate, setDueDate] = useState(person.dueDate);
  const [earlier, setEarlier] = useState(Math.abs(person.openingBalance));
  const [theyOwe, setTheyOwe] = useState(person.openingBalance >= 0);

  return (
    <Form title={existing ? 'Edit person' : 'Add person'} onClose={onClose}
      onSubmit={() => name.trim() !== '' && saveAccount({ ...person, name: name.trim(), dueDate, openingBalance: theyOwe ? earlier : -earlier })}>
      <Field label="Name" className="sm:col-span-2"><input className="input" required autoFocus value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Settle by (optional)" className="sm:col-span-2"><input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
      <Field label="Already pending from before (optional)">
        <input type="number" min="0" step="0.01" className="input" placeholder="0" value={earlier || ''} onChange={(e) => setEarlier(Math.abs(Number(e.target.value)))} />
      </Field>
      <Field label="Who owes it">
        <select className="input" value={theyOwe ? 'they' : 'me'} onChange={(e) => setTheyOwe(e.target.value === 'they')}>
          <option value="they">They owe me</option>
          <option value="me">I owe them</option>
        </select>
      </Field>
      <p className="text-xs text-slate-500 sm:col-span-2">An amount from before does not change your bank or cash balance.</p>
      <Footer onClose={onClose} label="Save" onDelete={existing && !used ? () => deleteAccount(existing) : undefined} />
    </Form>
  );
}

/** Money given to (`gave`) or received from a person. Repayments are the same entry in the other direction. */
export function PersonEntryForm({ person, gave, transaction, date, amount: suggested = 0, onClose }: {
  person: Account;
  gave: boolean;
  transaction?: Transaction;
  date?: string;
  amount?: number;
  onClose: () => void;
}) {
  const { data, saveTransaction, deleteTransaction } = useData();
  const [amount, setAmount] = useState(transaction?.amount ?? suggested);
  const [day, setDay] = useState(transaction?.date ?? date ?? '');
  const [accountId, setAccountId] = useState(transaction ? (gave ? transaction.accountId : transaction.toAccountId) : null);
  const [note, setNote] = useState(transaction?.note ?? '');
  // What was pending before this entry, so an edit is not counted against itself.
  const before = accountBalance(person, data.transactions.filter((t) => t.id !== transaction?.id));
  const category = personCategory(gave, before);

  return (
    <Form title={gave ? `You gave ${person.name}` : `You got from ${person.name}`} onClose={onClose}
      onSubmit={() => {
        return accountId !== null && saveTransaction({
          id: transaction?.id ?? uid(), type: 'transfer', amount, date: day, category, method: '', note: note.trim() || `${category} · ${person.name}`,
          accountId: gave ? accountId : person.id, toAccountId: gave ? person.id : accountId, billId: null, updatedAt: '',
        });
      }}>
      <p className="text-sm text-slate-500 sm:col-span-2">
        {before === 0 ? 'Nothing pending.' : before > 0 ? `${person.name} owes you ${formatMoney(before, data.settings.currency)}.` : `You owe ${person.name} ${formatMoney(-before, data.settings.currency)}.`}
        {' '}This will be saved as: <b>{category}</b>.
      </p>
      <Field label={`Amount (${data.settings.currency})`}><AmountInput value={amount} onChange={setAmount} /></Field>
      <Field label="Date"><input type="date" className="input" required value={day} onChange={(e) => setDay(e.target.value)} /></Field>
      <Field label={gave ? 'Paid from' : 'Received in'} className="sm:col-span-2">
        <AccountSelect value={accountId} assetsOnly={!gave} onChange={setAccountId} />
      </Field>
      <Field label="Note" className="sm:col-span-2"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      {gave && <FundsWarning accountId={accountId} amount={amount} previous={transaction?.accountId === accountId ? transaction.amount : 0} />}
      <p className="text-xs text-slate-500 sm:col-span-2">A record only; no money is sent. It is not counted as income or expense.</p>
      <Footer onClose={onClose} label="Save" onDelete={transaction && (() => deleteTransaction(transaction))} />
    </Form>
  );
}
