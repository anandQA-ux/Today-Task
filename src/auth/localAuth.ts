/**
 * Accounts kept in this browser. Passwords are never stored, only a salted PBKDF2 hash.
 * This keeps other people out of the app; it does not encrypt the records themselves.
 */
import { CORRUPT_KEY, STORAGE_KEY } from '../data/localStore';
import { MIN_PASSWORD, type AuthService, type User } from './auth';

export const USERS_KEY = 'myday.users';
export const SESSION_KEY = 'myday.session';
const ITERATIONS = 600_000;

interface Secret {
  salt: string;
  hash: string;
}
interface StoredUser extends User {
  password: Secret;
  recovery: Secret;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));

async function derive(value: string, salt: string) {
  if (!globalThis.crypto?.subtle) throw new Error('Sign-in needs a secure page. Open the app from the file or an https address.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: ITERATIONS }, key, 256);
  return hex(new Uint8Array(bits));
}
async function secret(value: string): Promise<Secret> {
  const salt = hex(random(16));
  return { salt, hash: await derive(value, salt) };
}
const matches = async (value: string, stored: Secret) => (await derive(value, stored.salt)) === stored.hash;

// 32 characters without the look-alikes 0/O and 1/I.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(random(12), (b) => ALPHABET[b % 32]).join('').replace(/(.{4})(?=.)/g, '$1-');
const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const cleanEmail = (email: string) => email.trim().toLowerCase();

/** Throws rather than returning an empty list for unreadable data, which would let it be overwritten. */
function users(): StoredUser[] {
  const raw = localStorage.getItem(USERS_KEY);
  if (raw === null) return [];
  const list: unknown = JSON.parse(raw);
  if (!Array.isArray(list)) throw new Error('The saved accounts could not be read.');
  return list as StoredUser[];
}
const store = (list: StoredUser[]) => localStorage.setItem(USERS_KEY, JSON.stringify(list));
const publicUser = ({ id, name, email, dataKey }: StoredUser): User => ({ id, name, email, dataKey });

const sessionId = () => sessionStorage.getItem(SESSION_KEY) ?? localStorage.getItem(SESSION_KEY);
function signIn(id: string, remember: boolean) {
  signOut();
  (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, id);
}
function signOut() {
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
}

function checkPassword(password: string) {
  if (password.length < MIN_PASSWORD) throw new Error(`Use at least ${MIN_PASSWORD} characters for the password.`);
}
function signedIn() {
  const list = users();
  const user = list.find((u) => u.id === sessionId());
  if (!user) throw new Error('Please sign in again.');
  return { list, user };
}

export const localAuth: AuthService = {
  currentUser() {
    try {
      const user = users().find((u) => u.id === sessionId());
      return user ? publicUser(user) : null;
    } catch {
      return null;
    }
  },

  hasUsers() {
    try {
      return users().length > 0;
    } catch {
      return true;
    }
  },

  async register({ name, email, password, remember }) {
    const address = cleanEmail(email);
    if (!name.trim()) throw new Error('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(address)) throw new Error('Enter a valid email address.');
    checkPassword(password);
    const taken = () => users().some((u) => u.email === address);
    const exists = 'An account with this email already exists. Sign in instead.';
    if (taken()) throw new Error(exists);
    const recoveryCode = newCode();
    const [hashed, recovery] = await Promise.all([secret(password), secret(cleanCode(recoveryCode))]);
    if (taken()) throw new Error(exists);
    const list = users();
    const id = hex(random(12));
    // The first account takes over whatever was recorded before sign-in existed.
    const dataKey = list.length === 0 ? STORAGE_KEY : `${STORAGE_KEY}.${id}`;
    const user: StoredUser = { id, name: name.trim(), email: address, dataKey, password: hashed, recovery };
    store([...list, user]);
    signIn(id, remember);
    return { user: publicUser(user), recoveryCode };
  },

  async login(email, password, remember) {
    const user = users().find((u) => u.email === cleanEmail(email));
    if (!user || !(await matches(password, user.password))) throw new Error('Email or password is incorrect.');
    signIn(user.id, remember);
    return publicUser(user);
  },

  logout: signOut,

  async changePassword(current, next) {
    checkPassword(next);
    const { user } = signedIn();
    if (!(await matches(current, user.password))) throw new Error('Current password is incorrect.');
    const password = await secret(next);
    store(users().map((u) => (u.id === user.id ? { ...u, password } : u)));
  },

  async resetPassword(email, recoveryCode, next) {
    checkPassword(next);
    const user = users().find((u) => u.email === cleanEmail(email));
    if (!user || !(await matches(cleanCode(recoveryCode), user.recovery))) throw new Error('Email or recovery code is incorrect.');
    const code = newCode();
    const [password, recovery] = await Promise.all([secret(next), secret(cleanCode(code))]);
    store(users().map((u) => (u.id === user.id ? { ...u, password, recovery } : u)));
    return code;
  },

  async deleteAccount(password) {
    const { user } = signedIn();
    if (!(await matches(password, user.password))) throw new Error('Password is incorrect.');
    store(users().filter((u) => u.id !== user.id));
    localStorage.removeItem(user.dataKey);
    localStorage.removeItem(CORRUPT_KEY + user.dataKey.slice(STORAGE_KEY.length));
    signOut();
  },

  subscribe(onChange) {
    const listener = (e: StorageEvent) => (e.key === USERS_KEY || e.key === SESSION_KEY) && onChange();
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  },
};
