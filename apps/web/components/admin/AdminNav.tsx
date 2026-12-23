'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { cn } from '../ui';

const LINKS = [
  { href: '/admin', label: 'Resumen' },
  { href: '/admin/categorias', label: 'Categorías' },
  { href: '/admin/integrantes', label: 'Integrantes' },
  { href: '/admin/fotos', label: 'Fotos' },
  { href: '/admin/datos', label: 'Yo y Mis números' },
  { href: '/admin/musica', label: 'Música' },
  { href: '/admin/juegos', label: 'Juegos' },
  { href: '/admin/ia', label: '✨ Claude' },
  { href: '/admin/fiesta', label: '🎉 Control fiesta' },
  { href: '/admin/qr', label: 'QR' },
  { href: '/admin/registro', label: 'Registro' },
];

export function AdminNav() {
  const path = usePathname();
  const router = useRouter();
  async function logout() {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => {});
    router.replace('/admin/login');
    router.refresh();
  }
  return (
    <nav className="sticky top-0 z-20 border-b border-white/10 bg-black/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-4 py-3 md:px-8">
        <span className="mr-3 shrink-0 font-black text-[#1ED760]">Admin</span>
        {LINKS.map((l) => {
          const active = l.href === '/admin' ? path === '/admin' : path.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                'shrink-0 rounded-[10px] px-3 py-1.5 text-sm font-semibold',
                active ? 'bg-white text-black' : 'text-white/70 hover:bg-white/10',
              )}
            >
              {l.label}
            </Link>
          );
        })}
        <a href="/fiesta" target="_blank" className="fw-b-primary ml-auto shrink-0 rounded-[10px] px-3 py-1.5 text-sm font-extrabold">
          Abrir pantalla ↗
        </a>
        <button onClick={logout} className="shrink-0 px-2 text-sm text-white/50 hover:text-white">
          Salir
        </button>
      </div>
    </nav>
  );
}
