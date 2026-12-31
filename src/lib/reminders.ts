import type { AppData } from '../types';
import { dayKey, formatClock, formatInstant, formatKey, fromWall } from './date';
import { formatMoney } from './finance';
import { monthlyReport, reportDue } from './monthlyReport';
import { accountBalance, isCredit, nextDueDate } from './accounts';

export interface Reminder {
  key: string;
  title: string;
  body: string;
}

const GRACE = 15 * 60_000;

/** Reminders whose time has arrived and whose event is not long past. */
export function pendingReminders(data: AppData, now: number): Reminder[] {
  const tz = data.settings.timezone;
  const out: Reminder[] = [];
  const add = (id: string, at: number, mins: number, title: string, body: string) => {
    const fireAt = at - mins * 60_000;
    if (now >= fireAt && now < at + GRACE) out.push({ key: `${id}@${fireAt}`, title, body });
  };
  for (const t of data.tasks) {
    if (t.status === 'done' || t.reminderMinutes === null || !t.dueDate) continue;
    // Tasks without a time are treated as due at 9:00 AM for reminders.
    const time = t.dueTime || '09:00';
    add(t.id, fromWall(`${t.dueDate}T${time}`, tz).getTime(), t.reminderMinutes,
      `Task: ${t.title}`, t.dueTime ? `Due at ${formatClock(t.dueTime)}` : 'Due today');
  }
  for (const a of data.appointments) {
    if (a.reminderMinutes === null) continue;
    add(a.id, Date.parse(a.start), a.reminderMinutes, `Appointment: ${a.title}`,
      `${formatInstant(a.start, tz)}${a.location ? ` · ${a.location}` : ''}`);
  }
  for (const b of data.bills) {
    if (b.paidDate || b.stopped || b.reminderDays === null) continue;
    // Bills remind at 9:00 AM and stay pending until the end of the due date.
    const due = fromWall(`${b.dueDate}T09:00`, tz).getTime();
    const fireAt = due - b.reminderDays * 86_400_000;
    if (now >= fireAt && now < fromWall(`${b.dueDate}T23:59`, tz).getTime()) {
      out.push({
        key: `${b.id}@${fireAt}`,
        title: b.autopay ? `Auto-pay coming: ${b.name}` : `Bill to pay: ${b.name}`,
        body: `${formatMoney(b.amount, data.settings.currency)} due ${formatKey(b.dueDate, 'd MMM')}`,
      });
    }
  }
  const today = dayKey(now, tz);
  if (reportDue(data, today)) {
    const { month, label } = monthlyReport(data, today);
    out.push({ key: `report@${month}@${data.settings.reportEmail}`, title: 'Monthly summary ready', body: `Email your ${label} summary` });
  }
  for (const a of data.accounts) {
    if (!isCredit(a.type) || a.dueDay === null) continue;
    const owed = accountBalance(a, data.transactions);
    if (owed <= 0) continue;
    const dueDate = nextDueDate(a.dueDay, today);
    const fireAt = fromWall(`${dueDate}T09:00`, tz).getTime() - 3 * 86_400_000;
    if (now >= fireAt && now < fromWall(`${dueDate}T23:59`, tz).getTime()) {
      out.push({
        key: `${a.id}@${fireAt}`,
        title: `Repayment due: ${a.name}`,
        body: `${formatMoney(owed, data.settings.currency)} owed, pay by ${formatKey(dueDate, 'd MMM')}`,
      });
    }
  }
  for (const p of data.accounts) {
    if (p.type !== 'person' || !p.dueDate) continue;
    const pending = accountBalance(p, data.transactions);
    if (pending === 0) continue;
    const fireAt = fromWall(`${p.dueDate}T09:00`, tz).getTime() - 86_400_000;
    if (now >= fireAt && now < fromWall(`${p.dueDate}T23:59`, tz).getTime()) {
      const amount = formatMoney(Math.abs(pending), data.settings.currency);
      out.push({
        key: `${p.id}@${fireAt}`,
        title: pending > 0 ? `Collect from ${p.name}` : `Pay back ${p.name}`,
        body: `${amount} due ${formatKey(p.dueDate, 'd MMM')}`,
      });
    }
  }
  return out;
}
