import { useState } from 'react';
import { useData } from '../context/DataContext';
import { formatMoney, summarize } from '../lib/finance';
import type { AppData } from '../types';
import { AccountSelect } from './FormParts';
import { Button } from './ui';

/** Entries with no account change no balance; this links them all in one step. */
export function UnlinkedBanner() {
  const { data, change } = useData();
  const [accountId, setAccountId] = useState<string | null>(null);
  const unlinked = data.transactions.filter((t) => !t.accountId);
  if (!unlinked.length) return null;
  const sum = summarize(unlinked);
  const money = (v: number) => formatMoney(v, data.settings.currency);

  const link = () => {
    if (!accountId) return;
    const ids = new Set(unlinked.map((t) => t.id));
    const setAccount = (value: string | null) => (d: AppData): AppData => ({
      ...d,
      transactions: d.transactions.map((t) => (ids.has(t.id) ? { ...t, accountId: value, updatedAt: new Date().toISOString() } : t)),
    });
    void change({
      title: `Link ${ids.size} entries to this account?`, message: 'Its balance will change.',
      success: `${ids.size} entries linked`, update: setAccount(accountId), undo: setAccount(null),
    });
  };

  return (
    <div role="alert" className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm dark:border-amber-500/30 dark:bg-amber-500/10">
      <p className="font-semibold">
        {unlinked.length} {unlinked.length === 1 ? 'entry is' : 'entries are'} not deducted from or added to any account
      </p>
      <p className="mt-1">
        Expenses {money(sum.expense)}, income {money(sum.income)}. Choose the account they belong to. Skip this if your opening balance already includes them.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <div className="min-w-56 flex-1"><AccountSelect value={accountId} optional onChange={setAccountId} /></div>
        <Button disabled={!accountId} onClick={link}>Link to this account</Button>
      </div>
    </div>
  );
}
