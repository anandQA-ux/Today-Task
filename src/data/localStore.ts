/** Keeps everything in this browser's localStorage. */
import { emptyData, parseData } from '../lib/storage';
import type { DataStore } from './store';

export const STORAGE_KEY = 'myday.data.v1';
export const CORRUPT_KEY = 'myday.data.corrupt';
const UNAVAILABLE = 'Browser storage is unavailable, so changes will not be saved.';

export function createLocalStore(key = STORAGE_KEY): DataStore {
  const corruptKey = CORRUPT_KEY + key.slice(STORAGE_KEY.length);
  return {
    async load() {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(key);
        if (raw !== null) return { data: parseData(raw) };
        const data = emptyData();
        localStorage.setItem(key, JSON.stringify(data));
        return { data };
      } catch {
        if (raw === null) return { data: emptyData(), warning: UNAVAILABLE };
        try {
          localStorage.setItem(corruptKey, raw);
        } catch {
          /* storage full: nothing more we can do */
        }
        return { data: emptyData(), warning: 'Saved data could not be read. A copy was kept; see Settings.' };
      }
    },

    // A browser stores one document, so the list of changes is not needed here.
    async save(next) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        throw new Error('Browser storage is full or blocked. Export a backup now.');
      }
    },

    subscribe(onChange) {
      // Keeps several open tabs in step.
      const listener = (e: StorageEvent) => {
        if (e.key !== key || !e.newValue) return;
        try {
          onChange(parseData(e.newValue));
        } catch {
          /* ignore an unreadable write from elsewhere */
        }
      };
      window.addEventListener('storage', listener);
      return () => window.removeEventListener('storage', listener);
    },

    recoveredCopy() {
      try {
        return localStorage.getItem(corruptKey);
      } catch {
        return null;
      }
    },
  };
}
