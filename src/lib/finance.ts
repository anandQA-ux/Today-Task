import { addMonths, addWeeks, differenceInCalendarDays, endOfMonth, format, getDaysInMonth, parseISO, setDate, startOfMonth, subDays } from 'date-fns';
import type { AppData, Bill, Transaction, TxType } from '../types';
import { DEFAULT_CATEGORIES } from './categories';
import { uid } from './tasks';

export const CATEGORIES: Record<TxType, string[]> = {
  income: DEFAULT_CATEGORIES.income,
  expense: DEFAULT_CATEGORIES.expense,
  transfer: ['Transfer', 'Repayment'],
};
export const BANK_METHODS = ['UPI', 'Debit card', 'Bank transfer', 'Other'];

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 }).format(amount);

/** Adds in whole paise so that decimals do not drift. */
export const total = (items: { amount: number }[]) =>
  items.reduce((sum, x) => sum + Math.round(x.amount * 100), 0) / 100;

export interface Range {
  from: string;
  to: string;
}

const key = (d: Date) => format(d, 'yyyy-MM-dd');

export const monthRange = (today: string, offset = 0): Range => {
  const month = addMonths(startOfMonth(parseISO(today)), offset);
  return { from: key(month), to: key(endOfMonth(month)) };
};

export const inRange = (txs: Transaction[], { from, to }: Range) => txs.filter((t) => t.date >= from && t.date <= to);

/** Indian financial year, 1 April to 31 March, containing `day`. */
export function financialYear(day: string): Range & { label: string } {
  const start = Number(day.slice(0, 4)) - (day.slice(5, 7) < '04' ? 1 : 0);
  return { from: `${start}-04-01`, to: `${start + 1}-03-31`, label: `FY ${start}-${String(start + 1).slice(2)}` };
}

export const isDonation = (t: Transaction) => t.type === 'expense' && t.category === 'Donation';
export const recipientOf = (t: Transaction) => t.donation?.recipient || t.note || 'Not named';

export function summarize(txs: Transaction[]) {
  const income = total(txs.filter((t) => t.type === 'income'));
  const expense = total(txs.filter((t) => t.type === 'expense'));
  const net = Math.round((income - expense) * 100) / 100;
  return { income, expense, net, savingsRate: income ? Math.round((net / income) * 100) : 0 };
}

/** Totals per category or payment method, largest first. */
export function groupTotals(txs: Transaction[], field: 'category' | 'method') {
  const groups = new Map<string, Transaction[]>();
  for (const t of txs) groups.set(t[field], [...(groups.get(t[field]) ?? []), t]);
  return [...groups].map(([label, items]) => ({ label, amount: total(items), count: items.length })).sort((a, b) => b.amount - a.amount);
}

/** One row per month touched by the range, including empty months. */
export function monthlyTotals(txs: Transaction[], { from, to }: Range) {
  const rows = [];
  for (let month = startOfMonth(parseISO(from)); key(month) <= to; month = addMonths(month, 1)) {
    const prefix = format(month, 'yyyy-MM');
    const { income, expense, net } = summarize(txs.filter((t) => t.date.startsWith(prefix) && t.date >= from && t.date <= to));
    rows.push({ label: format(month, 'MMM yy'), income, expense, net });
  }
  return rows;
}

/** The period of the same length immediately before. Whole months map to whole months. */
export function previousRange({ from, to }: Range): Range {
  const start = parseISO(from);
  const end = parseISO(to);
  if (start.getDate() === 1 && to === key(endOfMonth(end))) {
    const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth() + 1;
    return { from: key(addMonths(start, -months)), to: key(subDays(start, 1)) };
  }
  const days = differenceInCalendarDays(end, start) + 1;
  return { from: key(subDays(start, days)), to: key(subDays(start, 1)) };
}

export function nextBillDate(bill: Bill): string {
  const date = parseISO(bill.dueDate);
  if (bill.repeat === 'weekly') return key(addWeeks(date, 1));
  const month = addMonths(date, bill.repeat === 'yearly' ? 12 : bill.repeat === 'quarterly' ? 3 : 1);
  return key(setDate(month, Math.min(bill.anchorDay ?? date.getDate(), getDaysInMonth(month))));
}

/** Still expected to be paid. */
export const isOpen = (b: Bill) => !b.paidDate && !b.stopped;

const PER_YEAR = { none: 0, weekly: 52, monthly: 12, quarterly: 4, yearly: 1 } as const;

/** What the repeating payments cost in a year and in an average month. */
export function recurringCost(bills: Bill[]) {
  const yearly = bills.filter(isOpen).reduce((sum, b) => sum + Math.round(b.amount * 100) * PER_YEAR[b.repeat], 0);
  return { yearly: yearly / 100, monthly: Math.round(yearly / 12) / 100 };
}

/** A resumed payment moves on to its next date from `today`. */
export function resumeBill(bill: Bill, today: string): Bill {
  let next: Bill = { ...bill, stopped: false, anchorDay: bill.anchorDay ?? Number(bill.dueDate.slice(8)) };
  while (next.repeat !== 'none' && next.dueDate < today) next = { ...next, dueDate: nextBillDate(next) };
  return next;
}

export interface Payment {
  amount: number;
  date: string;
  method: string;
  accountId: string;
}

/** Marks a bill paid, records the expense and schedules the next occurrence. */
export function applyPayment(data: AppData, billId: string, payment: Payment): AppData {
  const bill = data.bills.find((b) => b.id === billId);
  if (!bill || bill.paidDate) return data;
  const now = new Date().toISOString();
  const paid: Bill = { ...bill, paidDate: payment.date, spawnedNext: bill.spawnedNext || bill.repeat !== 'none', updatedAt: now };
  const bills = data.bills.map((b) => (b.id === billId ? paid : b));
  if (bill.repeat !== 'none' && !bill.spawnedNext) {
    bills.push({
      ...bill,
      id: uid(),
      dueDate: nextBillDate(bill),
      anchorDay: bill.anchorDay ?? parseISO(bill.dueDate).getDate(),
      paidDate: null,
      spawnedNext: false,
      updatedAt: now,
    });
  }
  const expense: Transaction = {
    id: uid(), type: 'expense', amount: payment.amount, date: payment.date, category: bill.category,
    method: payment.method, note: bill.name, billId, accountId: payment.accountId, toAccountId: null, updatedAt: now,
  };
  return { ...data, bills, transactions: [...data.transactions, expense] };
}

/** Removing a bill payment puts the bill back on the "to pay" list. */
export function removeTransaction(data: AppData, id: string): AppData {
  const tx = data.transactions.find((t) => t.id === id);
  return {
    ...data,
    transactions: data.transactions.filter((t) => t.id !== id),
    bills: data.bills.map((b) => (tx && b.id === tx.billId ? { ...b, paidDate: null, updatedAt: new Date().toISOString() } : b)),
  };
}

/** CSV for spreadsheets. Text that could be read as a formula is neutralised. */
export function toCsv(txs: Transaction[], accounts: { id: string; name: string }[] = []): string {
  const name = new Map(accounts.map((a) => [a.id, a.name]));
  const cell = (v: string | number) => {
    const s = String(v);
    const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const rows = [...txs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [t.date, t.type, t.category, t.amount, name.get(t.accountId ?? '') ?? '', name.get(t.toAccountId ?? '') ?? '', t.method, t.note].map(cell).join(','));
  return ['Date,Type,Category,Amount,Account,To account,Method,Note', ...rows].join('\r\n');
}
