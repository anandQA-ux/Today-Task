import type { AuthService } from './auth';
import { localAuth } from './localAuth';

/** Change this line to sign in against a server instead. */
export const authService: AuthService = localAuth;
