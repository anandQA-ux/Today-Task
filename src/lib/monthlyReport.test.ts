import { describe, expect, it } from 'vitest';
import type { Transaction } from '../types';
import { monthlyReport, reportDue } from './monthlyReport';
import { emptyData, parseData } from './storage';

const tx = (date: string, type: 'income' | 'expense', amount: number, category: string): Transaction => ({
  id: `${date}${category}`, type, amount, date, category, method: 'Cash', note: '', billId: null, accountId: 'cash', toAccountId: null, updatedAt: date,
});
const data = () => {
  const d = emptyData();
  d.settings.reportEmail = 'me@example.com';
  d.transactions = [tx('2026-11-03', 'income', 1000, 'Salary'), tx('2026-11-30', 'expense', 250, 'Food & groceries'), tx('2026-12-01', 'expense', 99, 'Travel')];
  return d;
};

describe('monthly summary', () => {
  it('covers only the previous month', () => {
    const report = monthlyReport(data(), '2026-12-01');
    expect(report.month).toBe('2026-11');
    expect(report.body).toContain('Saved: ₹750 (75% of income)');
    expect(report.body).not.toContain('Travel');
    expect(report.href.startsWith('mailto:me@example.com?subject=')).toBe(true);
  });
  it('builds a designed version and escapes typed names', () => {
    const d = data();
    d.accounts[0].name = '<img src=x>';
    const report = monthlyReport(d, '2026-12-01');
    expect(report.html).toContain('Where the money went');
    expect(report.html).toContain('&lt;img src=x&gt;');
    expect(report.html).not.toContain('<img');
    expect(report.draft).not.toContain('body=');
  });
  it('is due until marked sent, and only with an email and entries', () => {
    const d = data();
    expect(reportDue(d, '2026-12-01')).toBe(true);
    d.settings.reportSentMonth = '2026-11';
    expect(reportDue(d, '2026-12-20')).toBe(false);
    expect(reportDue(d, '2027-01-01')).toBe(true);
    d.settings.reportEmail = '';
    expect(reportDue(d, '2027-01-01')).toBe(false);
  });
  it('keeps the email settings through a save and load', () => {
    const d = data();
    d.settings.reportSentMonth = '2026-11';
    expect(parseData(JSON.stringify(d)).settings).toMatchObject({ reportEmail: 'me@example.com', reportSentMonth: '2026-11' });
  });
});
