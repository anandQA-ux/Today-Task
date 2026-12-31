import { useState, type FormEvent } from 'react';
import { Copy, Eye, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useNow } from '../hooks/useNow';
import { dayKey } from '../lib/date';
import { monthlyReport, reportDue } from '../lib/monthlyReport';
import { Button, Card, Field, Modal } from './ui';


function useReport() {
  const { data } = useData();
  const now = useNow();
  const today = dayKey(now, data.settings.timezone);
  return { data, today, report: monthlyReport(data, today) };
}

type Report = ReturnType<typeof monthlyReport>;

/** Puts the designed email on the clipboard, with plain text for places that cannot take HTML. */
function copyDesign({ html, body }: Report): boolean {
  const onCopy = (e: ClipboardEvent) => {
    e.clipboardData?.setData('text/html', html);
    e.clipboardData?.setData('text/plain', body);
    e.preventDefault();
  };
  document.addEventListener('copy', onCopy);
  try {
    return document.execCommand('copy');
  } finally {
    document.removeEventListener('copy', onCopy);
  }
}

function DesignButtons({ report }: { report: Report }) {
  const toast = useToast();
  const [preview, setPreview] = useState(false);
  const run = (openMail: boolean) => {
    if (!copyDesign(report)) return toast('Could not copy the design.', 'error');
    toast(openMail ? 'Design copied. Paste it into the email (Ctrl+V), then send.' : 'Design copied');
    if (openMail) location.href = report.draft;
  };
  return (
    <>
      <Button onClick={() => run(true)}><Mail className="size-4" /> Open email</Button>
      <Button variant="secondary" onClick={() => setPreview(true)}><Eye className="size-4" /> Preview</Button>
      {preview && (
        <Modal title={report.subject} onClose={() => setPreview(false)}>
          {/* Sandboxed: the preview can show the email but run nothing. */}
          <iframe title="Email preview" sandbox="" srcDoc={`<!doctype html><meta charset="utf-8"><body style="margin:0;background:#fff">${report.html}`} className="h-[60dvh] w-full rounded-lg bg-white" />
          <Button variant="secondary" className="mt-3 w-full" onClick={() => run(false)}><Copy className="size-4" /> Copy design</Button>
        </Modal>
      )}
    </>
  );
}

/** Appears from the 1st of the month until last month's summary is dealt with. */
export function MonthlyReportBanner({ className = '' }: { className?: string }) {
  const { change } = useData();
  const { data, today, report } = useReport();
  if (!reportDue(data, today)) return null;
  const close = (title: string, success: string) =>
    change({ title, success, update: (d) => ({ ...d, settings: { ...d.settings, reportSentMonth: report.month } }) });
  return (
    <section aria-label="Monthly summary" className={`rounded-2xl border border-indigo-300 bg-indigo-50 p-4 text-left dark:border-indigo-500/40 dark:bg-indigo-950 ${className}`}>
      <p className="font-semibold">Your {report.label} summary is ready</p>
      <p className="mt-1 text-sm wrap-break-word text-slate-600 dark:text-slate-300">To {data.settings.reportEmail}. Open the email, paste the design (Ctrl+V, or long-press and Paste), then press Send.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <DesignButtons report={report} />
        <Button variant="secondary" onClick={() => close(`Mark ${report.label} as sent?`, 'Marked as sent')}>I have sent it</Button>
        <Button variant="ghost" onClick={() => close(`Skip the ${report.label} summary?`, 'Summary skipped')}>Skip</Button>
      </div>
    </section>
  );
}

export function MonthlyReportCard() {
  const { updateSettings } = useData();
  const { user } = useAuth();
  const toast = useToast();
  const { data, report } = useReport();
  const saved = data.settings.reportEmail;
  const [email, setEmail] = useState(saved || user.email);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    await updateSettings({ reportEmail: email.trim() });
  };
  const turnOff = async () => {
    if (await updateSettings({ reportEmail: '' })) setEmail(user.email);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${report.subject}\n\n${report.body}`);
      toast('Summary copied');
    } catch {
      toast('Could not copy the summary.', 'error');
    }
  };

  return (
    <Card title="Monthly email summary">
      <p className="mb-3 text-sm text-slate-500">
        From the 1st of each month the app prepares last month's money summary for this address. Open email copies the design and starts a message: paste it in and press Send. The app cannot send it by itself.
      </p>
      <form onSubmit={save} className="grid gap-3">
        <Field label="Send summary to">
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save email</Button>
          {saved && <Button variant="secondary" onClick={turnOff}>Turn off</Button>}
        </div>
      </form>
      {saved && (
        <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800">
          <p className="mb-2 text-sm font-medium">{report.label}{!report.hasEntries && ' (no entries yet)'}</p>
          <div className="flex flex-wrap gap-2">
            <DesignButtons report={report} />
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-indigo-600 dark:text-indigo-300">
            <a className="underline" href={report.href}>Email as plain text</a>
            <button type="button" className="underline" onClick={copy}>Copy plain text</button>
          </div>
        </div>
      )}
    </Card>
  );
}
