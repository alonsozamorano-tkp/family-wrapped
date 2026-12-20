'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { Member } from '@fw/shared';
import { api } from '@/lib/client';
import { APP_NAME } from '@/lib/config';
import { Avatar } from './Avatar';

export function TopBar({ me }: { me: Member }) {
  const router = useRouter();
  async function logout() {
    if (!confirm('¿Cerrar sesión en este celular?')) return;
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/entrar');
    router.refresh();
  }
  return (
    <header className="mb-4 flex items-center justify-between">
      <Link href="/inicio" className="text-sm font-black tracking-tight text-[#1ed760]">
        {APP_NAME}
      </Link>
      <button onClick={logout} className="flex items-center gap-2 rounded-full bg-white/5 py-1 pl-1 pr-3 text-sm">
        <Avatar emoji={me.emoji} color={me.color} size={28} />
        <span className="font-semibold">{me.name}</span>
      </button>
    </header>
  );
}
