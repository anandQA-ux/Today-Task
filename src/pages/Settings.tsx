import { useRef, useState, type ChangeEvent } from 'react';
import { Download, FlaskConical, Trash2, Upload } from 'lucide-react';
import type { AppData, ThemeChoice } from '../types';
import { useConfirm } from '../context/ConfirmContext';
import { CategoryManager } from '../components/Categories';
import { MonthlyReportCard } from '../components/MonthlyReport';
import { AccountCard } from '../components/AccountCard';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useNotificationSetting } from '../hooks/useNotificationSetting';
import { downloadFile, exportBackup } from '../lib/backup';
import { DEFAULT_TIMEZONE, dayKey } from '../lib/date';
import { sampleData } from '../lib/sample';
import { emptyData, mergeData, parseData } from '../lib/storage';
import { Button, Card, Field, Modal, PageHeader, ReminderSelect } from '../components/ui';

const zones: string[] = (() => {
  const all = (Intl as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? ['UTC'];
  // Some browsers list only the older "Asia/Calcutta" spelling.
  return [...new Set([DEFAULT_TIMEZONE, 'UTC', ...all])].sort();
})();

export function Settings() {
  const { data, change, updateSettings, recoveredCopy } = useData();
  const confirm = useConfirm();
  const [name, setName] = useState(data.settings.userName);
  const toast = useToast();
  const { settings } = data;
  const file = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<AppData>();
  const notifications = useNotificationSetting();
  const corrupt = recoveredCopy();

  const readFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    try {
      setIncoming(parseData(await picked.text()));
    } catch (error) {
      toast(error instanceof SyntaxError ? 'That file is not valid JSON.' : (error as Error).message, 'error');
    }
  };

  const restore = async (title: string, success: string, update: (d: AppData) => AppData, danger = false) => {
    if (await change({ title, success, update, danger })) setIncoming(undefined);
  };

  const download = async (title: string, run: () => void) => {
    if (!(await confirm({ title, message: 'The file is not encrypted. Keep it somewhere private.', label: 'Download' }))) return;
    try {
      run();
      toast('Download started');
    } catch {
      toast('The file could not be downloaded.', 'error');
    }
  };

  const saveName = async () => {
    if (name !== settings.userName && !(await updateSettings({ userName: name }))) setName(settings.userName);
  };

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-4 lg:grid-cols-2">
        <AccountCard />

        <MonthlyReportCard />

        <Card title="Preferences">
          <div className="grid gap-3">
            <Field label="Your name (for the greeting)">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            </Field>
            <Field label="Theme">
              <select className="input" value={settings.theme} onChange={(e) => updateSettings({ theme: e.target.value as ThemeChoice })}>
                <option value="system">Match system</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </Field>
            <Field label="Timezone">
              <select className="input" value={settings.timezone} onChange={(e) => updateSettings({ timezone: e.target.value })}>
                {zones.map((z) => <option key={z} value={z}>{z === DEFAULT_TIMEZONE ? `${z} (IST)` : z}</option>)}
              </select>
            </Field>
            <Field label="Currency">
              <select className="input" value={settings.currency} onChange={(e) => updateSettings({ currency: e.target.value })}>
                {['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'].map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Week starts on">
              <select className="input" value={settings.weekStartsOn} onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) as 0 | 1 })}>
                <option value={1}>Monday</option>
                <option value={0}>Sunday</option>
              </select>
            </Field>
          </div>
        </Card>

        <Card title="Reminders">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" className="size-4 accent-indigo-600" checked={notifications.enabled} onChange={(e) => notifications.setEnabled(e.target.checked)} />
            Show notifications on this device
          </label>
          {notifications.permission === 'denied' && <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">Notifications are blocked or unsupported in this browser. Allow them in the browser's site settings.</p>}
          {notifications.enabled && <Button variant="secondary" className="mt-3" onClick={notifications.test}>Send test notification</Button>}
          <Field label="Default appointment reminder" className="mt-3">
            <ReminderSelect value={settings.defaultReminder} onChange={(defaultReminder) => updateSettings({ defaultReminder })} />
          </Field>
          <p className="mt-3 text-xs text-slate-500">Reminders work only while MyDay Planner is open. Phones need the app opened from a web address (https), not from a file.</p>
        </Card>

        <CategoryManager />

        <Card title="About">
          <p className="text-sm text-slate-500">MyDay Planner keeps records only. It does not move money, lend, or give financial or tax advice.</p>
          <a className="mt-3 inline-block text-sm font-semibold text-indigo-600 underline dark:text-indigo-300" href="#/privacy">Privacy policy</a>
        </Card>

        <Card title="Backup and restore">
          <p className="mb-3 text-sm text-slate-500">
            Your data is stored only in this browser. Clearing browsing data removes it, so export a backup now and then.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => download('Export all your data?', () => exportBackup(data, dayKey(new Date(), settings.timezone)))}><Download className="size-4" /> Export JSON</Button>
            <Button variant="secondary" onClick={() => file.current?.click()}><Upload className="size-4" /> Import JSON</Button>
            <input ref={file} type="file" accept=".json,application/json" hidden onChange={readFile} />
          </div>
          {corrupt && (
            <p className="mt-3 text-sm">
              An unreadable copy of earlier data was kept.{' '}
              <button className="font-semibold text-indigo-600 underline" onClick={() => download('Download the recovered copy?', () => downloadFile('myday-recovered.txt', corrupt))}>Download it</button>
            </p>
          )}
        </Card>

        <Card title="Data">
          <p className="mb-3 text-sm text-slate-500">{data.tasks.length} tasks · {data.appointments.length} appointments · {data.transactions.length} money entries · {data.bills.length} bills · {data.accounts.filter((a) => a.type !== 'person').length} accounts · {data.accounts.filter((a) => a.type === 'person').length} people</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => restore('Add sample data?', 'Sample data added', sampleData)}><FlaskConical className="size-4" /> Add sample data</Button>
            <Button variant="danger" onClick={() => change({
              title: 'Delete all data?', message: 'This permanently removes every task, appointment, money entry and bill. Settings are kept.',
              label: 'Delete everything', danger: true, success: 'All data deleted', update: (d) => ({ ...emptyData(), settings: d.settings }),
            })}><Trash2 className="size-4" /> Delete all data</Button>
          </div>
        </Card>
      </div>

      {incoming && (
        <Modal title="Import backup" onClose={() => setIncoming(undefined)}>
          <p className="text-sm">The file has {incoming.tasks.length} tasks, {incoming.appointments.length} appointments, {incoming.transactions.length} money entries and {incoming.bills.length} bills.</p>
          <p className="mt-2 text-sm text-slate-500"><b>Merge</b> adds them to what you have. <b>Replace</b> removes your current data and settings first.</p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setIncoming(undefined)}>Cancel</Button>
            <Button variant="danger" onClick={() => restore('Replace all your data with this file?', 'Data replaced', () => incoming, true)}>Replace</Button>
            <Button onClick={() => restore('Merge this file into your data?', 'Data merged', (d) => mergeData(d, incoming))}>Merge</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
