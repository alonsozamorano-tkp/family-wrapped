'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/client';
import { cn } from '../ui';

/** Secciones del admin, en el orden en que se usan: preparar → integrantes → juegos → fiesta → general. */
const GROUPS: { label: string; links: { href: string; label: string }[] }[] = [
  { label: 'Inicio', links: [{ href: '/admin', label: 'Resumen' }] },
  {
    label: 'Preguntas',
    links: [
      { href: '/admin/categorias', label: 'Premios' },
      { href: '/admin/yo', label: 'Yo' },
      { href: '/admin/numeros', label: 'Mis números' },
      { href: '/admin/musica', label: 'Música' },
      { href: '/admin/linea', label: 'Nuestro 2026' },
    ],
  },
  { label: 'Integrantes', links: [{ href: '/admin/integrantes', label: 'Integrantes' }] },
  {
    label: 'Juegos',
    links: [
      { href: '/admin/juegos', label: 'Juegos y trofeos' },
      { href: '/admin/ia', label: 'Sorpresas de Claude' },
    ],
  },
  {
    label: 'Fiesta',
    links: [
      { href: '/admin/fiesta', label: 'Control fiesta' },
      { href: '/admin/qr', label: 'QR' },
    ],
  },
  {
    label: 'General',
    links: [
      { href: '/admin/fotos', label: 'Fotos de la app' },
      { href: '/admin/registro', label: 'Registro de errores' },
      { href: '/admin/reiniciar', label: 'Reiniciar datos' },
    ],
  },
];

const isActive = (href: string, path: string) => (href === '/admin' ? path === '/admin' : path.startsWith(href));

export function AdminNav() {
  const path = usePathname();
  const router = useRouter();
  const current = GROUPS.find((g) => g.links.some((l) => isActive(l.href, path)));
  async function logout() {
    await api('/api/admin/logout', { method: 'POST' }).catch(() => {});
    router.replace('/admin/login');
    router.refresh();
  }
  return (
    <nav className="sticky top-0 z-20 border-b border-white/10 bg-black/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center gap-1 overflow-x-auto px-4 py-3 md:px-8">
        <span className="mr-3 shrink-0 font-black text-[#1ED760]">Admin</span>
        {GROUPS.map((g) => {
          const active = g.links.some((l) => isActive(l.href, path));
          return (
            <Link
              key={g.label}
              href={g.links[0]!.href}
              className={cn('shrink-0 rounded-[10px] px-3 py-1.5 text-sm font-bold', active ? 'bg-white text-black' : 'text-white/70 hover:bg-white/10')}
            >
              {g.label}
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
      {/* Sub-pestañas de la sección actual */}
      {current && current.links.length > 1 && (
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2 md:px-8">
          {current.links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                'shrink-0 rounded-[10px] px-3 py-1 text-sm font-semibold',
                isActive(l.href, path) ? 'bg-[#1ED760] text-black' : 'text-white/60 hover:bg-white/10',
              )}
            >
              {l.label}
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
}
