/** Reads a pasted bank or card SMS. Runs on the device; the message text is never stored. */

export type SmsResult =
  | { ok: false; reason: string }
  | {
      ok: true;
      direction: 'debit' | 'credit';
      amount: number;
      date: string;
      /** Last digits of the account or card named in the message, or ''. */
      digits: string;
      party: string;
      method: string;
      category: string;
      cashWithdrawal: boolean;
    };

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const toNumber = (s: string) => Math.round(Number(s.replace(/,/g, '')) * 100) / 100;

function findAmount(text: string): number {
  for (const m of text.matchAll(/(?:\brs\.?|\binr|₹)\s*([\d,]*\d(?:\.\d{1,2})?)/gi)) {
    // Skip balances, limits and dues quoted in the same message.
    const before = text.slice(Math.max(0, m.index - 22), m.index);
    if (/\b(bal|balance|limit|lmt|avl|available|due)\b[^0-9]*$/i.test(before)) continue;
    return toNumber(m[1]);
  }
  const plain = text.match(/\b(?:debited|credited)\s+(?:by|with|for)\s+([\d,]*\d(?:\.\d{1,2})?)/i);
  return plain ? toNumber(plain[1]) : 0;
}

function findDate(text: string, today: string): string {
  let y = 0, m = 0, d = 0;
  let match = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (match) [y, m, d] = [+match[1], +match[2], +match[3]];
  else if ((match = text.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4}|\d{2})\b/))) [d, m, y] = [+match[1], +match[2], +match[3]];
  else if ((match = text.match(/\b(\d{1,2})[- ]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[- ,']*(\d{4}|\d{2})\b/i)))
    [d, m, y] = [+match[1], MONTHS.indexOf(match[2].toLowerCase()) + 1, +match[3]];
  if (y < 100) y += 2000;
  const real = new Date(Date.UTC(y, m - 1, d));
  if (!match || real.getUTCMonth() !== m - 1 || real.getUTCDate() !== d) return today;
  const key = real.toISOString().slice(0, 10);
  return key > today ? today : key;
}

function findParty(text: string, direction: 'debit' | 'credit'): string {
  const words = direction === 'debit' ? '(?:to vpa|vpa|to|at|towards)' : '(?:from vpa|from|by vpa)';
  const pattern = new RegExp(`\\b${words}\\s+([A-Za-z0-9@&'._ -]{2,40}?)(?=\\s+(?:on|via|ref|upi|avl|bal|for|using|from|\\()|\\.\\s|\\.$|[;,:(]|\\n|$)`, 'gi');
  for (const m of text.matchAll(pattern)) {
    const party = m[1].trim();
    if (!/^(your|a\/?c\b|ac\b|acct|account|card|bank|the|rs\b|inr\b|\d+$)/i.test(party)) return party;
  }
  return '';
}

const CATEGORY_WORDS: [RegExp, string][] = [
  [/swiggy|zomato|restaurant|hotel|cafe|bakery|grocer|bigbasket|blinkit|zepto|dmart/i, 'Food'],
  [/uber|\bola\b|rapido|petrol|fuel|irctc|metro|fastag/i, 'Transport'],
  [/amazon|flipkart|myntra|ajio|meesho/i, 'Shopping'],
  [/electricity|recharge|airtel|\bjio\b|broadband|water|\bgas\b/i, 'Utilities'],
  [/pharma|hospital|clinic|medical|apollo/i, 'Health'],
  [/netflix|spotify|hotstar|bookmyshow|cinema/i, 'Entertainment'],
  [/\bemi\b|loan/i, 'EMI / Loan'],
  [/insurance|\blic\b|premium/i, 'Insurance'],
];

export function parseSms(message: string, today: string): SmsResult {
  const text = message.replace(/\s+/g, ' ').trim();
  const no = (reason: string): SmsResult => ({ ok: false, reason });
  if (/\b(otp|one[- ]time password)\b\s*(is|:)|\bis (your )?(otp|one[- ]time)/i.test(text)) return no('This is an OTP message. Do not paste or share OTPs.');
  if (/\b(declined|failed|unsuccessful)\b/i.test(text)) return no('This transaction did not go through, so there is nothing to record.');
  if (/will be (auto[- ]?)?(debited|deducted)|\bis due\b|\bdue on\b|has requested|requested money/i.test(text))
    return no('This is a reminder or request, not a completed transaction. You can add it under Bills.');

  const debit = text.search(/\b(debited|spent|paid|withdrawn|sent|purchase|charged)\b/i);
  const credit = text.search(/\b(credited|received|deposited|refunded|refund)\b/i);
  if (debit < 0 && credit < 0) return no('Could not tell whether money was debited or credited.');
  // Messages often name both sides; the first word describes your own account.
  const direction = debit >= 0 && (credit < 0 || debit < credit) ? 'debit' : 'credit';

  const amount = findAmount(text);
  if (!(amount > 0)) return no('Could not find an amount.');

  const account = text.match(/(?:a\/c|\bacct?\b|\baccount\b|\bcard\b)(?:\s*(?:no\.?|number|ending(?:\s+(?:with|in))?))?\s*[:.-]?\s*(?:[x*]+\s*)?(\d{3,})\b/i);
  const party = findParty(text, direction);
  const guess = CATEGORY_WORDS.find(([words]) => words.test(`${party} ${text}`));
  return {
    ok: true,
    direction,
    amount,
    date: findDate(text, today),
    digits: account ? account[1].slice(-4) : '',
    party,
    method: /\bupi\b|\bvpa\b/i.test(text) ? 'UPI' : /debit card/i.test(text) ? 'Debit card' : 'Bank transfer',
    category: direction === 'credit' ? (/salary/i.test(text) ? 'Salary' : /interest/i.test(text) ? 'Interest' : 'Other') : (guess?.[1] ?? 'Other'),
    cashWithdrawal: direction === 'debit' && /\batm\b|cash withdrawal/i.test(text) && /withdrawn|withdrawal/i.test(text),
  };
}
