'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { MemberPublic } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { ErrorBox, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { APP_NAME } from '@/lib/config';

/** Entrar: tocas tu foto, confirmas "¿De verdad eres…?" y listo (sin PIN). */
export default function LoginPage() {
  const router = useRouter();
  const { data: people, error, reload } = useApi<MemberPublic[]>('/api/members');
  const [selected, setSelected] = useState<MemberPublic | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function confirm() {
    if (!selected) return;
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/auth/login', { body: { memberId: selected.id } });
      router.replace('/inicio');
      router.refresh();
    } catch (err) {
      setMessage((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 py-10">
      <h1 className="text-center text-3xl font-black tracking-tight">
        <span className="text-[#1ED760]">{APP_NAME}</span>
      </h1>
      <p className="mb-6 mt-2 text-center text-white/60">¿Quién eres? Toca tu foto.</p>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {!people && !error && <Loading />}
      <div className="grid grid-cols-3 gap-3">
        {people?.map((p) => (
          <button
            key={p.id}
            onClick={() => {
              setSelected(p);
              setMessage(null);
            }}
            className="flex flex-col items-center gap-2 rounded-[16px] bg-white/[0.06] p-3 transition hover:bg-white/10 active:scale-95"
          >
            <Avatar emoji={p.emoji} color={p.color} photo={p.photoUrl} size={56} />
            <span className="line-clamp-1 text-sm font-bold">{p.name}</span>
          </button>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center" onClick={() => !busy && setSelected(null)}>
          <div className="anim-rise w-full max-w-md space-y-5 rounded-t-[28px] bg-[#121212] p-6 pb-10 text-center sm:rounded-[28px]" onClick={(e) => e.stopPropagation()}>
            <div className="flex flex-col items-center gap-3">
              <Avatar emoji={selected.emoji} color={selected.color} photo={selected.photoUrl} size={110} />
              <p className="text-2xl font-black leading-tight">¿De verdad eres {selected.name}?</p>
              <p className="text-sm text-white/55">Tu sesión quedará abierta en este celular hasta que la cierres.</p>
            </div>
            {message && <Notice tone="red">{message}</Notice>}
            <button
              type="button"
              disabled={busy}
              onClick={confirm}
              className="w-full rounded-[14px] bg-[#E22134] py-4 text-lg font-black text-white transition active:scale-95 disabled:opacity-50"
            >
              {busy ? 'Entrando…' : `Sí, soy ${selected.name.split(' ')[0]}`}
            </button>
            <button type="button" disabled={busy} onClick={() => setSelected(null)} className="w-full text-sm font-bold text-white/60">
              No, me equivoqué
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
