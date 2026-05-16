import { api } from './client';
import type { AuthUser, UserRole } from '@/store/auth';

export async function login(args: {
  email: string;
  password: string;
  expectedRole?: UserRole;
}): Promise<{ token: string; user: AuthUser }> {
  const res = await api.post<{ data: { token: string; user: AuthUser } }>('/auth/login', args);
  return res.data;
}
