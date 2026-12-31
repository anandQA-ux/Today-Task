import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Account, AppData, Appointment, Bill, Settings, Task, TaskStatus, Transaction } from '../types';
import { applyPayment, formatMoney, removeTransaction, type Payment } from '../lib/finance';
import { diffData, type DataStore } from '../data/store';
import { changeStatus } from '../lib/tasks';
import { useConfirm, type Question } from './ConfirmContext';
import { useToast } from './ToastContext';

export interface Change extends Question {
  update: (data: AppData) => AppData;
  success: string;
  /** False when the person has already confirmed another way. */
  ask?: boolean;
  /** Offers an Undo button on the success alert. */
  undo?: (data: AppData) => AppData;
}

const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
const stamp = () => new Date().toISOString();

type Loaded = Awaited<ReturnType<DataStore['load']>>;

function useStore(dataStore: DataStore, initial: Loaded) {
  const toast = useToast();
  const confirm = useConfirm();
  const [data, setData] = useState<AppData>(initial.data);
  const current = useRef(data);

  const queue = useRef(Promise.resolve());
  /** Saves first, so "success" is only reported for changes that are really stored. */
  const write = useCallback((update: (d: AppData) => AppData) => {
    // One save at a time, so a slow store can never overwrite a newer change.
    const done = queue.current.then(async () => {
      const before = current.current;
      const next = update(before);
      if (next === before) throw new Error('Nothing was changed.');
      await dataStore.save(next, diffData(before, next));
      current.current = next;
      setData(next);
    });
    queue.current = done.catch(() => {});
    return done;
  }, [dataStore]);

  /** Confirm, save, then report the result. Resolves true only if the change was saved. */
  const change = useCallback(
    async ({ update, success, ask = true, undo, ...question }: Change) => {
      if (ask && !(await confirm(question))) return false;
      const attempt = async (fn: (d: AppData) => AppData, message: string, undoIt?: Change['undo']): Promise<boolean> => {
        try {
          await write(fn);
          toast(message, 'success', undoIt && { label: 'Undo', run: () => void attempt(undoIt, 'Restored') });
          return true;
        } catch (error) {
          toast((error as Error).message, 'error');
          return false;
        }
      };
      return attempt(update, success, undo);
    },
    [confirm, toast, write],
  );

  useEffect(() => {
    if (initial.warning) toast(initial.warning, 'error');
  }, [initial, toast]);

  useEffect(
    () =>
      dataStore.subscribe((next) => {
        current.current = next;
        setData(next);
      }),
    [dataStore],
  );

  const actions = useMemo(() => {
    const money = (v: number) => formatMoney(v, current.current.settings.currency);
    const isNew = (list: { id: string }[], id: string) => !list.some((x) => x.id === id);

    return {
      saveTask(task: Task) {
        const added = isNew(current.current.tasks, task.id);
        return change({
          title: added ? 'Add this task?' : 'Save changes to this task?', message: task.title,
          success: added ? 'Task added' : 'Task updated',
          update: (d) => {
            const before = d.tasks.find((t) => t.id === task.id);
            const from = before?.status ?? 'todo';
            // A status change goes through changeStatus so repeating tasks roll forward.
            const result = task.status === from ? { task, next: undefined } : changeStatus({ ...task, status: from }, task.status);
            const tasks = upsert(d.tasks, { ...result.task, updatedAt: stamp() });
            return { ...d, tasks: result.next ? [...tasks, result.next] : tasks };
          },
        });
      },
      setTaskStatus(id: string, status: TaskStatus) {
        const task = current.current.tasks.find((t) => t.id === id);
        if (!task || task.status === status) return Promise.resolve(false);
        const verb = status === 'done' ? 'Mark as completed?' : status === 'in-progress' ? 'Move to In progress?' : 'Move back to To do?';
        return change({
          title: verb, message: task.title, success: status === 'done' ? 'Task completed' : 'Task status updated',
          update: (d) => {
            const found = d.tasks.find((t) => t.id === id);
            if (!found) return d;
            const result = changeStatus(found, status);
            const tasks = d.tasks.map((t) => (t.id === id ? result.task : t));
            return { ...d, tasks: result.next ? [...tasks, result.next] : tasks };
          },
        });
      },
      deleteTask(task: Task) {
        return change({
          title: 'Delete this task?', message: task.title, label: 'Delete', danger: true, success: 'Task deleted',
          update: (d) => ({ ...d, tasks: d.tasks.filter((t) => t.id !== task.id) }),
          undo: (d) => ({ ...d, tasks: [...d.tasks, task] }),
        });
      },
      saveAppointment(appt: Appointment) {
        const added = isNew(current.current.appointments, appt.id);
        return change({
          title: added ? 'Add this appointment?' : 'Save changes to this appointment?', message: appt.title,
          success: added ? 'Appointment added' : 'Appointment updated',
          update: (d) => ({ ...d, appointments: upsert(d.appointments, { ...appt, updatedAt: stamp() }) }),
        });
      },
      deleteAppointment(appt: Appointment) {
        return change({
          title: 'Delete this appointment?', message: appt.title, label: 'Delete', danger: true, success: 'Appointment deleted',
          update: (d) => ({ ...d, appointments: d.appointments.filter((a) => a.id !== appt.id) }),
          undo: (d) => ({ ...d, appointments: [...d.appointments, appt] }),
        });
      },
      saveTransaction(tx: Transaction) {
        const added = isNew(current.current.transactions, tx.id);
        const what = tx.type === 'transfer' ? tx.category.toLowerCase() : tx.category === 'Donation' ? 'donation' : tx.type;
        const account = current.current.accounts.find((a) => a.id === tx.accountId);
        return change({
          title: added ? `Record this ${what}?` : `Save changes to this ${what}?`,
          message: `${money(tx.amount)}${account ? ` · ${account.name}` : ''}`,
          success: added ? `${money(tx.amount)} ${what} recorded` : 'Entry updated',
          update: (d) => ({ ...d, transactions: upsert(d.transactions, { ...tx, updatedAt: stamp() }) }),
        });
      },
      deleteTransaction(tx: Transaction) {
        return change({
          title: 'Delete this entry?', message: `${money(tx.amount)} · account balances will change back`, label: 'Delete', danger: true,
          success: 'Entry deleted',
          update: (d) => removeTransaction(d, tx.id),
          undo: (d) => ({
            ...d,
            transactions: [...d.transactions, tx],
            bills: d.bills.map((b) => (b.id === tx.billId ? { ...b, paidDate: tx.date, updatedAt: stamp() } : b)),
          }),
        });
      },
      saveBill(bill: Bill) {
        const added = isNew(current.current.bills, bill.id);
        return change({
          title: added ? 'Add this bill?' : 'Save changes to this bill?', message: `${bill.name} · ${money(bill.amount)}`,
          success: added ? 'Bill added' : 'Bill updated',
          update: (d) => ({ ...d, bills: upsert(d.bills, { ...bill, updatedAt: stamp() }) }),
        });
      },
      deleteBill(bill: Bill) {
        return change({
          title: 'Delete this bill?', message: `${bill.name}. Payments already recorded are kept.`, label: 'Delete', danger: true,
          success: 'Bill deleted',
          update: (d) => ({ ...d, bills: d.bills.filter((b) => b.id !== bill.id) }),
          undo: (d) => ({ ...d, bills: [...d.bills, bill] }),
        });
      },
      payBill(bill: Bill, payment: Payment) {
        const account = current.current.accounts.find((a) => a.id === payment.accountId);
        return change({
          title: `Mark ${bill.name} as paid?`, message: `${money(payment.amount)} from ${account?.name}`, label: 'Mark as paid',
          success: `${money(payment.amount)} recorded as paid`,
          update: (d) => applyPayment(d, bill.id, payment),
        });
      },
      saveAccount(account: Account) {
        const added = isNew(current.current.accounts, account.id);
        const what = account.type === 'person' ? 'person' : 'account';
        return change({
          title: added ? `Add this ${what}?` : `Save changes to this ${what}?`, message: account.name,
          success: `${what === 'person' ? 'Person' : 'Account'} ${added ? 'added' : 'updated'}`,
          update: (d) => ({ ...d, accounts: upsert(d.accounts, { ...account, updatedAt: stamp() }) }),
        });
      },
      /** Only for accounts with no entries, so history never loses its account. */
      deleteAccount(account: Account) {
        return change({
          title: 'Delete this?', message: account.name, label: 'Delete', danger: true, success: `${account.name} deleted`,
          update: (d) =>
            d.transactions.some((t) => t.accountId === account.id || t.toAccountId === account.id)
              ? d
              : { ...d, accounts: d.accounts.filter((a) => a.id !== account.id) },
        });
      },
      updateSettings(patch: Partial<Settings>, ask = true) {
        return change({
          title: 'Change this setting?', success: 'Setting saved', ask,
          update: (d) => ({ ...d, settings: { ...d.settings, ...patch } }),
        });
      },
    };
  }, [change]);

  const recoveredCopy = useCallback(() => dataStore.recoveredCopy(), [dataStore]);

  return useMemo(() => ({ data, change, recoveredCopy, ...actions }), [data, change, recoveredCopy, actions]);
}

const DataContext = createContext<ReturnType<typeof useStore> | null>(null);

function Provider({ store, initial, children }: { store: DataStore; initial: Loaded; children: ReactNode }) {
  return <DataContext.Provider value={useStore(store, initial)}>{children}</DataContext.Provider>;
}

/** Loads the data before showing the app; a server store may take a moment or fail. */
export function DataProvider({ store, children }: { store: DataStore; children: ReactNode }) {
  const [initial, setInitial] = useState<Loaded>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    store.load().then(
      (loaded) => live && setInitial(loaded),
      () => live && setFailed(true),
    );
    return () => { live = false; };
  }, [store, attempt]);

  if (initial) return <Provider store={store} initial={initial}>{children}</Provider>;
  return (
    <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3 text-sm text-slate-500">
      {failed ? 'Your data could not be loaded.' : 'Loading…'}
      {failed && (
        <button type="button" className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>
          Try again
        </button>
      )}
    </div>
  );
}

export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData must be used inside DataProvider');
  return value;
}
