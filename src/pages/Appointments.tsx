import { usePages } from '../components/Pager';
import { useState } from 'react';
import { Bell, CalendarClock, MapPin, Search } from 'lucide-react';
import type { Appointment } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { dayKey, formatInstant, formatKey } from '../lib/date';
import { AppointmentForm, newAppointment } from '../components/AppointmentForm';
import { Fab, Button, Card, EmptyState, PageHeader } from '../components/ui';

export function Appointments() {
  const { data } = useData();
  const now = useNow();
  const tz = data.settings.timezone;
  const [past, setPast] = useState(false);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Appointment>();

  const q = query.trim().toLowerCase();
  const list = data.appointments
    .filter((a) => (Date.parse(a.end) <= now.getTime()) === past)
    .filter((a) => !q || `${a.title} ${a.location} ${a.notes}`.toLowerCase().includes(q))
    .sort((a, b) => (past ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));

  const { from, to, controls } = usePages(list.length, `${past}|${q}`);
  const days = new Map<string, Appointment[]>();
  for (const a of list.slice(from, to)) {
    const key = dayKey(a.start, tz);
    days.set(key, [...(days.get(key) ?? []), a]);
  }

  return (
    <>
      <PageHeader title="Appointments" subtitle={`Times shown in ${tz}`}>
      </PageHeader>
      <Fab label="New appointment" onClick={() => setEditing(newAppointment(tz, data.settings.defaultReminder))} />

      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant={past ? 'ghost' : 'primary'} aria-pressed={!past} onClick={() => setPast(false)}>Upcoming</Button>
        <Button variant={past ? 'primary' : 'ghost'} aria-pressed={past} onClick={() => setPast(true)}>Past</Button>
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 translate-y-1 text-slate-400" />
          <input className="input pl-9!" aria-label="Search appointments" placeholder="Search appointments" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      {days.size === 0 && (
        <Card><EmptyState icon={CalendarClock} message={past ? 'No past appointments.' : 'No upcoming appointments.'} /></Card>
      )}
      <div className="space-y-4">
        {[...days].map(([key, items]) => (
          <Card key={key} title={key === dayKey(now, tz) ? `Today · ${formatKey(key, 'd MMM')}` : formatKey(key)}>
            <ul className="space-y-2">
              {items.map((a) => (
                <li key={a.id}>
                  <button onClick={() => setEditing(a)} className="flex w-full flex-wrap gap-x-4 gap-y-1 rounded-xl border border-slate-200 p-3 text-left hover:border-indigo-400 dark:border-slate-800">
                    <span className="w-36 shrink-0 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                      {formatInstant(a.start, tz, 'h:mm a')} – {formatInstant(a.end, tz, 'h:mm a')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium wrap-break-word">{a.title}</span>
                      {a.location && <span className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="size-3" />{a.location}</span>}
                      {a.notes && <span className="block text-xs wrap-break-word text-slate-500">{a.notes}</span>}
                    </span>
                    {a.reminderMinutes !== null && <Bell className="size-4 text-slate-400" aria-label="Reminder set" />}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      {controls}

      {editing && <AppointmentForm appointment={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
