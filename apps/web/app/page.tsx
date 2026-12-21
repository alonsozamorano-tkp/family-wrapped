import { redirect } from 'next/navigation';
import { state } from '@fw/db';
import { getSessionMember } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Root() {
  const me = await getSessionMember();
  if (!me) redirect('/entrar');
  // Durante la fiesta, abrir la app lleva directo a la sala.
  const s = await state.get().catch(() => null);
  redirect(s?.partyUnlocked ? '/jugar' : '/inicio');
}
