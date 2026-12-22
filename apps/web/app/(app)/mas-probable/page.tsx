'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { FamilyDeckData, FamilyDeckItem } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { BetTag, TicketIcon } from '@/components/BetStrip';
import { MemberBetGrid } from '@/components/MemberBetGrid';
import { BackLink, Badge, Button, cn, ErrorBox, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

export default function FamilyDeckPage() {
  const { data, error, reload } = useApi<FamilyDeckData>('/api/family');
  const [index, setIndex] = useState<number | null>(null);
  const [votes, setVotes] = useState<Record<number, number | null>>({});
  const [betsLocal, setBetsLocal] = useState<Record<number, number | null>>({});
  const [mode, setMode] = useState<'vote' | 'bet'>('vote');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // Primero las preguntas sin votar y al final las ya votadas (según lo que había al cargar).
  const items = useMemo(
    () => (data ? [...data.items.filter((it) => it.myVote === null), ...data.items.filter((it) => it.myVote !== null)] : []),
    [data],
  );

  // Al cargar, partimos en la primera pregunta sin responder (la primera de la lista).
  useEffect(() => {
    if (!data || index !== null) return;
    setIndex(0);
  }, [data, index]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data || index === null) return <Loading />;

  if (items.length === 0) {
    return (
      <main className="space-y-4">
        <BackLink href="/premios" />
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
  const myBetOption = betsLocal[c.id] !== undefined ? betsLocal[c.id]! : item.myBet;
  const betMember = memberOf(myBetOption);
  const betPerson = data.members.find((m) => m.id === betMember);
  const betsOpen = !data.betsLocked && c.phase !== 'revealed';

  async function placeBet(memberId: number | null) {
    const optionId = memberId === null ? null : (item.optionByMember[memberId] ?? null);
    setBusy(true);
    setMessage(null);
    try {
      if (optionId === null) await api('/api/bets', { method: 'DELETE', body: { targetKind: 'category', targetId: c.id } });
      else await api('/api/bets', { body: { targetKind: 'category', targetId: c.id, choice: optionId } });
      setBetsLocal((b) => ({ ...b, [c.id]: optionId }));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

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
        <BackLink href="/premios" />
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
        <h1 className="mt-2 flex items-start justify-between gap-2 text-2xl font-black leading-tight">
          <span>{c.title}</span>
          {betPerson && <BetTag />}
        </h1>
        {c.description && <p className="mt-1 text-sm text-white/60">{c.description}</p>}

        {!open && (
          <p className="mt-3 text-sm text-white/60">{c.phase === 'revealed' ? 'Resultado revelado' : 'Empezó la fiesta: votación cerrada'}</p>
        )}

        {betsOpen && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-[14px] bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setMode('vote')}
              className={cn('rounded-[10px] py-2 text-sm font-extrabold transition', mode === 'vote' ? 'bg-[#1ED760] text-black' : 'text-white/60')}
            >
              Votar
            </button>
            <button
              type="button"
              onClick={() => setMode('bet')}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-[10px] py-2 text-sm font-extrabold transition',
                mode === 'bet' ? 'bg-[#F037A5] text-black' : 'text-white/60',
              )}
            >
              <TicketIcon /> Apostar
            </button>
          </div>
        )}

        {mode === 'bet' && betsOpen ? (
          <div className="mt-4 space-y-3">
            <p className="text-sm font-bold text-[#F037A5]">¿Quién crees que va a ganar esta? (no es tu voto)</p>
            <MemberBetGrid members={data.members} bet={betMember} busy={busy} onBet={placeBet} canPick={(id) => !!item.optionByMember[id]} />
          </div>
        ) : (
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
        )}
        {mode === 'vote' && votedMember && open && <p className="mt-3 text-center text-xs text-white/50">Voto guardado. Toca otra persona para cambiarlo.</p>}
        {(betPerson || betsOpen) && (
          <div className="mt-4 flex items-center gap-2 rounded-[12px] bg-black/40 p-2.5 text-sm">
            <TicketIcon className="h-4 w-4 text-[#F037A5]" />
            {betPerson ? (
              <span className="min-w-0 flex-1 truncate">
                Apostaste por <b>{betPerson.name}</b>
              </span>
            ) : (
              <span className="flex-1 text-white/60">Todavía no apuestas aquí</span>
            )}
            {betPerson && betsOpen && (
              <button type="button" disabled={busy} onClick={() => placeBet(null)} className="text-xs text-white/50 underline">
                Quitar
              </button>
            )}
          </div>
        )}
      </div>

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
          <Link href="/premios" className="flex flex-1 items-center justify-center fw-b-primary rounded-[14px] px-5 py-3 text-sm font-extrabold">
            Terminar ✓
          </Link>
        )}
      </div>

    </main>
  );
}
