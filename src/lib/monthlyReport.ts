/**
 * Last month's money summary as an email the person sends from their own mail app.
 * A page with no server cannot send mail by itself.
 */
import type { AppData } from '../types';
import { accountBalance, pendingTotals } from './accounts';
import { formatKey } from './date';
import { reportHtml, type ReportView } from './reportHtml';
import { formatMoney, groupTotals, inRange, isDonation, isOpen, monthRange, previousRange, summarize, total } from './finance';

/** Mail programs cut off very long links, so only the largest categories are listed. */
const TOP = 6;

export function monthlyReport(data: AppData, today: string) {
  const range = monthRange(today, -1);
  const month = range.from.slice(0, 7);
  const label = formatKey(range.from, 'MMMM yyyy');
  const money = (v: number) => formatMoney(v, data.settings.currency);
  const txs = inRange(data.transactions, range);
  const { income, expense, net, savingsRate } = summarize(txs);
  const before = summarize(inRange(data.transactions, previousRange(range))).expense;
  const spent = groupTotals(txs.filter((t) => t.type === 'expense'), 'category');
  const donated = total(txs.filter(isDonation));
  const bills = data.bills.filter(isOpen);
  const { receive: toCollect, pay: toPay } = pendingTotals(data);

  const spending = spent.slice(0, TOP).map((g) => ({ label: g.label, amount: g.amount }));
  if (spent.length > TOP) spending.push({ label: 'Everything else', amount: total(spent.slice(TOP)) });
  const largest = Math.max(0, ...spending.map((g) => g.amount));
  const saved = `${money(Math.abs(net))}`;

  const view: ReportView = {
    label,
    asOf: formatKey(today, 'd MMM yyyy'),
    stats: [
      { label: 'Income', value: money(income), color: '#047857' },
      { label: 'Expense', value: money(expense), color: '#be123c' },
      { label: net < 0 ? 'Overspent' : 'Saved', value: saved, color: net < 0 ? '#b45309' : '#4338ca' },
    ],
    notes: [
      income && net >= 0 ? `You saved ${savingsRate}% of your income.` : '',
      before ? `Expense the month before: ${money(before)}` : '',
      donated ? `Donations: ${money(donated)}` : '',
    ].filter(Boolean),
    spending: spending.map((g) => ({ label: g.label, value: money(g.amount), share: largest ? g.amount / largest : 0 })),
    balances: data.accounts.filter((x) => x.type !== 'person').map((a) => ({
      label: a.name,
      value: `${money(accountBalance(a, data.transactions))}${a.type === 'card' || a.type === 'paylater' ? ' owed' : ''}`,
    })),
    pending: [
      ...(bills.length ? [{ label: `Bills still to pay (${bills.length})`, value: money(total(bills)) }] : []),
      ...(toCollect ? [{ label: 'To collect from people', value: money(toCollect) }] : []),
      ...(toPay ? [{ label: 'To pay back to people', value: money(toPay) }] : []),
    ],
  };

  const pairs = (items: { label: string; value: string }[]) => items.map((i) => `- ${i.label}: ${i.value}`);
  const lines = [
    `Financial summary for ${label}`,
    '',
    `Income: ${money(income)}`,
    `Expense: ${money(expense)}`,
    `${view.stats[2].label}: ${saved}${income && net >= 0 ? ` (${savingsRate}% of income)` : ''}`,
    ...view.notes.slice(income && net >= 0 ? 1 : 0),
    ...(view.spending.length ? ['', 'Where the money went', ...pairs(view.spending)] : []),
    '',
    `Balances on ${view.asOf}`,
    ...pairs(view.balances),
    ...(view.pending.length ? ['', 'Still pending', ...pairs(view.pending)] : []),
  ];

  const subject = `MyDay Planner: ${label} summary`;
  const body = lines.join('\n');
  const address = encodeURIComponent(data.settings.reportEmail).replace('%40', '@');
  const href = `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`;
  // Mail links carry plain text only, so the designed version is pasted into an empty draft.
  const draft = `mailto:${address}?subject=${encodeURIComponent(subject)}`;
  return { month, label, subject, body, href, draft, html: reportHtml(view), hasEntries: txs.length > 0 };
}

/** True from the 1st until last month's summary is marked as sent or skipped. */
export function reportDue(data: AppData, today: string): boolean {
  const { email, sent } = { email: data.settings.reportEmail, sent: data.settings.reportSentMonth };
  const range = monthRange(today, -1);
  return Boolean(email) && sent < range.from.slice(0, 7) && inRange(data.transactions, range).length > 0;
}
