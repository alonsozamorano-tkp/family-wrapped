import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { TopBar } from '@/components/TopBar';
import { getSessionMember } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await getSessionMember();
  if (!me) redirect('/entrar');
  return (
    <div className="relative z-10 mx-auto min-h-dvh max-w-md px-4 pb-24 pt-4">
      <TopBar me={me} />
      {children}
    </div>
  );
}
