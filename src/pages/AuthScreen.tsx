import { useState, type FormEvent } from 'react';
import { CheckSquare } from 'lucide-react';
import { authService } from '../auth';
import { MIN_PASSWORD, type User } from '../auth/auth';
import { Button, Card, Field } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { useHashRoute } from '../hooks/useHashRoute';
import { Privacy } from './Privacy';

type Mode = 'login' | 'register' | 'reset';
const TITLES: Record<Mode, string> = { login: 'Sign in', register: 'Create account', reset: 'Reset password' };
const link = 'font-semibold text-indigo-600 underline dark:text-indigo-300';

export function AuthScreen({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const route = useHashRoute();
  const toast = useToast();
  const [mode, setMode] = useState<Mode>(() => (authService.hasUsers() ? 'login' : 'register'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [code, setCode] = useState('');
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  /** A recovery code waiting to be written down. */
  const [shown, setShown] = useState<{ code: string; then: () => void }>();

  const go = (next: Mode) => {
    setMode(next);
    setPassword('');
    setRepeat('');
    setCode('');
    setError('');
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode !== 'login' && password !== repeat) return setError('The two passwords do not match.');
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        const user = await authService.login(email, password, remember);
        toast('Signed in');
        onSignedIn(user);
      } else if (mode === 'register') {
        const { user, recoveryCode } = await authService.register({ name, email, password, remember });
        toast('Account created');
        setShown({ code: recoveryCode, then: () => onSignedIn(user) });
      } else {
        const next = await authService.resetPassword(email, code, password);
        toast('Password changed');
        setShown({ code: next, then: () => { setShown(undefined); go('login'); } });
      }
    } catch (failure) {
      setError((failure as Error).message);
      toast(`${TITLES[mode]} failed`, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (route === 'privacy') {
    return (
      <main className="app-frame bg-slate-50 px-4 pb-8 dark:bg-slate-950">
        <Privacy />
      </main>
    );
  }

  return (
    <main className="app-frame flex flex-col justify-center gap-5 bg-slate-50 px-6 py-10 dark:bg-slate-950">
      <p className="flex items-center justify-center gap-2 text-2xl font-bold">
        <span className="rounded-lg bg-indigo-600 p-1.5 text-white"><CheckSquare className="size-6" /></span>
        MyDay Planner
      </p>
      {shown ? (
        <Card title="Save your recovery code">
          <p className="text-sm text-slate-500">It is the only way back in if you forget your password. It will not be shown again.</p>
          <p data-testid="recovery-code" className="my-4 rounded-lg bg-slate-100 py-3 text-center font-mono text-lg font-bold tracking-wider select-all dark:bg-slate-800">{shown.code}</p>
          <Button className="w-full" onClick={shown.then}>I have saved it</Button>
        </Card>
      ) : (
        <Card>
          <h1 className="mb-4 text-lg font-semibold">{TITLES[mode]}</h1>
          <form onSubmit={submit} className="grid gap-3">
            {mode === 'register' && (
              <Field label="Name"><input className="input" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            )}
            <Field label="Email"><input className="input" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
            {mode === 'reset' && (
              <Field label="Recovery code"><input className="input font-mono" required value={code} onChange={(e) => setCode(e.target.value)} /></Field>
            )}
            <Field label={mode === 'reset' ? 'New password' : 'Password'}>
              <input className="input" type="password" required minLength={mode === 'login' ? undefined : MIN_PASSWORD}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {mode !== 'login' && (
              <Field label="Repeat password"><input className="input" type="password" required autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} /></Field>
            )}
            {mode !== 'reset' && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-indigo-600" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                Keep me signed in
              </label>
            )}
            {error && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : TITLES[mode]}</Button>
          </form>
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
            {mode === 'login' ? (
              <>
                <button type="button" className={link} onClick={() => go('register')}>Create account</button>
                <button type="button" className={link} onClick={() => go('reset')}>Forgot password?</button>
              </>
            ) : (
              <button type="button" className={link} onClick={() => go('login')}>I already have an account</button>
            )}
          </div>
        </Card>
      )}
      <p className="text-center text-xs text-slate-500">
        Your account stays on this device. <a href="#/privacy" className="underline">Privacy policy</a>
      </p>
    </main>
  );
}
