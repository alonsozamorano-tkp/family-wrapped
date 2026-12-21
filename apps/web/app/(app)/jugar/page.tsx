'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { REACTIONS, type PartyPhoneData, type PhoneRound } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Countdown } from '@/components/Countdown';
import { BackLink, cn, ErrorBox, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { formatDate, medal } from '@/lib/format';

export default function PlayPage() {
  const { data, error, reload, setData } = useApi<PartyPhoneData>('/api/party', { refresh: 2000 });

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  if (!data.unlocked) {
    return (
      <main className="space-y-6 text-center">
        <BackLink href="/inicio" />
        <p className="mt-10 text-7xl">🔒</p>
        <h1 className="text-3xl font-black">Todavía no empieza la fiesta</h1>
        <p className="capitalize text-white/60">{formatDate(data.partyAt)}</p>
        <Countdown to={data.partyAt} className="block text-3xl font-black text-[#1ed760]" />
      </main>
    );
  }

  return (
    <main className="space-y-6 pb-24">
      <ReactionBar />
      <div className="flex items-center justify-between">
        <BackLink href="/inicio" />
        <span className="rounded-full bg-[#1db954]/20 px-3 py-1 text-sm font-bold text-[#1ed760]">
          {data.me.points} pts · #{data.me.position}
        </span>
      </div>

      {data.round ? (
        <RoundView
          key={data.round.id}
          round={data.round}
          onAnswered={(choice) => setData({ ...data, round: { ...data.round!, myChoice: choice } })}
        />
      ) : (
        <div className="py-10 text-center">
          <p className="anim-float text-7xl">📺</p>
          <p className="mt-4 text-2xl font-black">Mira la pantalla</p>
          <p className="mt-1 text-sm text-white/40">Manda emojis con la barra de abajo 👇</p>
          {data.title && <p className="mt-2 text-white/60">{data.title}</p>}
        </div>
      )}

      {data.topResults && (
        <div className="space-y-2">
          {data.topResults.map((r) => (
            <div key={r.label} className="flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3">
              <span className="text-2xl">{medal(r.rank)}</span>
              <span className="flex-1 font-bold">{r.label}</span>
              <span className="text-xs text-white/60">{r.display}</span>
            </div>
          ))}
        </div>
      )}

      {data.revealed.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-white/50">Resultados revelados</h2>
          <ul className="space-y-2">
            {data.revealed.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.id}`} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm">
                  <span className="text-xl">{c.emoji}</span>
                  <span className="flex-1 font-semibold">{c.title}</span>
                  <span className="text-white/40">→</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function RoundView({ round, onAnswered }: { round: PhoneRound; onAnswered: (choice: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(choice: number) {
    if (round.status !== 'open' || round.excluded) return;
    setBusy(true);
    try {
      await api('/api/party/answer', { body: { roundId: round.id, choice } });
      onAnswered(choice);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const revealed = round.status === 'revealed';
  const hasCorrect = round.correctChoice !== null;
  const hit = revealed && hasCorrect && round.myChoice === round.correctChoice;

  return (
    <div className="space-y-4">
      <h1 className="text-center text-2xl font-black leading-tight">{round.prompt}</h1>

      {round.excluded && <Notice>🤫 Esta ronda es sobre ti. ¡No digas nada!</Notice>}
      {round.status === 'closed' && <Notice>⏱️ Respuestas cerradas. Mira la pantalla…</Notice>}
      {revealed && hasCorrect && round.myChoice !== null && (
        <Notice tone={hit ? 'green' : 'red'}>{hit ? `¡Acertaste! +${round.points} pts 🎉` : 'Esta vez no… 😅'}</Notice>
      )}
      {round.status === 'open' && !round.excluded && (
        <p className="text-center text-sm text-white/50">
          {round.myChoice !== null ? 'Respuesta enviada. Puedes cambiarla hasta que se cierre.' : 'Elige tu respuesta'}
        </p>
      )}

      <div className={cn('grid gap-2', round.choices.length > 6 ? 'grid-cols-3' : 'grid-cols-2')}>
        {round.choices.map((c) => {
          const mine = round.myChoice === c.id;
          const correct = revealed && round.correctChoice === c.id;
          return (
            <button
              key={c.id}
              disabled={busy || round.status !== 'open' || round.excluded}
              onClick={() => answer(c.id)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-2xl p-3 text-center text-xs font-bold transition active:scale-95',
                correct ? 'bg-[#1db954] text-black' : mine ? 'bg-white text-black' : 'bg-white/[0.07]',
                revealed && !correct && 'opacity-40',
              )}
            >
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover" />
              ) : (
                <Avatar emoji={c.emoji} color={c.color} name={c.label} size={44} />
              )}
              <span className="line-clamp-2">{c.label}</span>
            </button>
          );
        })}
      </div>
      {error && <Notice tone="red">{error}</Notice>}
    </div>
  );
}

/** Barra fija de emojis: cada toque sale flotando en la pantalla grande. */
function ReactionBar() {
  const [last, setLast] = useState<string | null>(null);
  const lastSent = useRef(0);
  async function send(emoji: string) {
    // Máximo ~3 por segundo por celular: suficiente para animar sin saturar el servidor.
    if (Date.now() - lastSent.current < 330) return;
    lastSent.current = Date.now();
    setLast(emoji);
    if (navigator.vibrate) navigator.vibrate(15);
    await api('/api/party/react', { body: { emoji } }).catch(() => {});
    setTimeout(() => setLast((x) => (x === emoji ? null : x)), 300);
  }
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
      <div className="mx-auto flex max-w-md justify-between">
        {REACTIONS.map((e) => (
          <button
            key={e}
            onClick={() => send(e)}
            className={cn('rounded-full p-2 text-3xl transition active:scale-125', last === e && 'scale-125 bg-white/10')}
            aria-label={`Enviar ${e}`}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
