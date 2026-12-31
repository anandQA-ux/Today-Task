import { addMonths, format, getDaysInMonth, parseISO, setDate } from 'date-fns';
import type { Account, AccountType, AppData, Transaction } from '../types';

export const ACCOUNT_LABELS: Record<AccountType, string> = {
  bank: 'Bank account',
  cash: 'Cash in hand',
  card: 'Credit card',
  paylater: 'Pay later',
  person: 'Person',
};

export const isCredit = (type: AccountType) => type === 'card' || type === 'paylater';

export const cashAccount = (): Account => ({
  id: 'cash', name: 'Cash in hand', type: 'cash', openingBalance: 0, limit: 0, dueDay: null, last4: '', dueDate: '',
  updatedAt: new Date(0).toISOString(),
});

/** Money held for bank and cash; amount owed for card and pay later. */
export function accountBalance(account: Account, txs: Transaction[]): number {
  // Work in whole paise. `flow` is money into the account minus money out of it.
  let flow = 0;
  for (const t of txs) {
    const paise = Math.round(t.amount * 100);
    if (t.accountId === account.id) flow += t.type === 'income' ? paise : -paise;
    if (t.type === 'transfer' && t.toAccountId === account.id) flow += paise;
  }
  const opening = Math.round(account.openingBalance * 100);
  return (isCredit(account.type) ? opening - flow : opening + flow) / 100;
}

/** What the entry means, given what was pending with that person before it. */
export function personCategory(gave: boolean, balanceBefore: number): string {
  if (gave) return balanceBefore < 0 ? 'Repayment paid' : 'Lent';
  return balanceBefore > 0 ? 'Repayment received' : 'Borrowed';
}

/** Money still to collect from people, and still to pay back to them. */
export function pendingTotals({ accounts, transactions }: Pick<AppData, 'accounts' | 'transactions'>) {
  let receive = 0;
  let pay = 0;
  for (const a of accounts) {
    if (a.type !== 'person') continue;
    const paise = Math.round(accountBalance(a, transactions) * 100);
    if (paise > 0) receive += paise;
    else pay -= paise;
  }
  return { receive: receive / 100, pay: pay / 100 };
}

/** The next repayment date on or after `today`. Short months use their last day. */
export function nextDueDate(dueDay: number, today: string): string {
  const inMonth = (month: Date) => format(setDate(month, Math.min(dueDay, getDaysInMonth(month))), 'yyyy-MM-dd');
  const now = parseISO(today);
  const thisMonth = inMonth(now);
  return thisMonth >= today ? thisMonth : inMonth(addMonths(setDate(now, 1), 1));
}
