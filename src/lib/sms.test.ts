import { describe, expect, it } from 'vitest';
import { parseSms } from './sms';

// All messages below are made up.
const read = (text: string) => parseSms(text, '2026-12-31');

describe('parseSms', () => {
  it('reads a UPI debit and ignores the balance', () => {
    expect(read('Rs.450.00 debited from A/c XX1234 on 30-12-26 to VPA swiggy@ybl (UPI Ref 000000). Avl Bal Rs.9,999.00'))
      .toMatchObject({ ok: true, direction: 'debit', amount: 450, date: '2026-12-30', digits: '1234', party: 'swiggy@ybl', method: 'UPI', category: 'Food' });
  });
  it('reads a salary credit', () => {
    expect(read('Your Acct XX1234 is credited with INR 65,000.00 on 01-Dec-26. Info: SALARY. Available balance INR 80,000.00'))
      .toMatchObject({ ok: true, direction: 'credit', amount: 65000, date: '2026-12-01', category: 'Salary' });
  });
  it('reads a card spend and skips the limit', () => {
    expect(read('INR 1,299.50 spent on your Credit Card ending 5678 at AMAZON on 29/12/2026. Avl limit: INR 40,000'))
      .toMatchObject({ ok: true, direction: 'debit', amount: 1299.5, digits: '5678', party: 'AMAZON', category: 'Shopping' });
  });
  it('reads an amount without a currency sign', () => {
    expect(read('A/C X1234 debited by 200.0 on date 28Dec26 trf to SAMPLE STORE Ref 1')).toMatchObject({ amount: 200, date: '2026-12-28', party: 'SAMPLE STORE' });
  });
  it('spots a cash withdrawal', () => {
    expect(read('Rs 2000 withdrawn at ATM from A/c XX1234 on 27-12-26')).toMatchObject({ cashWithdrawal: true, amount: 2000 });
  });
  it('rejects messages that are not completed transactions', () => {
    for (const text of [
      '123456 is your OTP for a payment of Rs 500',
      'Your payment of Rs 500 was declined',
      'Rs 999 will be debited on 05-01-27 for your plan',
      'Total amount due Rs 5,000 is due on 05-01-27',
      'Hello, lunch tomorrow?',
    ]) expect(read(text).ok).toBe(false);
  });
  it('never dates an entry in the future or on an impossible day', () => {
    expect(read('Rs 10 debited on 31-02-26')).toMatchObject({ date: '2026-12-31' });
    expect(read('Rs 10 debited on 05-01-27')).toMatchObject({ date: '2026-12-31' });
  });
});
