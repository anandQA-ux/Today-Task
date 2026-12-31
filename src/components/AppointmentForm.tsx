import { useState, type FormEvent } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import type { Appointment } from '../types';
import { useData } from '../context/DataContext';
import { fromWall, toWall } from '../lib/date';
import { uid } from '../lib/tasks';
import { Button, Field, Modal, ReminderSelect } from './ui';

/** A new appointment starting at `startWall` (`yyyy-MM-ddTHH:mm` in `tz`), or at the next full hour. */
export function newAppointment(tz: string, reminderMinutes: number | null, startWall?: string): Appointment {
  const hour = 3_600_000;
  const start = startWall ? fromWall(startWall, tz) : new Date((Math.floor(Date.now() / hour) + 1) * hour);
  // Snap to the hour as shown on the clock; IST is offset by half an hour from UTC.
  const snapped = startWall ? start : fromWall(`${toWall(start, tz).slice(0, 13)}:00`, tz);
  return {
    id: uid(),
    title: '',
    start: snapped.toISOString(),
    end: new Date(snapped.getTime() + hour).toISOString(),
    location: '',
    notes: '',
    reminderMinutes,
    updatedAt: new Date().toISOString(),
  };
}

export function AppointmentForm({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const { data, saveAppointment, deleteAppointment } = useData();
  const tz = data.settings.timezone;
  const existing = data.appointments.find((a) => a.id === appointment.id);
  const [draft, setDraft] = useState(appointment);
  const [start, setStart] = useState(() => toWall(appointment.start, tz));
  const [end, setEnd] = useState(() => toWall(appointment.end, tz));
  const set = (patch: Partial<Appointment>) => setDraft((d) => ({ ...d, ...patch }));

  const valid = start !== '' && end !== '' && end > start;
  const clashes = valid
    ? data.appointments.filter(
        (a) => a.id !== draft.id && a.start < fromWall(end, tz).toISOString() && a.end > fromWall(start, tz).toISOString(),
      )
    : [];

  const changeStart = (value: string) => {
    // Moving the start keeps the duration.
    if (value && start && end) {
      const length = fromWall(end, tz).getTime() - fromWall(start, tz).getTime();
      if (length > 0) setEnd(toWall(fromWall(value, tz).getTime() + length, tz));
    }
    setStart(value);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim() || !valid) return;
    const saved = await saveAppointment({
      ...draft,
      title: draft.title.trim(),
      start: fromWall(start, tz).toISOString(),
      end: fromWall(end, tz).toISOString(),
    });
    if (saved) onClose();
  };

  return (
    <Modal title={existing ? 'Edit appointment' : 'New appointment'} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2">
          <input className="input" autoFocus required value={draft.title} onChange={(e) => set({ title: e.target.value })} />
        </Field>
        <Field label="Starts">
          <input type="datetime-local" className="input" required value={start} onChange={(e) => changeStart(e.target.value)} />
        </Field>
        <Field label="Ends">
          <input type="datetime-local" className="input" required value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>
        <p className="text-xs text-slate-500 sm:col-span-2">Times are in {tz}.</p>
        {!valid && <p role="alert" className="text-sm text-rose-600 sm:col-span-2">The end must be after the start.</p>}
        {clashes.length > 0 && (
          <p className="flex items-center gap-2 text-sm text-amber-700 sm:col-span-2 dark:text-amber-400">
            <AlertTriangle className="size-4 shrink-0" /> Overlaps with {clashes.map((a) => a.title).join(', ')}
          </p>
        )}
        <Field label="Location" className="sm:col-span-2">
          <input className="input" value={draft.location} onChange={(e) => set({ location: e.target.value })} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <textarea className="input" rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        <Field label="Reminder" className="sm:col-span-2">
          <ReminderSelect value={draft.reminderMinutes} onChange={(reminderMinutes) => set({ reminderMinutes })} />
        </Field>
        <div className="mt-2 flex justify-between gap-2 sm:col-span-2">
          {existing ? (
            <Button variant="ghost" className="text-rose-600" onClick={async () => { if (await deleteAppointment(existing)) onClose(); }}>
              <Trash2 className="size-4" /> Delete
            </Button>
          ) : <span />}
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!valid}>Save</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
