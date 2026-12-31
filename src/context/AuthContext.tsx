import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import App from '../App';
import { authService } from '../auth';
import type { User } from '../auth/auth';
import { openStore } from '../data';
import { AuthScreen } from '../pages/AuthScreen';
import { useConfirm } from './ConfirmContext';
import { DataProvider } from './DataContext';
import { useToast } from './ToastContext';

interface Auth {
  user: User;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<boolean>;
}
const AuthContext = createContext<Auth | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used when signed in');
  return value;
}

/** Shows the app only to a signed-in person, with that person's data. */
export function AuthGate() {
  const [user, setUser] = useState(() => authService.currentUser());
  const toast = useToast();
  const confirm = useConfirm();

  useEffect(() => authService.subscribe(() => setUser(authService.currentUser())), []);

  const userId = user?.id;
  const dataKey = user?.dataKey;
  const store = useMemo(() => (userId && dataKey ? openStore({ id: userId, dataKey, name: '', email: '' }) : null), [userId, dataKey]);

  const auth = useMemo<Auth | null>(() => {
    if (!user) return null;
    const leave = (message: string) => {
      location.hash = '#/home';
      setUser(null);
      toast(message);
    };
    return {
      user,
      async signOut() {
        if (!(await confirm({ title: 'Sign out?', message: user.email, label: 'Sign out' }))) return;
        authService.logout();
        leave('Signed out');
      },
      async deleteAccount(password) {
        const sure = await confirm({
          title: 'Delete your account?',
          message: 'Your account and all its records on this device are removed. This cannot be undone.',
          label: 'Delete account', danger: true,
        });
        if (!sure) return false;
        try {
          await authService.deleteAccount(password);
          leave('Account deleted');
          return true;
        } catch (error) {
          toast((error as Error).message, 'error');
          return false;
        }
      },
    };
  }, [user, toast, confirm]);

  if (!auth || !store) return <AuthScreen onSignedIn={setUser} />;
  return (
    <AuthContext.Provider value={auth}>
      <DataProvider key={auth.user.id} store={store}>
        <App />
      </DataProvider>
    </AuthContext.Provider>
  );
}
