import { useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import type { EventChangeArg, EventInput } from '@fullcalendar/core';
import { CalendarPlus, Plus } from 'lucide-react';
import type { Appointment, Task } from '../types';
import { useData } from '../context/DataContext';
import { useNow } from '../hooks/useNow';
import { dayKey, fromWall, toWall } from '../lib/date';
import { blankTask } from '../lib/tasks';
import { AppointmentForm, newAppointment } from '../components/AppointmentForm';
import { CalendarDetails, type Selection } from '../components/CalendarDetails';
import { TaskForm } from '../components/TaskForm';
import { Button, Card, PageHeader } from '../components/ui';

const LEGEND = [
  ['Appointment', 'ev-appt'],
  ['High priority', 'ev-high'],
  ['Medium', 'ev-medium'],
  ['Low', 'ev-low'],
  ['Done', 'ev-done'],
];

/*
 * FullCalendar has no built-in named timezones, so it runs in "UTC" mode and is
 * fed wall-clock strings already converted to the configured timezone.
 */
export function CalendarPage() {
  const { data, saveTask, saveAppointment } = useData();
  const now = useNow(60_000);
  const tz = data.settings.timezone;
  const [editing, setEditing] = useState<Task>();
  const [appt, setAppt] = useState<Appointment>();
  const [selected, setSelected] = useState<Selection>();

  const events: EventInput[] = [
    ...data.appointments.map((a) => ({
      id: a.id,
      title: a.title,
      start: toWall(a.start, tz),
      end: toWall(a.end, tz),
      classNames: ['ev', 'ev-appt'],
      display: 'block',
      extendedProps: { kind: 'appointment' },
    })),
    ...data.tasks
      .filter((t) => t.dueDate)
      .map((t) => ({
        id: t.id,
        title: t.status === 'done' ? `✓ ${t.title}` : t.title,
        start: t.dueTime ? `${t.dueDate}T${t.dueTime}` : t.dueDate,
        allDay: !t.dueTime,
        display: 'block',
        durationEditable: false,
        classNames: ['ev', t.status === 'done' ? 'ev-done' : `ev-${t.priority}`],
        extendedProps: { kind: 'task' },
      })),
  ];

  const move = async ({ event, revert }: EventChangeArg) => {
    const start = event.startStr.slice(0, 16);
    if (event.extendedProps.kind === 'task') {
      const task = data.tasks.find((t) => t.id === event.id);
      if (!task || !(await saveTask({ ...task, dueDate: start.slice(0, 10), dueTime: event.allDay ? '' : start.slice(11, 16), anchorDay: null }))) revert();
      return;
    }
    const a = data.appointments.find((x) => x.id === event.id);
    // Appointments always have a time, so they cannot go in the all-day row.
    if (!a || (event.allDay && start.length > 10)) return revert();
    const length = Date.parse(a.end) - Date.parse(a.start);
    // Dragging in month view keeps the clock time.
    const wall = start.length === 10 ? `${start}T${toWall(a.start, tz).slice(11)}` : start;
    const from = fromWall(wall, tz);
    const end = event.endStr.length > 10 ? fromWall(event.endStr.slice(0, 16), tz) : new Date(from.getTime() + length);
    if (!(await saveAppointment({ ...a, start: from.toISOString(), end: end.toISOString() }))) revert();
  };

  return (
    <>
      <PageHeader title="Calendar" subtitle={`Times shown in ${tz}. Drag to reschedule.`}>
        <Button variant="secondary" onClick={() => setEditing(blankTask({ dueDate: dayKey(now, tz) }))}>
          <Plus className="size-4" /> Task
        </Button>
        <Button onClick={() => setAppt(newAppointment(tz, data.settings.defaultReminder))}>
          <CalendarPlus className="size-4" /> Appointment
        </Button>
      </PageHeader>

      <div className="mb-3 flex flex-wrap gap-2 text-xs font-medium">
        {LEGEND.map(([label, className]) => (
          <span key={label} className={`legend-chip ${className}`}>{label}</span>
        ))}
      </div>

      <Card className="calendar-card overflow-hidden">
        <FullCalendar
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          timeZone="UTC"
          now={() => `${toWall(new Date(), tz)}:00Z`}
          nowIndicator
          initialView="dayGridMonth"
          headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek' }}
          buttonText={{ today: 'Today', month: 'Month', week: 'Week', day: 'Day', list: 'Agenda' }}
          firstDay={data.settings.weekStartsOn}
          height="auto"
          expandRows
          fixedWeekCount={false}
          eventTimeFormat={{ hour: 'numeric', minute: '2-digit', meridiem: 'short' }}
          slotLabelFormat={{ hour: 'numeric', meridiem: 'short' }}
          dayMaxEvents={3}
          scrollTime="08:00:00"
          events={events}
          views={{
            dayGridMonth: { dayHeaderFormat: { weekday: 'short' } },
            timeGridWeek: { dayHeaderFormat: { weekday: 'short', day: 'numeric' } },
          }}
          editable
          eventChange={move}
          dateClick={(info) =>
            setSelected({ kind: 'day', day: info.dateStr.slice(0, 10), time: info.allDay ? undefined : info.dateStr.slice(11, 16) })
          }
          eventClick={({ event }) =>
            setSelected({ kind: event.extendedProps.kind === 'task' ? 'task' : 'appointment', id: event.id })
          }
        />
      </Card>
      <p className="mt-2 text-xs text-slate-500">Click a day or an item to see its details.</p>

      {selected && (
        <CalendarDetails
          selection={selected}
          onSelect={setSelected}
          onClose={() => setSelected(undefined)}
          onEditTask={(t) => { setSelected(undefined); setEditing(t); }}
          onEditAppointment={(a) => { setSelected(undefined); setAppt(a); }}
          onAddTask={(day) => { setSelected(undefined); setEditing(blankTask({ dueDate: day })); }}
          onAddAppointment={(day, time) => {
            setSelected(undefined);
            setAppt(newAppointment(tz, data.settings.defaultReminder, `${day}T${time ?? '10:00'}`));
          }}
        />
      )}
      {editing && <TaskForm task={editing} onClose={() => setEditing(undefined)} />}
      {appt && <AppointmentForm appointment={appt} onClose={() => setAppt(undefined)} />}
    </>
  );
}
