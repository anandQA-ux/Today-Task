import type { Account, AppData, Appointment, Bill, Settings, Task, Transaction } from '../types';
import { cashAccount, isCredit } from './accounts';
import { DEFAULT_TIMEZONE, isValidTimezone } from './date';
import { blankTask, uid } from './tasks';

export const defaultSettings: Settings = {
  userName: '',
  currency: 'INR',
  categories: { task: [], income: [], expense: [] },
  timezone: DEFAULT_TIMEZONE,
  theme: 'system',
  weekStartsOn: 1,
  notificationsEnabled: false,
  defaultReminder: 15,
  reportEmail: '',
  reportSentMonth: '',
};

export const emptyData = (): AppData => ({
  version: 1,
  tasks: [],
  appointments: [],
  transactions: [],
  bills: [],
  accounts: [cashAccount()],
  settings: { ...defaultSettings },
});

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
const oneOf = <T,>(v: unknown, options: readonly T[], fallback: T) =>
  options.includes(v as T) ? (v as T) : fallback;
const minutes = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
const instant = (v: unknown) =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null;

function sanitizeTask(v: unknown): Task | null {
  if (!isObject(v) || !text(v.title).trim()) return null;
  const base = blankTask();
  const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(text(v.dueDate)) && instant(v.dueDate) ? text(v.dueDate) : '';
  const status = oneOf(v.status, ['todo', 'in-progress', 'done'] as const, 'todo');
  return {
    id: text(v.id) || base.id,
    title: text(v.title),
    description: text(v.description),
    priority: oneOf(v.priority, ['low', 'medium', 'high'] as const, 'medium'),
    status,
    category: text(v.category, 'Work'),
    dueDate,
    dueTime: /^([01]\d|2[0-3]):[0-5]\d$/.test(text(v.dueTime)) ? text(v.dueTime) : '',
    progress: Math.min(100, Math.max(0, Number(v.progress) || 0)),
    subtasks: Array.isArray(v.subtasks)
      ? v.subtasks.filter(isObject).map((s) => ({ id: text(s.id) || uid(), title: text(s.title), done: s.done === true }))
      : [],
    recurrence: oneOf(v.recurrence, ['none', 'daily', 'weekly', 'monthly'] as const, 'none'),
    anchorDay: typeof v.anchorDay === 'number' ? v.anchorDay : null,
    spawnedNext: v.spawnedNext === true,
    reminderMinutes: minutes(v.reminderMinutes),
    createdAt: instant(v.createdAt) ?? base.createdAt,
    updatedAt: instant(v.updatedAt) ?? base.updatedAt,
    completedAt: status === 'done' ? (instant(v.completedAt) ?? base.createdAt) : null,
  };
}

function sanitizeAppointment(v: unknown): Appointment | null {
  if (!isObject(v) || !text(v.title).trim()) return null;
  const start = instant(v.start);
  if (!start) return null;
  const end = instant(v.end);
  return {
    id: text(v.id) || uid(),
    title: text(v.title),
    start,
    end: end && end > start ? end : new Date(Date.parse(start) + 30 * 60_000).toISOString(),
    location: text(v.location),
    notes: text(v.notes),
    reminderMinutes: minutes(v.reminderMinutes),
    updatedAt: instant(v.updatedAt) ?? new Date().toISOString(),
  };
}

const money = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
const dateKey = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(text(v)) && instant(v) ? text(v) : null);

function sanitizeTransaction(v: unknown): Transaction | null {
  if (!isObject(v)) return null;
  const amount = money(v.amount);
  const date = dateKey(v.date);
  if (amount === null || !date) return null;
  return {
    id: text(v.id) || uid(),
    type: oneOf(v.type, ['income', 'expense', 'transfer'] as const, 'expense'),
    amount,
    date,
    category: text(v.category) || 'Other',
    method: text(v.method) || 'Other',
    note: text(v.note),
    billId: text(v.billId) || null,
    ...(isObject(v.donation) && {
      donation: { recipient: text(v.donation.recipient), receiptNo: text(v.donation.receiptNo), taxReceipt: v.donation.taxReceipt === true },
    }),
    accountId: text(v.accountId) || null,
    toAccountId: text(v.toAccountId) || null,
    updatedAt: instant(v.updatedAt) ?? new Date().toISOString(),
  };
}

function sanitizeAccount(v: unknown): Account | null {
  if (!isObject(v) || !text(v.name).trim() || !text(v.id)) return null;
  const type = oneOf(v.type, ['bank', 'cash', 'card', 'paylater', 'person'] as const, 'bank');
  const day = Number(v.dueDay);
  return {
    id: text(v.id),
    name: text(v.name),
    type,
    openingBalance: typeof v.openingBalance === 'number' && Number.isFinite(v.openingBalance) ? Math.round(v.openingBalance * 100) / 100 : 0,
    limit: isCredit(type) ? (money(v.limit) ?? 0) : 0,
    dueDay: isCredit(type) && Number.isInteger(day) && day >= 1 && day <= 31 ? day : null,
    last4: text(v.last4).replace(/\D/g, '').slice(-4),
    dueDate: type === 'person' ? (dateKey(v.dueDate) ?? '') : '',
    updatedAt: instant(v.updatedAt) ?? new Date(0).toISOString(),
  };
}

/** Drops links to accounts that do not exist, and transfers that lose an end. */
function linkAccounts(txs: Transaction[], accounts: Account[]): Transaction[] {
  const ids = new Set(accounts.map((a) => a.id));
  const known = (id: string | null) => (id && ids.has(id) ? id : null);
  return txs
    .map((t) => ({ ...t, accountId: known(t.accountId), toAccountId: t.type === 'transfer' ? known(t.toAccountId) : null }))
    .filter((t) => t.type !== 'transfer' || (t.accountId && t.toAccountId && t.accountId !== t.toAccountId));
}

function sanitizeBill(v: unknown): Bill | null {
  if (!isObject(v) || !text(v.name).trim()) return null;
  const amount = money(v.amount);
  const dueDate = dateKey(v.dueDate);
  if (amount === null || !dueDate) return null;
  return {
    id: text(v.id) || uid(),
    name: text(v.name),
    amount,
    dueDate,
    category: text(v.category) || 'Other',
    repeat: oneOf(v.repeat, ['none', 'weekly', 'monthly', 'quarterly', 'yearly'] as const, 'none'),
    anchorDay: typeof v.anchorDay === 'number' ? v.anchorDay : null,
    reminderDays: minutes(v.reminderDays),
    paidDate: dateKey(v.paidDate),
    spawnedNext: v.spawnedNext === true,
    ...(v.autopay === true && { autopay: true }),
    ...(v.stopped === true && { stopped: true }),
    ...(text(v.accountId) && { accountId: text(v.accountId) }),
    notes: text(v.notes),
    updatedAt: instant(v.updatedAt) ?? new Date().toISOString(),
  };
}

/** Sanitizes a list that older backups may not have. */
const list = <T,>(v: unknown, clean: (x: unknown) => T | null) =>
  Array.isArray(v) ? v.map(clean).filter((x): x is T => x !== null) : [];

const names = (v: unknown) =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string').map((x) => x.trim().slice(0, 30)).filter(Boolean))] : [];
const union = (a: string[], b: string[]) => [...a, ...b.filter((x) => !a.some((y) => y.toLowerCase() === x.toLowerCase()))];

function sanitizeSettings(v: unknown): Settings {
  const s = isObject(v) ? v : {};
  const timezone = text(s.timezone);
  return {
    userName: text(s.userName),
    categories: (() => {
      const c = isObject(s.categories) ? s.categories : {};
      return { task: names(c.task), income: names(c.income), expense: names(c.expense) };
    })(),
    currency: /^[A-Z]{3}$/.test(text(s.currency)) ? text(s.currency) : 'INR',
    timezone: timezone && isValidTimezone(timezone) ? timezone : DEFAULT_TIMEZONE,
    theme: oneOf(s.theme, ['light', 'dark', 'system'] as const, 'system'),
    weekStartsOn: oneOf(s.weekStartsOn, [0, 1] as const, 1),
    notificationsEnabled: s.notificationsEnabled === true,
    defaultReminder: s.defaultReminder === null ? null : (minutes(s.defaultReminder) ?? 15),
    reportEmail: text(s.reportEmail).trim(),
    reportSentMonth: /^\d{4}-\d{2}$/.test(text(s.reportSentMonth)) ? text(s.reportSentMonth) : '',
  };
}

/** Validates untrusted JSON (storage or an imported file). Throws if it is not a MyDay backup. */
export function parseData(json: string): AppData {
  const v: unknown = JSON.parse(json);
  if (!isObject(v) || v.version !== 1 || !Array.isArray(v.tasks) || !Array.isArray(v.appointments)) {
    throw new Error('This is not a MyDay Planner backup file.');
  }
  // Backups made before accounts existed get the default cash account.
  const accounts = Array.isArray(v.accounts) ? list(v.accounts, sanitizeAccount) : [cashAccount()];
  return {
    version: 1,
    tasks: v.tasks.map(sanitizeTask).filter((t): t is Task => t !== null),
    appointments: v.appointments.map(sanitizeAppointment).filter((a): a is Appointment => a !== null),
    transactions: linkAccounts(list(v.transactions, sanitizeTransaction), accounts),
    accounts,
    bills: list(v.bills, sanitizeBill),
    settings: sanitizeSettings(v.settings),
  };
}

/** Combines two data sets by id; the most recently updated record wins. */
export function mergeData(current: AppData, incoming: AppData): AppData {
  const merge = <T extends { id: string; updatedAt: string }>(a: T[], b: T[]) => {
    const map = new Map(a.map((x) => [x.id, x]));
    for (const item of b) {
      const old = map.get(item.id);
      if (!old || item.updatedAt > old.updatedAt) map.set(item.id, item);
    }
    return [...map.values()];
  };
  return {
    version: 1,
    tasks: merge(current.tasks, incoming.tasks),
    appointments: merge(current.appointments, incoming.appointments),
    transactions: merge(current.transactions, incoming.transactions),
    bills: merge(current.bills, incoming.bills),
    accounts: merge(current.accounts, incoming.accounts),
    // Own categories from the file come along with the records that use them.
    settings: {
      ...current.settings,
      categories: {
        task: union(current.settings.categories.task, incoming.settings.categories.task),
        income: union(current.settings.categories.income, incoming.settings.categories.income),
        expense: union(current.settings.categories.expense, incoming.settings.categories.expense),
      },
    },
  };
}
