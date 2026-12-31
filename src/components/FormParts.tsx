import type { FormEvent, ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { accountBalance, isCredit } from '../lib/accounts';
import { formatMoney } from '../lib/finance';
import { Button, Modal } from './ui';

export function AmountInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <input type="number" inputMode="decimal" className="input" required min="0.01" step="0.01" value={value || ''}
      onChange={(e) => onChange(Number(e.target.value))} />
  );
}

export function Select({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {[...new Set([...options, value])].map((o) => <option key={o}>{o}</option>)}
    </select>
  );
}

/** Lists accounts with what is available in each. */
export function AccountSelect({ value, onChange, assetsOnly = false, exclude, optional = false }: {
  value: string | null;
  onChange: (id: string | null) => void;
  assetsOnly?: boolean;
  exclude?: string | null;
  optional?: boolean;
}) {
  const { data } = useData();
  const money = (v: number) => formatMoney(v, data.settings.currency);
  return (
    <select className="input" required={!optional} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">{optional ? 'Not linked to an account' : 'Choose an account'}</option>
      {data.accounts
        .filter((a) => a.type !== 'person' && a.id !== exclude && !(assetsOnly && isCredit(a.type)))
        .map((a) => {
          const balance = accountBalance(a, data.transactions);
          return (
            <option key={a.id} value={a.id}>
              {a.name} ({isCredit(a.type) ? `${money(a.limit - balance)} limit left` : money(balance)})
            </option>
          );
        })}
    </select>
  );
}

/** Warns, without blocking, when an amount is more than the account can cover. */
export function FundsWarning({ accountId, amount, previous = 0 }: { accountId: string | null; amount: number; previous?: number }) {
  const { data } = useData();
  const account = data.accounts.find((a) => a.id === accountId);
  if (!account || !amount) return null;
  const balance = accountBalance(account, data.transactions);
  const available = (isCredit(account.type) ? account.limit - balance : balance) + previous;
  if (amount <= available) return null;
  const by = formatMoney(Math.round((amount - available) * 100) / 100, data.settings.currency);
  return (
    <p role="alert" className="text-sm font-medium text-amber-700 sm:col-span-2 dark:text-amber-400">
      {isCredit(account.type) ? `This goes ${by} over the limit on ${account.name}.` : `${account.name} does not have enough: short by ${by}.`}
    </p>
  );
}

export function Footer({ onClose, onDelete, label }: { onClose: () => void; onDelete?: () => Promise<boolean>; label: string }) {
  return (
    <div className="mt-2 flex justify-between gap-2 sm:col-span-2">
      {onDelete ? (
        <Button variant="ghost" className="text-rose-600" onClick={async () => { if (await onDelete()) onClose(); }}>
          <Trash2 className="size-4" /> Delete
        </Button>
      ) : <span />}
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit">{label}</Button>
      </div>
    </div>
  );
}

export function Form({ title, onClose, onSubmit, children }: { title: string; onClose: () => void; onSubmit: () => Promise<boolean> | false; children: ReactNode }) {
  return (
    <Modal title={title} onClose={onClose}>
      <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e: FormEvent) => { e.preventDefault(); if (await onSubmit()) onClose(); }}>
        {children}
      </form>
    </Modal>
  );
}
