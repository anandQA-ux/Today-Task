import type { AppData, CategoryKind } from '../types';

export const DEFAULT_CATEGORIES: Record<CategoryKind, string[]> = {
  task: ['Work', 'Personal', 'Health', 'Learning', 'Finance'],
  income: ['Salary', 'Business', 'Interest', 'Investment', 'Gift', 'Other'],
  expense: ['Food', 'Rent', 'Transport', 'Utilities', 'Shopping', 'Health', 'Education', 'Entertainment', 'EMI / Loan', 'Insurance', 'Donation', 'Subscription', 'Other'],
};

export const allCategories = (data: AppData, kind: CategoryKind) => [...DEFAULT_CATEGORIES[kind], ...data.settings.categories[kind]];

/** Why `name` cannot be used, or '' when it can. */
export function categoryProblem(data: AppData, kind: CategoryKind, name: string): string {
  const clean = name.trim();
  if (!clean) return 'Enter a category name.';
  if (clean.length > 30) return 'Use 30 characters or fewer.';
  return allCategories(data, kind).some((c) => c.toLowerCase() === clean.toLowerCase()) ? `"${clean}" already exists.` : '';
}

const withCustom = (data: AppData, kind: CategoryKind, list: string[]): AppData => ({
  ...data,
  settings: { ...data.settings, categories: { ...data.settings.categories, [kind]: list } },
});

export const addCategory = (data: AppData, kind: CategoryKind, name: string) =>
  withCustom(data, kind, [...data.settings.categories[kind], name.trim()]);

/** Existing records keep the name; it just stops being offered. */
export const removeCategory = (data: AppData, kind: CategoryKind, name: string) =>
  withCustom(data, kind, data.settings.categories[kind].filter((c) => c !== name));

/** Renames a custom category and every record that uses it. */
export function renameCategory(data: AppData, kind: CategoryKind, from: string, to: string): AppData {
  const next = withCustom(data, kind, data.settings.categories[kind].map((c) => (c === from ? to.trim() : c)));
  const updatedAt = new Date().toISOString();
  const move = <T extends { category: string }>(item: T) => (item.category === from ? { ...item, category: to.trim(), updatedAt } : item);
  if (kind === 'task') return { ...next, tasks: next.tasks.map(move) };
  return {
    ...next,
    transactions: next.transactions.map((t) => (t.type === kind ? move(t) : t)),
    bills: kind === 'expense' ? next.bills.map(move) : next.bills,
  };
}
