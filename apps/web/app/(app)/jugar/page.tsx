'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { POINTS, type FinalRow, type PartyPhoneData, type PhoneRound } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Countdown } from '@/components/Countdown';
import { GuessWhoPhone } from '@/components/games/GuessWhoPhone';
import { PartyBackground } from '@/components/PartyBackground';
import { cn, ErrorBox, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { formatDate, medal } from '@/lib/format';

/** Mantiene la pantalla del celular encendida mientras está en la fiesta (si el navegador lo permite). */
function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: { release: () => Promise<void> } | null = null;
    const request = async () => {
      try {
        lock = await (navigator as unknown as { wakeLock: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen');
      } catch {
        /* sin permiso o batería baja: no pasa nada */
      }
    };
    void request();
    const onVisible = () => document.visibilityState === 'visible' && void request();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}

export default function PlayPage() {
  // Pulso liviano cada 2 s; los datos completos solo cuando algo cambia (y cada 20 s por si acaso)
  const pulse = useApi<{ open: boolean; key: string }>('/api/party/pulse', { refresh: 2000 });
  const { data, error, reload, setData } = useApi<PartyPhoneData>('/api/party', { refresh: 20000 });
  const lastKey = useRef<string | null>(null);
  const pulseKey = pulse.data?.key ?? null;
  useEffect(() => {
    if (!pulseKey) return;
    if (lastKey.current !== null && lastKey.current !== pulseKey) void reload();
    lastKey.current = pulseKey;
  }, [pulseKey, reload]);
  const [offline, setOffline] = useState(false);
  const seenRound = useRef<number | null>(null);

  useWakeLock(!!data?.unlocked);

  // Estado de conexión: si se cae, mostramos "Reconectando…" y seguimos intentando solos.
  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Al volver a la sala, olvidamos que la persona había salido a mirar el inicio.
  useEffect(() => {
    sessionStorage.removeItem('fw_left_party');
  }, []);

  // Vibra cuando aparece una ronda nueva para responder.
  const round = data?.unlocked ? data.round : null;
  useEffect(() => {
    if (!round || round.status !== 'open' || round.excluded) return;
    if (seenRound.current !== null && seenRound.current !== round.id && round.myChoice === null) navigator.vibrate?.([120, 60, 120]);
    seenRound.current = round.id;
  }, [round]);

  if (error && !data) {
    return (
      <div className="space-y-4">
        <Reconnecting />
        <ErrorBox message={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return <Loading />;

  if (!data.unlocked) {
    return (
      <main className="space-y-6 text-center">
        <PartyBackground behind />
        <Link href="/inicio" className="text-sm font-semibold text-white/60">
          ← Volver
        </Link>
        <p className="mt-10 text-7xl">🔒</p>
        <h1 className="text-3xl font-black">Todavía no empieza la fiesta</h1>
        <p className="capitalize text-white/60">{formatDate(data.partyAt)}</p>
        <Countdown to={data.partyAt} className="block text-3xl font-black text-[#1ED760]" />
        <p className="text-sm text-white/40">Deja esta pantalla abierta: entrarás solo cuando empiece.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <PartyBackground behind />
      {(offline || error) && <Reconnecting />}

      <div className="flex items-center justify-between">
        <Link href="/inicio" onClick={() => sessionStorage.setItem('fw_left_party', '1')} className="text-sm font-semibold text-white/60">
          ← Inicio
        </Link>
        <span className="flex items-center gap-2 rounded-full bg-[#1ED760]/20 px-3 py-1 text-sm font-bold text-[#1ED760]">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#1ED760]" />
          {data.me.points} pts · #{data.me.position}
        </span>
      </div>

      {data.achievement && (
        <div className="anim-pop fw-anim-border-todo rounded-[22px] p-[3px]">
          <div className="flex items-center gap-3 rounded-[19px] bg-black p-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F5C542] text-3xl font-black text-black">{data.achievement.icon}</span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#CDF564]">¡Logro desbloqueado!</p>
              <p className="text-xl font-black leading-tight">{data.achievement.title}</p>
              <p className="text-sm text-white/60">{data.achievement.description}</p>
            </div>
          </div>
        </div>
      )}

      {data.final ? (
        <FinalCard row={data.final} total={data.me.total} />
      ) : data.game ? (
        // Un componente por tipo de juego (ver components/games).
        data.game.kind === 'guess_who' ? <GuessWhoPhone key={data.game.gameId} game={data.game} onGuessed={reload} /> : null
      ) : data.round ? (
        <RoundView
          key={data.round.id}
          round={data.round}
          onAnswered={(choice) => setData({ ...data, round: { ...data.round!, myChoice: choice } })}
        />
      ) : (
        <div className="py-10 text-center">
          <p className="anim-float text-7xl">📺</p>
          <p className="mt-4 text-2xl font-black">Mira la pantalla</p>
          {data.title && <p className="mt-2 text-white/60">{data.title}</p>}
          <p className="mt-6 text-xs text-white/30">Deja esta pantalla abierta: las preguntas aparecerán aquí solas.</p>
        </div>
      )}

      {data.topResults && !data.final && (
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
                <Link href={`/c/${c.id}`} onClick={() => sessionStorage.setItem('fw_left_party', '1')} className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm">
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

function Reconnecting() {
  return (
    <div className="sticky top-2 z-20 flex items-center justify-center gap-2 rounded-full bg-amber-400/20 px-4 py-2 text-sm font-bold text-amber-200">
      <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-200/30 border-t-amber-200" />
      Reconectando… no cierres la app
    </div>
  );
}

function FinalCard({ row, total }: { row: FinalRow; total: number }) {
  const stats: [string, string, number][] = [
    ['🏆', 'Categorías ganadas', row.wins],
    ['🎯', 'Apuestas ganadas', row.betsWon],
    ['❌', 'Apuestas perdidas', row.betsLost],
    ['🦅', 'Nominaciones ganadoras', row.nominationsWon],
    ['🐑', 'Votos por el ganador', row.votesWithWinner],
    ['🎮', 'Puntos de juegos', row.games],
    ['📣', 'Nominaciones hechas', row.nominations],
    ['🏆', 'Trofeos', row.trophies],
  ];
  return (
    <div className="space-y-4">
      <div className={cn('rounded-3xl p-6 text-center', row.rank === 1 ? 'bg-party text-black' : 'bg-white/[0.07]')}>
        <p className="text-sm font-bold uppercase tracking-widest opacity-70">🏁 ¡Terminó la fiesta!</p>
        <div className="mt-3 flex justify-center">
          <Avatar emoji={row.emoji} color={row.color} photo={row.photoUrl} size={88} />
        </div>
        <p className="mt-3 text-5xl font-black">{medal(row.rank)}</p>
        <p className="mt-1 text-lg font-bold">
          Lugar {row.rank} de {total} · {row.total} pts
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {stats.map(([e, label, v]) => (
          <div key={label} className="rounded-2xl bg-white/[0.06] p-3">
            <p className="text-2xl font-black">
              {e} {v}
            </p>
            <p className="text-xs text-white/60">{label}</p>
          </div>
        ))}
      </div>
      <p className="text-center text-sm text-white/50">Mira la tabla completa en la pantalla 📺</p>
    </div>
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
  const isNumber = round.answerType === 'number';
  const hit = revealed && hasCorrect && round.myChoice === round.correctChoice;
  const [numText, setNumText] = useState(round.myChoice !== null && isNumber ? String(round.myChoice) : '');

  return (
    <div className="space-y-4">
      {round.kind === 'ai' && (
        <p className="mx-auto w-fit rounded-full bg-party px-4 py-1 text-sm font-black uppercase text-black">✨ {round.aiName ?? 'Sorpresa'}</p>
      )}
      <h1 className="text-center text-2xl font-black leading-tight">{round.prompt}</h1>

      {round.excluded && <Notice>🤫 Esta ronda es sobre ti. ¡No digas nada!</Notice>}
      {round.status === 'closed' && <Notice>⏱️ Respuestas cerradas. Mira la pantalla…</Notice>}
      {revealed && hasCorrect && round.myChoice !== null && !isNumber && (
        <Notice tone={hit ? 'green' : 'red'}>{hit ? `¡Acertaste! +${round.kind === 'ai' ? POINTS.surprise : round.points * POINTS.round} pts 🎉` : 'Esta vez no… 😅'}</Notice>
      )}
      {revealed && isNumber && round.correctChoice !== null && (
        <Notice tone={hit ? 'green' : 'red'}>
          La respuesta era <b>{round.correctChoice}</b>
          {round.myChoice !== null ? ` · tú dijiste ${round.myChoice}. ${hit ? '¡Exacto! 🎯' : 'Gana quien estuvo más cerca: mira la pantalla.'}` : ''}
        </Notice>
      )}
      {revealed && round.explanation && <p className="text-center text-sm italic text-white/60">💡 {round.explanation}</p>}
      {round.status === 'open' && !round.excluded && (
        <p className="text-center text-sm text-white/50">
          {round.myChoice !== null ? 'Respuesta enviada. Puedes cambiarla hasta que se cierre.' : 'Elige tu respuesta'}
        </p>
      )}

      {isNumber && !revealed && (
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const n = Number(numText.replace(/[^\d-]/g, ''));
            if (numText.trim() !== '' && Number.isFinite(n)) void answer(Math.round(n));
          }}
        >
          <input
            inputMode="numeric"
            value={numText}
            disabled={busy || round.status !== 'open' || round.excluded}
            onChange={(e) => setNumText(e.target.value)}
            placeholder="Tu respuesta"
            className="w-full rounded-xl bg-white/10 px-4 py-4 text-center text-3xl font-black text-white outline-none ring-[#1ED760] focus:ring-2"
          />
          <button
            type="submit"
            disabled={busy || round.status !== 'open' || round.excluded || numText.trim() === ''}
            className="rounded-xl bg-[#1ED760] px-5 font-black text-black disabled:opacity-40"
          >
            {round.myChoice !== null ? 'Cambiar' : 'Enviar'}
          </button>
        </form>
      )}

      {!isNumber && (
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
                correct ? 'bg-[#1ED760] text-black' : mine ? 'bg-white text-black' : 'bg-white/[0.07]',
                revealed && !correct && 'opacity-40',
              )}
            >
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imageUrl} alt="" className="h-11 w-11 rounded-full object-cover" />
              ) : (
                <Avatar emoji={c.emoji} color={c.color} name={c.label} size={44} />
              )}
              <span className="line-clamp-2">{c.label}</span>
            </button>
          );
        })}
      </div>
      )}
      {error && <Notice tone="red">{error}</Notice>}
    </div>
  );
}
