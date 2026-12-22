'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { FamilyDeckData, FamilyDeckItem } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { BetPanel } from '@/components/BetPanel';
import { BackLink, Badge, Button, cn, ErrorBox, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

export default function FamilyDeckPage() {
  const { data, error, reload } = useApi<FamilyDeckData>('/api/family');
  const [index, setIndex] = useState<number | null>(null);
  const [votes, setVotes] = useState<Record<number, number | null>>({});
  const [betsLocal, setBetsLocal] = useState<Record<number, number | null>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Al cargar, partimos en la primera pregunta sin responder.
  useEffect(() => {
    if (!data || index !== null) return;
    const first = data.items.findIndex((it) => !data.betsLocked && it.category.phase !== 'revealed' && it.myVote === null);
    setIndex(first === -1 ? 0 : first);
  }, [data, index]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data || index === null) return <Loading />;

  const items = data.items;
  if (items.length === 0) {
    return (
      <main className="space-y-4">
        <BackLink href="/inicio" />
        <p className="mt-10 text-center text-white/50">Todavía no hay preguntas. ¡Vuelve pronto!</p>
      </main>
    );
  }

  const item: FamilyDeckItem = items[Math.min(index, items.length - 1)]!;
  const c = item.category;
  const open = !data.betsLocked && c.phase !== 'revealed';
  const myVote = votes[c.id] !== undefined ? votes[c.id]! : item.myVote;
  const answered = items.filter((it) => (votes[it.category.id] !== undefined ? votes[it.category.id] : it.myVote) !== null).length;
  const memberOf = (optionId: number | null) =>
    optionId === null ? null : Number(Object.entries(item.optionByMember).find(([, o]) => o === optionId)?.[0] ?? 0) || null;
  const candidates = data.members.flatMap((m) =>
    item.optionByMember[m.id] ? [{ id: item.optionByMember[m.id]!, label: m.name, emoji: m.emoji, color: m.color, photo: m.photoUrl }] : [],
  );

  async function vote(memberId: number) {
    const optionId = item.optionByMember[memberId];
    if (!optionId || !open) return;
    setBusy(true);
    setMessage(null);
    try {
      await api(`/api/categories/${c.id}/votes`, { body: { optionIds: [optionId] } });
      setVotes((v) => ({ ...v, [c.id]: optionId }));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const go = (d: number) => {
    setMessage(null);
    setIndex((i) => Math.max(0, Math.min(items.length - 1, (i ?? 0) + d)));
  };
  const votedMember = memberOf(myVote);

  return (
    <main className="space-y-5">
      <div className="flex items-center justify-between">
        <BackLink href="/inicio" />
        <Badge tone={answered === items.length ? 'green' : 'amber'}>
          {answered}/{items.length} respondidas
        </Badge>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-fuchsia-400 transition-all" style={{ width: `${((index + 1) / items.length) * 100}%` }} />
      </div>

      <div className="rounded-3xl bg-gradient-to-b from-fuchsia-500/25 to-white/[0.03] p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-white/50">
          {index + 1} de {items.length} · ¿Quién es más probable que…?
        </p>
        <h1 className="mt-2 text-2xl font-black leading-tight">
          {c.emoji} {c.title}
        </h1>
        {c.description && <p className="mt-1 text-sm text-white/60">{c.description}</p>}

        {!open && (
          <p className="mt-3 text-sm text-white/60">{c.phase === 'revealed' ? 'Resultado revelado' : 'Empezó la fiesta: votación cerrada'}</p>
        )}

        <div className="mt-4 grid grid-cols-4 gap-2">
          {data.members.map((m) => {
            const active = votedMember === m.id;
            return (
              <button
                key={m.id}
                disabled={busy || !open || !item.optionByMember[m.id]}
                onClick={() => vote(m.id)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl p-2 text-[11px] font-semibold transition active:scale-95',
                  active ? 'bg-fuchsia-400 text-black' : 'bg-white/5',
                  !open && !active && 'opacity-40',
                )}
              >
                <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={42} />
                <span className="line-clamp-2 leading-tight">{m.name.split(' ')[0]}</span>
              </button>
            );
          })}
        </div>
        {votedMember && open && <p className="mt-3 text-center text-xs text-white/50">Voto guardado. Toca otra persona para cambiarlo.</p>}
      </div>

      <BetPanel
        key={`${c.id}`}
        targetKind="category"
        targetId={c.id}
        myBet={betsLocal[c.id] !== undefined ? betsLocal[c.id]! : item.myBet}
        onChange={(choice) => setBetsLocal((b) => ({ ...b, [c.id]: choice }))}
        locked={data.betsLocked || c.phase === 'revealed'}
        candidates={candidates}
        title="¿Quién crees que ganará esta?"
        compact
      />

      {message && <Notice tone="red">{message}</Notice>}

      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" disabled={index === 0} onClick={() => go(-1)}>
          ← Anterior
        </Button>
        {index < items.length - 1 ? (
          <Button className="flex-1 !bg-fuchsia-400" onClick={() => go(1)}>
            Siguiente →
          </Button>
        ) : (
          <Link href="/inicio" className="flex flex-1 items-center justify-center fw-b-primary rounded-[14px] px-5 py-3 text-sm font-extrabold">
            Terminar ✓
          </Link>
        )}
      </div>

      <Link href={`/c/${c.id}`} className="block text-center text-xs text-white/40 underline">
        Ver comentarios de esta pregunta
      </Link>
    </main>
  );
}
