import { describe, expect, it } from 'vitest';
import { streak, dailyStats } from './analytics';
import { dayKey, fromWall, toWall } from './date';
import { pendingReminders } from './reminders';
import { accountBalance, cashAccount, pendingTotals, personCategory, nextDueDate as repayDate } from './accounts';
import { addCategory, categoryProblem, removeCategory, renameCategory } from './categories';
import { applyPayment, recurringCost, resumeBill, financialYear, monthRange, previousRange, removeTransaction, summarize, toCsv } from './finance';
import { emptyData, mergeData, parseData } from './storage';
import { blankTask, changeStatus, isOverdue, nextDueDate } from './tasks';

const TZ = 'Asia/Kolkata';

describe('dates', () => {
  it('uses IST day boundaries', () => {
    expect(dayKey('2026-03-01T19:00:00Z', TZ)).toBe('2026-03-02');
  });
  it('round-trips wall clock time', () => {
    const d = fromWall('2026-03-02T09:30', TZ);
    expect(d.toISOString()).toBe('2026-03-02T04:00:00.000Z');
    expect(toWall(d, TZ)).toBe('2026-03-02T09:30');
  });
});

describe('recurrence', () => {
  it('keeps the month-end anchor', () => {
    const feb = blankTask({ recurrence: 'monthly', dueDate: '2027-02-28', anchorDay: 31 });
    expect(nextDueDate(feb)).toBe('2027-03-31');
  });
  it('spawns the next occurrence only once', () => {
    const t = blankTask({ title: 'x', recurrence: 'daily', dueDate: '2026-12-31' });
    const first = changeStatus(t, 'done');
    expect(first.next?.dueDate).toBe('2027-01-01');
    const reopened = changeStatus(first.task, 'todo').task;
    expect(changeStatus(reopened, 'done').next).toBeUndefined();
  });
});

describe('overdue and analytics', () => {
  const now = new Date('2026-06-10T06:30:00Z'); // 12:00 IST
  it('respects due time', () => {
    expect(isOverdue(blankTask({ dueDate: '2026-06-10', dueTime: '11:00' }), TZ, now)).toBe(true);
    expect(isOverdue(blankTask({ dueDate: '2026-06-10' }), TZ, now)).toBe(false);
  });
  it('counts streaks and daily completions', () => {
    const tasks = ['2026-06-09', '2026-06-08'].map((d) => blankTask({ completedAt: `${d}T05:00:00Z` }));
    expect(streak(tasks, TZ, now)).toBe(2);
    expect(dailyStats(tasks, TZ, 7, now).reduce((n, s) => n + s.completed, 0)).toBe(2);
  });
});

describe('backup', () => {
  it('rejects foreign JSON', () => {
    expect(() => parseData('{"hello":1}')).toThrow();
    expect(() => parseData('nope')).toThrow();
  });
  it('drops broken records and repairs bad fields', () => {
    const data = parseData(JSON.stringify({
      version: 1,
      tasks: [{ title: 'ok', priority: 'urgent', dueDate: '2026-99-99' }, { title: '' }, null],
      appointments: [{ title: 'bad', start: 'never' }],
      settings: { timezone: 'Mars/Base' },
    }));
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0]).toMatchObject({ priority: 'medium', dueDate: '' });
    expect(data.appointments).toHaveLength(0);
    expect(data.settings.timezone).toBe(TZ);
  });
  it('merges by id, newest wins', () => {
    const old = blankTask({ id: 'a', title: 'old', updatedAt: '2026-01-01T00:00:00Z' });
    const merged = mergeData(
      { ...emptyData(), tasks: [old] },
      { ...emptyData(), tasks: [{ ...old, title: 'new', updatedAt: '2026-02-01T00:00:00Z' }] },
    );
    expect(merged.tasks.map((t) => t.title)).toEqual(['new']);
  });
});

describe('reminders', () => {
  it('fires inside the window only', () => {
    const data = { ...emptyData(), tasks: [blankTask({ title: 't', dueDate: '2026-06-10', dueTime: '12:00', reminderMinutes: 15 })] };
    const at = (iso: string) => pendingReminders(data, Date.parse(iso)).length;
    expect(at('2026-06-10T06:00:00Z')).toBe(0);
    expect(at('2026-06-10T06:20:00Z')).toBe(1);
    expect(at('2026-06-10T08:00:00Z')).toBe(0);
  });
});

describe('finance', () => {
  const tx = (type: 'income' | 'expense', amount: number, date: string, note = '') =>
    ({ id: `${type}${amount}${date}`, type, amount, date, category: 'Other', method: 'UPI', note, accountId: null, toAccountId: null, billId: null, updatedAt: '' });
  const bill = {
    id: 'b', name: 'Power', amount: 100, dueDate: '2027-01-31', category: 'Utilities', repeat: 'monthly' as const,
    anchorDay: null, reminderDays: 1, paidDate: null, spawnedNext: false, notes: '', updatedAt: '',
  };

  it('adds money without float drift', () => {
    expect(summarize([tx('income', 0.3, '2027-01-01'), tx('expense', 0.1, '2027-01-01'), tx('expense', 0.2, '2027-01-02')]).net).toBe(0);
  });
  it('compares whole months with whole months', () => {
    expect(previousRange(monthRange('2027-03-10'))).toEqual({ from: '2027-02-01', to: '2027-02-28' });
  });
  it('pays a bill once, records the expense and rolls it forward', () => {
    const pay = { amount: 120, date: '2027-01-30', method: 'UPI', accountId: 'cash' };
    const once = applyPayment({ ...emptyData(), bills: [bill] }, 'b', pay);
    expect(once.transactions).toHaveLength(1);
    expect(once.bills[1].dueDate).toBe('2027-02-28');
    expect(applyPayment(once, 'b', pay)).toBe(once);
    const undone = removeTransaction(once, once.transactions[0].id);
    expect(undone.bills[0].paidDate).toBeNull();
    expect(applyPayment(undone, 'b', pay).bills).toHaveLength(2);
  });
  it('neutralises spreadsheet formulas in CSV', () => {
    expect(toCsv([tx('expense', 5, '2027-01-01', '=HYPERLINK("x")')])).toContain(`"'=HYPERLINK(""x"")"`);
  });
  it('accepts backups made before finance existed', () => {
    const old = parseData(JSON.stringify({ version: 1, tasks: [], appointments: [], settings: {} }));
    expect(old.transactions).toEqual([]);
    expect(old.settings.currency).toBe('INR');
  });
});

describe('accounts', () => {
  const card = { ...cashAccount(), id: 'card', type: 'card' as const, limit: 1000, openingBalance: 100 };
  const bank = { ...cashAccount(), id: 'bank', type: 'bank' as const, openingBalance: 500 };
  const tx = (type: 'income' | 'expense' | 'transfer', amount: number, accountId: string, toAccountId: string | null = null) =>
    ({ id: `${type}${amount}`, type, amount, date: '2027-01-01', category: 'Other', method: 'UPI', note: '', accountId, toAccountId, billId: null, updatedAt: '' });

  it('deducts from the chosen account and tracks repayment', () => {
    const txs = [tx('expense', 50, 'bank'), tx('expense', 200, 'card'), tx('transfer', 150, 'bank', 'card'), tx('income', 20, 'bank')];
    expect(accountBalance(bank, txs)).toBe(320);
    expect(accountBalance(card, txs)).toBe(150);
  });
  it('finds the next repayment date', () => {
    expect(repayDate(31, '2027-02-10')).toBe('2027-02-28');
    expect(repayDate(5, '2027-12-20')).toBe('2028-01-05');
  });
  it('gives old backups a cash account and drops broken transfers', () => {
    const data = parseData(JSON.stringify({ version: 1, tasks: [], appointments: [], transactions: [tx('transfer', 5, 'cash', 'gone'), tx('expense', 5, 'gone')] }));
    expect(data.accounts.map((a) => a.id)).toEqual(['cash']);
    expect(data.transactions).toHaveLength(1);
    expect(data.transactions[0].accountId).toBeNull();
  });
});

describe('lend and borrow', () => {
  const person = (id: string) => ({ ...cashAccount(), id, type: 'person' as const });
  const move = (amount: number, from: string, to: string) =>
    ({ id: `${from}${to}${amount}`, type: 'transfer' as const, amount, date: '2027-01-01', category: '', method: '', note: '', accountId: from, toAccountId: to, billId: null, updatedAt: '' });

  it('tracks part repayments both ways without counting them as spending', () => {
    const data = {
      accounts: [cashAccount(), person('asha'), person('ravi')],
      transactions: [move(1000, 'cash', 'asha'), move(400, 'asha', 'cash'), move(500, 'ravi', 'cash'), move(200, 'cash', 'ravi')],
    };
    expect(pendingTotals(data)).toEqual({ receive: 600, pay: 300 });
    expect(accountBalance(data.accounts[0], data.transactions)).toBe(-300);
    expect(summarize(data.transactions)).toMatchObject({ income: 0, expense: 0 });
    expect(personCategory(false, 600)).toBe('Repayment received');
    expect(personCategory(true, -300)).toBe('Repayment paid');
  });
});

describe('donations', () => {
  it('uses the April to March financial year', () => {
    expect(financialYear('2027-03-31')).toEqual({ from: '2026-04-01', to: '2027-03-31', label: 'FY 2026-27' });
    expect(financialYear('2027-04-01').label).toBe('FY 2027-28');
  });
  it('keeps donation details through a backup', () => {
    const data = parseData(JSON.stringify({ version: 1, tasks: [], appointments: [], transactions: [
      { id: 'd', type: 'expense', category: 'Donation', amount: 500, date: '2027-01-01', donation: { recipient: 'Trust', receiptNo: 'R1', taxReceipt: true } },
    ] }));
    expect(data.transactions[0].donation).toEqual({ recipient: 'Trust', receiptNo: 'R1', taxReceipt: true });
  });
});

describe('subscriptions', () => {
  const sub = (amount: number, repeat: 'monthly' | 'yearly' | 'weekly', extra = {}) =>
    ({ id: repeat + amount, name: 'x', amount, dueDate: '2026-01-31', category: 'Subscription', repeat, anchorDay: null, reminderDays: null, paidDate: null, spawnedNext: false, notes: '', updatedAt: '', ...extra });

  it('adds up monthly and yearly cost, leaving out stopped ones', () => {
    expect(recurringCost([sub(100, 'monthly'), sub(1200, 'yearly'), sub(50, 'monthly', { stopped: true })])).toEqual({ yearly: 2400, monthly: 200 });
  });
  it('resumes on the next date, keeping the month-end day', () => {
    expect(resumeBill(sub(1, 'monthly', { stopped: true }), '2026-03-15')).toMatchObject({ dueDate: '2026-03-31', stopped: false });
  });
});

describe('categories', () => {
  const tx = (type: 'income' | 'expense') =>
    ({ id: type, type, amount: 1, date: '2027-01-01', category: 'Pets', method: '', note: '', accountId: null, toAccountId: null, billId: null, updatedAt: '' });

  it('adds own categories and refuses duplicates of built-in ones', () => {
    expect(categoryProblem(emptyData(), 'expense', ' food ')).toContain('already exists');
    expect(addCategory(emptyData(), 'expense', ' Pets ').settings.categories.expense).toEqual(['Pets']);
  });
  it('renames only records of the same kind, and keeps names after delete', () => {
    const data = { ...addCategory(emptyData(), 'expense', 'Pets'), transactions: [tx('expense'), tx('income')] };
    const renamed = renameCategory(data, 'expense', 'Pets', 'Dog');
    expect(renamed.transactions.map((t) => t.category)).toEqual(['Dog', 'Pets']);
    expect(removeCategory(renamed, 'expense', 'Dog').transactions[0].category).toBe('Dog');
  });
  it('keeps them through backup and merge', () => {
    const file = parseData(JSON.stringify(addCategory(emptyData(), 'task', 'Garden')));
    expect(mergeData(emptyData(), file).settings.categories.task).toEqual(['Garden']);
  });
});
