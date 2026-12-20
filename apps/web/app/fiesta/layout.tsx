import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// La pantalla grande solo se abre desde la sesión del admin (el PC conectado a la tele).
export default async function FiestaLayout({ children }: { children: ReactNode }) {
  if (!(await isAdmin())) redirect('/admin/login');
  return <>{children}</>;
}
