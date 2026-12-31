/**
 * Sign-in for this device. Screens use only `AuthService`, so a server login can
 * replace `localAuth` later without changing them.
 */
export interface User {
  id: string;
  name: string;
  email: string;
  /** Where this person's records are kept. */
  dataKey: string;
}

export interface AuthService {
  currentUser(): User | null;
  hasUsers(): boolean;
  /** Creates the account and signs in. The recovery code is shown once. */
  register(input: { name: string; email: string; password: string; remember: boolean }): Promise<{ user: User; recoveryCode: string }>;
  login(email: string, password: string, remember: boolean): Promise<User>;
  logout(): void;
  changePassword(current: string, next: string): Promise<void>;
  /** For a forgotten password. Returns the replacement recovery code. */
  resetPassword(email: string, recoveryCode: string, next: string): Promise<string>;
  /** Removes the account and everything recorded under it. */
  deleteAccount(password: string): Promise<void>;
  /** Reports a sign-out or account removal made in another tab. */
  subscribe(onChange: () => void): () => void;
}

export const MIN_PASSWORD = 8;
