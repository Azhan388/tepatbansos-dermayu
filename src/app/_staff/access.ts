import { redirect } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { requireRole } from '@/lib/auth';

export async function access(role: 'ADMIN' | 'VERIFIKATOR') {
  const user = await requireRole('ADMIN', 'VERIFIKATOR', 'MERCHANT').catch(error => {
    if (error instanceof ApiError && error.status === 401) redirect('/login');
    throw error;
  });
  if (user.role !== role) redirect(user.role === 'ADMIN' ? '/admin' : user.role === 'MERCHANT' ? '/kasir' : '/verifikator');
  return user;
}
