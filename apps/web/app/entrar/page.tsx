'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { MemberPublic } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Button, ErrorBox, Input, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { APP_NAME } from '@/lib/config';

export default function LoginPage() {
  const router = useRouter();
  const { data: people, error, reload } = useApi<MemberPublic[]>('/api/members');
  const [selected, setSelected] = useState<MemberPublic | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const creating = selected && !selected.hasPin;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    if (creating && pin !== confirmPin) {
      setMessage('Los PIN no coinciden');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/auth/login', { body: { memberId: selected.id, pin } });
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
        <span className="text-[#1ed760]">{APP_NAME}</span>
      </h1>

      {!selected ? (
        <>
          <p className="mb-6 mt-2 text-center text-white/60">¿Quién eres?</p>
          {error && <ErrorBox message={error} onRetry={reload} />}
          {!people && !error && <Loading />}
          <div className="grid grid-cols-3 gap-3">
            {people?.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setSelected(p);
                  setPin('');
                  setConfirmPin('');
                  setMessage(null);
                }}
                className="flex flex-col items-center gap-2 rounded-2xl bg-white/[0.06] p-3 transition hover:bg-white/10 active:scale-95"
              >
                <Avatar emoji={p.emoji} color={p.color} photo={p.photoUrl} size={56} />
                <span className="line-clamp-1 text-sm font-bold">{p.name}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div className="flex flex-col items-center gap-3">
            <Avatar emoji={selected.emoji} color={selected.color} photo={selected.photoUrl} size={88} />
            <p className="text-xl font-extrabold">Hola, {selected.name}</p>
            <p className="text-center text-sm text-white/60">
              {creating
                ? 'Es tu primera vez: inventa un PIN de 4 a 6 números. Lo usarás para entrar desde cualquier celular.'
                : 'Escribe tu PIN'}
            </p>
          </div>
          <Input
            autoFocus
            type="password"
            inputMode="numeric"
            autoComplete={creating ? 'new-password' : 'current-password'}
            pattern="\d*"
            maxLength={6}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="PIN"
            className="text-center text-2xl tracking-[0.6em]"
          />
          {creating && (
            <Input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              pattern="\d*"
              maxLength={6}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              placeholder="Repite tu PIN"
              className="text-center text-2xl tracking-[0.6em]"
            />
          )}
          {message && <Notice tone="red">{message}</Notice>}
          <Button type="submit" size="lg" className="w-full" disabled={busy || pin.length < 4}>
            {busy ? 'Entrando…' : creating ? 'Crear PIN y entrar' : 'Entrar'}
          </Button>
          <button type="button" onClick={() => setSelected(null)} className="w-full text-sm text-white/50">
            No soy {selected.name}
          </button>
          {!creating && (
            <p className="text-center text-xs text-white/40">¿Olvidaste tu PIN? Pídele al admin que lo resetee.</p>
          )}
        </form>
      )}
    </main>
  );
}
