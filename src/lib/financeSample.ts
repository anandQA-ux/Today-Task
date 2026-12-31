import { addMonths, format, parseISO } from 'date-fns';
import type { Account, Bill, Transaction, TxType } from '../types';
import { cashAccount } from './accounts';
import { addDaysKey } from './date';
import { uid } from './tasks';

export function sampleAccounts(): Account[] {
  const account = (id: string, name: string, type: Account['type'], openingBalance: number, limit = 0, dueDay: number | null = null, last4 = ''): Account =>
    ({ id, name, type, openingBalance, limit, dueDay, last4, dueDate: '', updatedAt: new Date().toISOString() });
  return [
    cashAccount(),
    account('sample-bank', 'Sample Bank', 'bank', 25000, 0, null, '1234'),
    account('sample-card', 'Sample Credit Card', 'card', 0, 50000, 5, '5678'),
    account('sample-later', 'Sample Pay Later', 'paylater', 0, 10000, 3),
  ];
}

/** Six months of demo entries ending today. */
export function sampleTransactions(today: string): Transaction[] {
  const out: Transaction[] = [];
  let cardDue = 0;
  for (let back = 5; back >= 0; back--) {
    const month = format(addMonths(parseISO(today), -back), 'yyyy-MM');
    let cardSpend = 0;
    const add = (type: TxType, day: string, category: string, amount: number, note: string, method: string, accountId: string, toAccountId: string | null = null) => {
      const date = `${month}-${day}`;
      if (date > today) return;
      if (accountId === 'sample-card') cardSpend += amount;
      out.push({ id: uid(), type, amount, date, category, method, note, accountId, toAccountId, billId: null, updatedAt: new Date().toISOString() });
    };
    add('income', '01', 'Salary', 65000, 'Monthly salary', 'Bank transfer', 'sample-bank');
    add('income', '15', 'Interest', 450 + back * 20, 'Savings interest', 'Bank transfer', 'sample-bank');
    add('expense', '02', 'Rent', 18000, 'House rent', 'Bank transfer', 'sample-bank');
    add('transfer', '03', 'Transfer', 2000, 'ATM withdrawal', 'Debit card', 'sample-bank', 'cash');
    if (cardDue) add('transfer', '05', 'Repayment', cardDue, 'Card repayment', 'UPI', 'sample-bank', 'sample-card');
    add('expense', '06', 'Food', 6200 + back * 310, 'Groceries', 'UPI', 'sample-bank');
    add('expense', '11', 'Transport', 2400 + back * 90, 'Fuel', 'Card', 'sample-card');
    add('expense', '18', 'Shopping', 3100 + ((back * 1700) % 4000), 'Household items', 'Card', 'sample-card');
    add('expense', '22', 'Entertainment', 1200, 'Movies and dining', 'Cash', 'cash');
    if (back === 0) add('expense', '10', 'Shopping', 1500, 'Online order', 'Pay later', 'sample-later');
    cardDue = cardSpend;
  }
  return out;
}

export function sampleBills(today: string): Bill[] {
  const bill = (name: string, amount: number, offset: number, category: string, repeat: Bill['repeat']): Bill => ({
    id: uid(), name, amount, dueDate: addDaysKey(today, offset), category, repeat, anchorDay: null,
    reminderDays: 1, paidDate: null, spawnedNext: false, notes: '', updatedAt: new Date().toISOString(),
  });
  return [
    bill('Electricity bill', 1850, 3, 'Utilities', 'monthly'),
    bill('Internet', 999, 7, 'Utilities', 'monthly'),
    bill('Society maintenance', 2500, -2, 'Utilities', 'monthly'),
    bill('Health insurance', 12500, 40, 'Insurance', 'yearly'),
    { ...bill('Streaming plan', 199, 5, 'Subscription', 'monthly'), autopay: true, accountId: 'sample-card' },
  ];
}
