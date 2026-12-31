import { useEffect } from 'react';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { notify } from '../lib/notify';
import { pendingReminders } from '../lib/reminders';

const SEEN_KEY = 'myday.notified';

function readSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Checks for due reminders while the app is open. */
export function useReminders() {
  const { data } = useData();
  const toast = useToast();
  useEffect(() => {
    const check = () => {
      const seen = readSeen();
      const fresh = pendingReminders(data, Date.now()).filter((r) => !seen.includes(r.key));
      if (!fresh.length) return;
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, ...fresh.map((r) => r.key)].slice(-500)));
      } catch {
        /* reminders may repeat if storage is full */
      }
      for (const r of fresh) {
        toast(`${r.title} — ${r.body}`, 'reminder');
        if (data.settings.notificationsEnabled) void notify(r.title, r.body, r.key);
      }
    };
    check();
    const id = setInterval(check, 20_000);
    return () => clearInterval(id);
  }, [data, toast]);
}
