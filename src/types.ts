export type Priority = 'low' | 'medium' | 'high';
export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type ThemeChoice = 'light' | 'dark' | 'system';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  category: string;
  /** Calendar date `yyyy-MM-dd`, or '' when the task has no due date. */
  dueDate: string;
  /** `HH:mm`, or '' for any time of the day. */
  dueTime: string;
  /** 0 to 100 */
  progress: number;
  subtasks: Subtask[];
  recurrence: Recurrence;
  /** Day of month a monthly series aims for, so 31 Jan -> 28 Feb -> 31 Mar. */
  anchorDay: number | null;
  /** True once completing this task has created the next occurrence. */
  spawnedNext: boolean;
  /** Minutes before the due time; null means no reminder. */
  reminderMinutes: number | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Appointment {
  id: string;
  title: string;
  /** ISO instant (UTC). Displayed in the configured timezone. */
  start: string;
  end: string;
  location: string;
  notes: string;
  reminderMinutes: number | null;
  updatedAt: string;
}

export type TxType = 'income' | 'expense' | 'transfer';
export type AccountType = 'bank' | 'cash' | 'card' | 'paylater' | 'person';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /**
   * Bank and cash: money held at the start. Card and pay later: amount already owed.
   * Person: positive means they owe me, negative means I owe them.
   */
  openingBalance: number;
  /** Credit limit for card and pay later; 0 otherwise. */
  limit: number;
  /** Day of month (1-31) by which to repay. */
  dueDay: number | null;
  /** Last four digits only. Full card or account numbers are never stored. */
  last4: string;
  /** Person only: `yyyy-MM-dd` by which to settle, or ''. */
  dueDate: string;
  updatedAt: string;
}
export type BillRepeat = 'none' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface Donation {
  recipient: string;
  receiptNo: string;
  /** The person holds an 80G receipt for it. */
  taxReceipt: boolean;
}

export interface Transaction {
  /** Extra details when the category is Donation. */
  donation?: Donation;
  id: string;
  type: TxType;
  amount: number;
  /** `yyyy-MM-dd` */
  date: string;
  category: string;
  method: string;
  note: string;
  /** Where the money came from (expense, transfer) or went to (income). Null for older entries. */
  accountId: string | null;
  /** Destination of a transfer, including card repayments. */
  toAccountId: string | null;
  /** Set when this expense was recorded by paying a bill. */
  billId: string | null;
  updatedAt: string;
}

export interface Bill {
  /** The bank or card takes this payment by itself. */
  autopay?: boolean;
  /** Account it is normally paid from. */
  accountId?: string;
  /** Cancelled: nothing more is expected. */
  stopped?: boolean;
  id: string;
  name: string;
  amount: number;
  dueDate: string;
  category: string;
  repeat: BillRepeat;
  anchorDay: number | null;
  /** Days before the due date to remind; null means no reminder. */
  reminderDays: number | null;
  paidDate: string | null;
  spawnedNext: boolean;
  notes: string;
  updatedAt: string;
}

export type CategoryKind = 'task' | 'income' | 'expense';

export interface Settings {
  /** The person's own categories, offered in addition to the built-in ones. */
  categories: Record<CategoryKind, string[]>;
  userName: string;
  currency: string;
  timezone: string;
  theme: ThemeChoice;
  weekStartsOn: 0 | 1;
  notificationsEnabled: boolean;
  defaultReminder: number | null;
  /** Where the monthly summary goes; empty when switched off. */
  reportEmail: string;
  /** Last month (yyyy-MM) whose summary was sent or skipped. */
  reportSentMonth: string;
}

export interface AppData {
  version: 1;
  tasks: Task[];
  appointments: Appointment[];
  transactions: Transaction[];
  bills: Bill[];
  accounts: Account[];
  settings: Settings;
}
