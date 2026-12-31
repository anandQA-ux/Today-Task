import { useState, type FormEvent } from 'react';
import { LogOut, Trash2 } from 'lucide-react';
import { authService } from '../auth';
import { MIN_PASSWORD } from '../auth/auth';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import { Button, Card, Field, Modal } from './ui';

export function AccountCard() {
  const { user, signOut, deleteAccount } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState<'password' | 'delete'>();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');

  const show = (which?: 'password' | 'delete') => {
    setOpen(which);
    setCurrent('');
    setNext('');
    setRepeat('');
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== repeat) return toast('The two passwords do not match.', 'error');
    if (!(await confirm({ title: 'Change your password?' }))) return;
    try {
      await authService.changePassword(current, next);
      toast('Password changed');
      show();
    } catch (error) {
      toast((error as Error).message, 'error');
    }
  };

  const remove = async (e: FormEvent) => {
    e.preventDefault();
    await deleteAccount(current);
  };

  const password = (label: string, value: string, set: (v: string) => void, fresh = false) => (
    <Field label={label}>
      <input className="input" type="password" required minLength={fresh ? MIN_PASSWORD : undefined}
        autoComplete={fresh ? 'new-password' : 'current-password'} value={value} onChange={(e) => set(e.target.value)} />
    </Field>
  );

  return (
    <Card title="Your account">
      <p className="text-sm font-medium wrap-break-word">{user.name}</p>
      <p className="text-sm wrap-break-word text-slate-500">{user.email}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={signOut}><LogOut className="size-4" /> Sign out</Button>
        <Button variant="secondary" onClick={() => show('password')}>Change password</Button>
        <Button variant="danger" onClick={() => show('delete')}><Trash2 className="size-4" /> Delete account</Button>
      </div>

      {open === 'password' && (
        <Modal title="Change password" onClose={() => show()}>
          <form onSubmit={changePassword} className="grid gap-3">
            {password('Current password', current, setCurrent)}
            {password('New password', next, setNext, true)}
            {password('Repeat new password', repeat, setRepeat, true)}
            <Button type="submit">Save password</Button>
          </form>
        </Modal>
      )}
      {open === 'delete' && (
        <Modal title="Delete account" onClose={() => show()}>
          <form onSubmit={remove} className="grid gap-3">
            <p className="text-sm">Export a backup first if you want to keep your records.</p>
            {password('Your password', current, setCurrent)}
            <Button type="submit" variant="danger">Delete account</Button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
