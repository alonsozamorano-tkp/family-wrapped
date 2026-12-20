import { redirect } from 'next/navigation';
import { getSessionMember } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Root() {
  const me = await getSessionMember();
  redirect(me ? '/inicio' : '/entrar');
}
