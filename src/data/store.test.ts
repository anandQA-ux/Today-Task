import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyData } from '../lib/storage';
import { blankTask } from '../lib/tasks';
import { CORRUPT_KEY, createLocalStore, STORAGE_KEY } from './localStore';
import { diffData } from './store';

function memory(initial: Record<string, string> = {}, full = false) {
  const items = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (full) throw new Error('QuotaExceededError');
      items.set(k, v);
    },
  });
  return items;
}

const localStore = createLocalStore();
afterEach(() => vi.unstubAllGlobals());

describe('diffData', () => {
  it('lists only the records that were added, changed or removed', () => {
    const keep = blankTask({ id: 'keep' });
    const before = { ...emptyData(), tasks: [keep, blankTask({ id: 'edit' }), blankTask({ id: 'gone' })] };
    const after = { ...before, tasks: [{ ...keep }, { ...before.tasks[1], title: 'new' }], settings: { ...before.settings, userName: 'x' } };
    expect(diffData(before, after).map((c) => `${c.action} ${c.collection} ${'id' in c ? c.id : 'record' in c && 'id' in c.record ? c.record.id : ''}`.trim()))
      .toEqual(['upsert tasks edit', 'delete tasks gone', 'upsert settings']);
  });
  it('is empty when nothing differs', () => {
    expect(diffData(emptyData(), emptyData())).toEqual([]);
  });
});

describe('localStore', () => {
  it('saves and loads', async () => {
    memory();
    await localStore.save({ ...emptyData(), tasks: [blankTask({ title: 'a' })] }, []);
    expect((await localStore.load()).data.tasks[0].title).toBe('a');
  });
  it('rejects when storage is full, so success is never claimed', async () => {
    memory({}, true);
    await expect(localStore.save(emptyData(), [])).rejects.toThrow('full or blocked');
  });
  it('sets unreadable data aside instead of losing it', async () => {
    const items = memory({ [STORAGE_KEY]: '{broken' });
    expect((await localStore.load()).warning).toContain('could not be read');
    expect(items.get(CORRUPT_KEY)).toBe('{broken');
  });
});
