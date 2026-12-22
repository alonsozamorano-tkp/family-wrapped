'use client';

import { useState } from 'react';
import { canVoteFor, type Category, type OptionItem, type VoteRow } from '@fw/shared';
import { api } from '@/lib/client';
import { Avatar } from './Avatar';
import { CandidateCard } from './CandidateCard';
import { Badge, Button, cn, Notice } from './ui';

/**
 * Votar y apostar con tarjetas:
 * - Arriba, tu voto actual en una tarjeta grande (o tus votos, si se permite más de uno).
 * - Debajo, tu apuesta (quién crees que gana), que es independiente de tu voto.
 * - Abajo, las tarjetas del resto de los candidatos, cada una con "Votar" y "Apostar".
 */
export function VoteBoard({
  category,
  options,
  myVotes,
  myBet,
  meId,
  open,
  betsOpen,
  onSaved,
}: {
  category: Category;
  options: OptionItem[];
  myVotes: VoteRow[];
  myBet: number | null;
  meId: number;
  /** Pre-fiesta: se puede votar */
  open: boolean;
  /** Se puede apostar */
  betsOpen: boolean;
  onSaved: () => void;
}) {
  const [voted, setVoted] = useState<number[]>(() => myVotes.map((v) => v.optionId));
  const [bet, setBet] = useState<number | null>(myBet);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const max = category.maxVotes;

  const byId = new Map(options.map((o) => [o.id, o]));
  const mine = voted.map((id) => byId.get(id)).filter((o): o is OptionItem => !!o);
  const others = options.filter((o) => !voted.includes(o.id));
  const betOption = bet !== null ? byId.get(bet) : undefined;

  async function saveVotes(next: number[]) {
    setBusy(true);
    setError(null);
    const previous = voted;
    setVoted(next);
    try {
      if (next.length === 0) await api(`/api/categories/${category.id}/votes`, { method: 'DELETE' });
      else await api(`/api/categories/${category.id}/votes`, { body: { optionIds: next } });
      onSaved();
    } catch (e) {
      setVoted(previous);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function vote(id: number) {
    if (max === 1) return saveVotes([id]);
    if (voted.length >= max) {
      setError(`Ya usaste tus ${max} votos: quita uno de arriba para votar por otro.`);
      return;
    }
    return saveVotes([...voted, id]);
  }

  async function placeBet(id: number | null) {
    setBusy(true);
    setError(null);
    const previous = bet;
    setBet(id);
    try {
      if (id === null) await api('/api/bets', { method: 'DELETE', body: { targetKind: 'category', targetId: category.id } });
      else await api('/api/bets', { body: { targetKind: 'category', targetId: category.id, choice: id } });
    } catch (e) {
      setBet(previous);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const betBadge = (o: OptionItem) => bet === o.id && <Badge tone="red">Tu apuesta</Badge>;

  return (
    <div className="space-y-6">
      {/* Tu voto */}
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-black">{max === 1 ? 'Tu voto' : `Tus votos (${mine.length}/${max})`}</h2>
          {open && mine.length > 0 && <span className="text-xs text-white/50">Puedes cambiarlo hasta la fiesta</span>}
        </div>
        {mine.length === 0 ? (
          <div className="mt-3 rounded-[20px] border-2 border-dashed border-white/15 px-5 py-8 text-center text-sm text-white/55">
            {open ? 'Todavía no votas. Elige a tu candidato abajo.' : 'No votaste en esta categoría.'}
          </div>
        ) : (
          <div className={cn(max === 1 ? '' : 'grid grid-cols-2 gap-x-3')}>
            {mine.map((o) => (
              <CandidateCard key={o.id} option={o} big={max === 1} highlighted badges={betBadge(o)}>
                {open && (
                  <div className="flex gap-2">
                    {max > 1 && (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => saveVotes(voted.filter((x) => x !== o.id))}>
                        Quitar voto
                      </Button>
                    )}
                    {betsOpen && bet !== o.id && (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => placeBet(o.id)}>
                        Apostar
                      </Button>
                    )}
                  </div>
                )}
              </CandidateCard>
            ))}
          </div>
        )}
      </section>

      {/* Tu apuesta */}
      <section className="flex items-center gap-3 rounded-[20px] bg-[#121212] p-3.5">
        {betOption ? (
          betOption.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={betOption.imageUrl} alt="" className="h-12 w-12 shrink-0 rounded-[12px] object-cover" />
          ) : (
            <Avatar emoji={betOption.memberEmoji} color={betOption.memberColor} photo={betOption.memberPhoto} name={betOption.label} size={48} />
          )
        ) : (
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[12px] border-2 border-dashed border-[#F037A5]/50 text-xl font-black text-[#F037A5]">
            ?
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#F037A5]">Tu apuesta</p>
          <p className="truncate text-sm font-bold">
            {betOption ? `Crees que gana ${betOption.label}` : betsOpen ? '¿Quién crees que gana?' : 'No apostaste'}
          </p>
          <p className="text-xs text-white/50">
            {betsOpen ? 'Toca “Apostar” en un candidato. Si aciertas, +1 punto en la fiesta.' : 'Las apuestas se cerraron.'}
          </p>
        </div>
        {betsOpen && betOption && (
          <button type="button" disabled={busy} onClick={() => placeBet(null)} className="shrink-0 text-xs text-white/50 underline">
            Quitar
          </button>
        )}
      </section>

      {error && <Notice tone="red">{error}</Notice>}

      {/* Los demás candidatos */}
      <section>
        <h2 className="text-xl font-black">{mine.length ? 'Otros candidatos' : 'Candidatos'}</h2>
        {others.length === 0 ? (
          <p className="mt-3 text-sm text-white/50">No hay más candidatos.</p>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 pl-1">
            {others.map((o) => {
              const allowed = canVoteFor(category, o, meId);
              return (
                <CandidateCard key={o.id} option={o} badges={betBadge(o)}>
                  {category.optionKind === 'text' && o.nominationCount > 0 && (
                    <p className="text-[11px] font-semibold text-white/70">
                      {o.nominationCount} {o.nominationCount === 1 ? 'nominación' : 'nominaciones'}
                    </p>
                  )}
                  {(open || betsOpen) && (
                    <div className="mt-auto flex gap-1.5">
                      {open && (
                        <Button size="sm" className="flex-1" disabled={busy || !allowed} onClick={() => vote(o.id)} title={allowed ? '' : 'No puedes votar por ti'}>
                          {allowed ? 'Votar' : 'Eres tú'}
                        </Button>
                      )}
                      {betsOpen && bet !== o.id && (
                        <Button size="sm" variant="secondary" disabled={busy} onClick={() => placeBet(o.id)}>
                          Apostar
                        </Button>
                      )}
                    </div>
                  )}
                </CandidateCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
