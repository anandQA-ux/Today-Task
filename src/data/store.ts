/**
 * The only boundary between the app and wherever data is kept.
 * Screens never touch storage directly, so a server database can replace
 * the browser by writing another `DataStore` and changing `data/index.ts`.
 */
import type { AppData } from '../types';

export const COLLECTIONS = ['tasks', 'appointments', 'transactions', 'bills', 'accounts'] as const;
export type Collection = (typeof COLLECTIONS)[number];

/** One row-level change, matching an insert/update or delete in a database table. */
export type RecordChange =
  | { collection: Collection; action: 'upsert'; record: AppData[Collection][number] }
  | { collection: Collection; action: 'delete'; id: string }
  | { collection: 'settings'; action: 'upsert'; record: AppData['settings'] };

export interface DataStore {
  load(): Promise<{ data: AppData; warning?: string }>;
  /**
   * Persists one user action. `next` is the whole data set and `changes` lists what differs.
   * Must reject, saving nothing, if it cannot save all of it.
   */
  save(next: AppData, changes: RecordChange[]): Promise<void>;
  /** Reports changes made elsewhere. Returns a function that stops listening. */
  subscribe(onChange: (data: AppData) => void): () => void;
  /** Text of data that could not be read, if any was set aside. */
  recoveredCopy(): string | null;
}

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function diffData(before: AppData, after: AppData): RecordChange[] {
  const changes: RecordChange[] = [];
  for (const collection of COLLECTIONS) {
    const old = new Map<string, AppData[Collection][number]>(before[collection].map((r) => [r.id, r]));
    for (const record of after[collection]) {
      if (!same(old.get(record.id), record)) changes.push({ collection, action: 'upsert', record });
      old.delete(record.id);
    }
    for (const id of old.keys()) changes.push({ collection, action: 'delete', id });
  }
  if (!same(before.settings, after.settings)) changes.push({ collection: 'settings', action: 'upsert', record: after.settings });
  return changes;
}
