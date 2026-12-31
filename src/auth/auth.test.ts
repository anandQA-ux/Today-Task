import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../data/localStore';
import { localAuth, USERS_KEY } from './localAuth';

const area = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (k: string) => items.get(k) ?? null,
    setItem: (k: string, v: string) => void items.set(k, v),
    removeItem: (k: string) => void items.delete(k),
  };
};
let local: ReturnType<typeof area>;
beforeEach(() => {
  local = area();
  vi.stubGlobal('localStorage', local);
  vi.stubGlobal('sessionStorage', area());
});
afterEach(() => vi.unstubAllGlobals());

const asha = { name: 'Asha', email: 'Asha@Example.com', password: 'first-password', remember: false };

describe('localAuth', () => {
  it('registers, never stores the password, and signs in again', async () => {
    const { user, recoveryCode } = await localAuth.register(asha);
    expect(user.dataKey).toBe(STORAGE_KEY);
    expect(local.items.get(USERS_KEY)).not.toContain('first-password');
    expect(local.items.get(USERS_KEY)).not.toContain(recoveryCode);
    localAuth.logout();
    expect(localAuth.currentUser()).toBeNull();
    await expect(localAuth.login('asha@example.com', 'wrong-password', false)).rejects.toThrow('incorrect');
    expect((await localAuth.login(' asha@example.com ', 'first-password', true)).name).toBe('Asha');
    expect(localAuth.currentUser()?.id).toBe(user.id);
  });

  it('gives each person separate data and refuses a duplicate email', async () => {
    await localAuth.register(asha);
    await expect(localAuth.register(asha)).rejects.toThrow('already exists');
    const { user } = await localAuth.register({ ...asha, email: 'ravi@example.com' });
    expect(user.dataKey).toBe(`${STORAGE_KEY}.${user.id}`);
  });

  it('resets a forgotten password with the recovery code only once', async () => {
    const { recoveryCode } = await localAuth.register(asha);
    await expect(localAuth.resetPassword(asha.email, 'AAAA-AAAA-AAAA', 'second-password')).rejects.toThrow('incorrect');
    await localAuth.resetPassword(asha.email, recoveryCode.toLowerCase(), 'second-password');
    await expect(localAuth.resetPassword(asha.email, recoveryCode, 'third-password')).rejects.toThrow('incorrect');
    await localAuth.login(asha.email, 'second-password', false);
  });

  it('deletes the account and its records, only with the password', async () => {
    await localAuth.register(asha);
    local.setItem(STORAGE_KEY, '{}');
    await expect(localAuth.deleteAccount('nope-nope')).rejects.toThrow('incorrect');
    await localAuth.deleteAccount('first-password');
    expect(local.items.has(STORAGE_KEY)).toBe(false);
    expect(localAuth.hasUsers()).toBe(false);
    expect(localAuth.currentUser()).toBeNull();
  });
});
