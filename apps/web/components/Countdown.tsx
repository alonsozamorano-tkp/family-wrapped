'use client';

import { useEffect, useState } from 'react';

export function Countdown({ to, className }: { to: string | null; className?: string }) {
  // Arranca en null para que el HTML del servidor y el del navegador coincidan.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!to || now === null) return null;

  const diff = new Date(to).getTime() - now;
  if (diff <= 0) return <span className={className}>¡Es hoy! Esperando que el admin la abra…</span>;

  const s = Math.floor(diff / 1000);
  const parts = [
    { v: Math.floor(s / 86400), l: 'd' },
    { v: Math.floor((s % 86400) / 3600), l: 'h' },
    { v: Math.floor((s % 3600) / 60), l: 'm' },
    { v: s % 60, l: 's' },
  ];
  return (
    <span className={className}>
      {parts.map((p) => (
        <span key={p.l} className="mr-2 tabular-nums">
          {String(p.v).padStart(2, '0')}
          <span className="opacity-60">{p.l}</span>
        </span>
      ))}
    </span>
  );
}
