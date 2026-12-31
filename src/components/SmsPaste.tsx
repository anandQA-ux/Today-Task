import { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import type { Transaction } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { isCredit } from '../lib/accounts';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney } from '../lib/finance';
import { parseSms } from '../lib/sms';
import { uid } from '../lib/tasks';
import { TransactionForm } from './FinanceForms';
import { Button, Modal } from './ui';

/** Button for pasting a bank SMS. */
export function SmsPaste() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}><MessageSquareText className="size-4" /> Paste SMS</Button>
      {open && <SmsEntry onDone={() => setOpen(false)} />}
    </>
  );
}

/** Turns a bank SMS into a pre-filled entry. Nothing is saved without review. */
function SmsEntry({ onDone }: { onDone: () => void }) {
  const { data } = useData();
  const now = useNow();
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<Transaction>();
  const result = text.trim() ? parseSms(text, dayKey(now, data.settings.timezone)) : null;

  let entry: Transaction | undefined;
  const notes: string[] = [];
  if (result?.ok) {
    const account = result.digits ? data.accounts.find((a) => a.type !== 'person' && a.last4 && a.last4.endsWith(result.digits)) : undefined;
    const base: Transaction = {
      id: uid(), type: result.direction === 'debit' ? 'expense' : 'income', amount: result.amount, date: result.date,
      category: result.category, method: result.method, note: result.party, accountId: account?.id ?? null,
      toAccountId: null, billId: null, updatedAt: '',
    };
    if (result.cashWithdrawal) {
      entry = { ...base, type: 'transfer', category: 'Transfer', note: 'ATM withdrawal', toAccountId: data.accounts.find((a) => a.type === 'cash')?.id ?? null };
      notes.push('Cash withdrawal: moves money from bank to cash in hand, not an expense.');
    } else if (account && isCredit(account.type) && result.direction === 'credit' && /payment/i.test(text)) {
      entry = { ...base, type: 'transfer', category: 'Repayment', note: 'Card repayment', accountId: null, toAccountId: account.id };
      notes.push(`Repayment to ${account.name}: choose the account you paid from.`);
    } else {
      entry = base;
    }
    if (!account) notes.push(result.digits ? `No account ends in ${result.digits}. Choose it on the next screen, or add those digits to the account.` : 'Choose the account on the next screen.');
    const same = data.transactions.some((t) => t.amount === result.amount && t.date === result.date && (!account || t.accountId === account.id || t.toAccountId === account.id));
    if (same) notes.push('An entry with this amount and date already exists. Check that this is not a duplicate.');
  }

  if (draft) return <TransactionForm transaction={draft} onClose={onDone} />;
  return (
        <Modal title="Add from a bank SMS" onClose={onDone}>
          <textarea className="input" rows={5} autoFocus aria-label="Bank SMS" placeholder="Paste one bank or card message here" value={text} onChange={(e) => setText(e.target.value)} />
          <p className="mt-2 text-xs text-slate-500">The message is read on this device and is not saved. Never paste an OTP or password.</p>
          {result && !result.ok && <p role="alert" className="mt-3 text-sm font-medium text-rose-600">{result.reason}</p>}
          {result?.ok && entry && (
            <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
              <p className="text-lg font-bold">
                {entry.type === 'income' ? 'Income' : entry.type === 'expense' ? 'Expense' : entry.category} · {formatMoney(entry.amount, data.settings.currency)}
              </p>
              <p className="text-slate-500">
                {formatKey(entry.date, 'd MMM yyyy')}
                {entry.note && ` · ${entry.note}`}
                {entry.type !== 'transfer' && ` · ${entry.category}`}
              </p>
              {notes.map((n) => <p key={n} className="mt-1 text-amber-700 dark:text-amber-400">{n}</p>)}
            </div>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={onDone}>Cancel</Button>
            <Button disabled={!entry} onClick={() => setDraft(entry)}>Review and save</Button>
          </div>
        </Modal>
  );
}
