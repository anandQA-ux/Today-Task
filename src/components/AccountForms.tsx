import { Paged } from './Pager';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { Account, AccountType, Transaction } from '../types';
import { useData } from '../context/DataContext';
import { accountBalance, ACCOUNT_LABELS, isCredit } from '../lib/accounts';
import { dayKey, formatKey } from '../lib/date';
import { formatMoney } from '../lib/finance';
import { uid } from '../lib/tasks';
import { AccountSelect, AmountInput, Footer, Form } from './FormParts';
import { Button, Field } from './ui';

export const newAccount = (type: AccountType): Account => ({
  id: uid(), name: '', type, openingBalance: 0, limit: 0, dueDay: null, last4: '', dueDate: '', updatedAt: '',
});

export function AccountForm({ account, onClose }: { account: Account; onClose: () => void }) {
  const { data, saveAccount, deleteAccount } = useData();
  const existing = data.accounts.find((a) => a.id === account.id);
  const [draft, setDraft] = useState(account);
  const set = (patch: Partial<Account>) => setDraft((d) => ({ ...d, ...patch }));
  const credit = isCredit(draft.type);
  const used = data.transactions.some((t) => t.accountId === account.id || t.toAccountId === account.id);

  return (
    <Form title={existing ? 'Edit account' : 'New account'} onClose={onClose}
      onSubmit={() => draft.name.trim() !== '' && saveAccount({ ...draft, name: draft.name.trim(), limit: credit ? draft.limit : 0, dueDay: credit ? draft.dueDay : null })}>
      <Field label="Type">
        <select className="input" value={draft.type} disabled={used} onChange={(e) => set({ type: e.target.value as AccountType })}>
          {Object.entries(ACCOUNT_LABELS).filter(([value]) => value !== 'person').map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Field>
      <Field label="Name"><input className="input" required autoFocus placeholder={credit ? 'e.g. HDFC card' : 'e.g. SBI savings'} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label={credit ? 'Already owed' : 'Opening balance'}>
        <input type="number" step="0.01" className="input" value={draft.openingBalance || ''} placeholder="0" onChange={(e) => set({ openingBalance: Number(e.target.value) })} />
      </Field>
      {draft.type !== 'cash' && (
        <Field label="Last 4 digits (optional)">
          <input className="input" inputMode="numeric" maxLength={4} value={draft.last4} onChange={(e) => set({ last4: e.target.value.replace(/\D/g, '') })} />
        </Field>
      )}
      {credit && (
        <>
          <Field label="Credit limit"><AmountInput value={draft.limit} onChange={(limit) => set({ limit })} /></Field>
          <Field label="Repayment day of month (optional)">
            <input type="number" min="1" max="31" className="input" value={draft.dueDay ?? ''} onChange={(e) => set({ dueDay: e.target.value ? Number(e.target.value) : null })} />
          </Field>
        </>
      )}
      <p className="text-xs text-slate-500 sm:col-span-2">Never enter a full card number, PIN, CVV or password here.</p>
      <Footer onClose={onClose} label="Save" onDelete={existing && !used ? () => deleteAccount(existing) : undefined} />
    </Form>
  );
}

/** Moves money between own accounts: cash withdrawal, or repaying a card or pay-later balance. */
export function TransferForm({ transaction, onClose }: { transaction: Transaction; onClose: () => void }) {
  const { data, saveTransaction, deleteTransaction } = useData();
  const existing = data.transactions.find((t) => t.id === transaction.id);
  const [draft, setDraft] = useState(transaction);
  const set = (patch: Partial<Transaction>) => setDraft((d) => ({ ...d, ...patch }));
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const to = data.accounts.find((a) => a.id === draft.toAccountId);
  const repayment = to ? isCredit(to.type) : false;

  return (
    <Form title={repayment ? 'Repayment' : 'Transfer money'} onClose={onClose}
      onSubmit={() => saveTransaction({ ...draft, category: repayment ? 'Repayment' : 'Transfer' })}>
      <Field label="From"><AccountSelect value={draft.accountId} exclude={draft.toAccountId} assetsOnly onChange={(accountId) => set({ accountId })} /></Field>
      <Field label="To"><AccountSelect value={draft.toAccountId} exclude={draft.accountId} onChange={(toAccountId) => set({ toAccountId })} /></Field>
      <Field label={`Amount (${data.settings.currency})`}><AmountInput value={draft.amount} onChange={(amount) => set({ amount })} /></Field>
      <Field label="Date"><input type="date" className="input" required value={draft.date} onChange={(e) => set({ date: e.target.value })} /></Field>
      <Field label="Note" className="sm:col-span-2"><input className="input" value={draft.note} onChange={(e) => set({ note: e.target.value })} /></Field>
      {to && repayment && <p className="text-sm text-slate-500 sm:col-span-2">Currently owed on {to.name}: {money(accountBalance(to, data.transactions))}</p>}
      <p className="text-xs text-slate-500 sm:col-span-2">This is a record only; no money is sent. A transfer is not counted as income or expense.</p>
      <Footer onClose={onClose} label="Save" onDelete={existing && (() => deleteTransaction(existing))} />
    </Form>
  );
}

export const newTransfer = (date: string, toAccountId: string | null = null, amount = 0): Transaction => ({
  id: uid(), type: 'transfer', amount, date, category: 'Transfer', method: 'Bank transfer', note: '',
  accountId: null, toAccountId, billId: null, updatedAt: '',
});

/** Balance, limit use and history for one account. */
export function AccountHistory({ account, onEdit, onOpen }: { account: Account; onEdit: () => void; onOpen: (t: Transaction) => void }) {
  const { data } = useData();
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const items = data.transactions
    .filter((t) => t.accountId === account.id || t.toAccountId === account.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm">{isCredit(account.type) ? 'Owed' : 'Balance'}: <b>{money(accountBalance(account, data.transactions))}</b></p>
        <Button variant="secondary" onClick={onEdit}>Edit account</Button>
      </div>
      {items.length === 0 && <p className="text-sm text-slate-500">No entries yet.</p>}
      <Paged items={items} resetKey={account.id}>{(shown) => (
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {shown.map((t) => {
          const moneyIn = t.type === 'income' || t.toAccountId === account.id;
          return (
            <li key={t.id}>
              <button className="flex w-full justify-between gap-3 py-2 text-left text-sm" onClick={() => onOpen(t)}>
                <span className="min-w-0">
                  <span className="block truncate">{t.note || t.category}</span>
                  <span className="text-xs text-slate-500">{formatKey(t.date || dayKey(new Date(), data.settings.timezone), 'd MMM yyyy')}</span>
                </span>
                <span className="tabular-nums">{moneyIn ? (isCredit(account.type) ? 'Repaid ' : '+') : isCredit(account.type) ? 'Spent ' : '−'}{money(t.amount)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      )}</Paged>
      <p className="mt-3 flex items-center gap-1 text-xs text-slate-500"><Trash2 className="size-3" /> An account with entries cannot be deleted.</p>
    </>
  );
}
