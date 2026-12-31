import type { AppData, Appointment, Task } from '../types';
import { sampleAccounts, sampleBills, sampleTransactions } from './financeSample';
import { addDaysKey, dayKey, fromWall } from './date';
import { blankTask, uid } from './tasks';

/** Demo records, dated around today. */
export function sampleData(data: AppData): AppData {
  const tz = data.settings.timezone;
  const today = dayKey(new Date(), tz);
  const task = (title: string, offset: number, extra: Partial<Task> = {}) =>
    blankTask({ title, dueDate: addDaysKey(today, offset), ...extra });
  const done = (title: string, offset: number, category: string) => {
    const at = fromWall(`${addDaysKey(today, offset)}T11:00`, tz).toISOString();
    return task(title, offset, { category, status: 'done', progress: 100, createdAt: at, completedAt: at });
  };
  const appt = (title: string, offset: number, from: string, to: string, location: string): Appointment => ({
    id: uid(),
    title,
    start: fromWall(`${addDaysKey(today, offset)}T${from}`, tz).toISOString(),
    end: fromWall(`${addDaysKey(today, offset)}T${to}`, tz).toISOString(),
    location,
    notes: '',
    reminderMinutes: 15,
    updatedAt: new Date().toISOString(),
  });
  const accounts = sampleAccounts();
  return {
    ...data,
    accounts: [...data.accounts, ...accounts.filter((a) => !data.accounts.some((x) => x.id === a.id))],
    transactions: [...data.transactions, ...sampleTransactions(today)],
    bills: [...data.bills, ...sampleBills(today)],
    tasks: [
      ...data.tasks,
      task('Prepare weekly status report', 0, { priority: 'high', status: 'in-progress', progress: 60, dueTime: '17:00' }),
      task('Review pull requests', 0, { priority: 'medium' }),
      task('30 minute walk', 0, { category: 'Health', priority: 'low', recurrence: 'daily' }),
      task('Pay electricity bill', 2, { category: 'Finance', priority: 'high' }),
      task('Read two chapters', 4, { category: 'Learning', priority: 'low' }),
      done('Plan sprint backlog', -1, 'Work'),
      done('Grocery shopping', -1, 'Personal'),
      done('Update project notes', -2, 'Work'),
      done('Watch React talk', -4, 'Learning'),
      done('Morning run', -5, 'Health'),
    ],
    appointments: [
      ...data.appointments,
      appt('Team stand-up', 0, '10:00', '10:30', 'Meeting Room 2'),
      appt('Dentist', 1, '16:00', '16:45', 'City Dental Clinic'),
      appt('Project review', 3, '14:00', '15:00', 'Online'),
    ],
  };
}
