import { createLocalStore } from './localStore';
import type { DataStore } from './store';
import type { User } from '../auth/auth';

/** Change this line to keep data somewhere else. */
export const openStore = (user: User): DataStore => createLocalStore(user.dataKey);
