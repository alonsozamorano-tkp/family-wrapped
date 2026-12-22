'use client';

import { useState } from 'react';
import { POINTS, type GuessWhoPhone as GuessWhoPhoneData } from '@fw/shared';
import { api } from '@/lib/client';
import { Avatar } from '../Avatar';
import { Button, cn, Notice } from '../ui';

/** Celular: pistas que van llegando y la grilla de la familia para el único intento. */
export function GuessWhoPhone({ game, onGuessed }: { game: GuessWhoPhoneData; onGuessed: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = game.status === 'finished';
  const guessed = game.myGuess !== null;
  const myPick = game.candidates.find((c) => c.id === game.myGuess);

  async function send() {
    if (picked === null) return;
    const who = game.candidates.find((c) => c.id === picked);
    if (!confirm(`¿Seguro que es ${who?.name}? Tienes un solo intento.`)) return;
    setBusy(true);
    setError(null);
    try {
      await api('/api/party/game', { body: { gameId: game.gameId, choice: picked } });
      navigator.vibrate?.(80);
      onGuessed();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-center">
        <span className="fw-label rounded-[14px] px-4 py-2 text-2xl">ADIVINA QUIÉN ES</span>
      </h1>

      <ol className="space-y-2">
        {game.clues.map((c, i) => (
          <li key={i} className={cn('fw-bgmove flex items-center gap-3 rounded-[16px] p-3 font-extrabold', `fw-g${i % 4}`)}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-black text-sm">{i + 1}</span>
            <span className="leading-tight">{c}</span>
          </li>
        ))}
        {!done && game.clues.length < game.totalClues && (
          <li className="text-center text-xs text-white/40">
            Pista {game.clues.length} de {game.totalClues}: mira la tele, vienen más…
          </li>
        )}
      </ol>

      {done ? (
        <div className="space-y-3 text-center">
          {game.target && (
            <div className="flex flex-col items-center gap-2">
              <p className="text-white/60">Era…</p>
              <Avatar emoji={game.target.emoji} color={game.target.color} photo={game.target.photoUrl} size={96} />
              <p className="text-2xl font-black">{game.target.name}</p>
            </div>
          )}
          {game.myGuessCorrect ? (
            <Notice tone="green">¡Adivinaste! +{POINTS.guessWho} puntos</Notice>
          ) : game.winner ? (
            <p className="text-white/70">Adivinó {game.winner.name}</p>
          ) : (
            <p className="text-white/70">Nadie adivinó</p>
          )}
        </div>
      ) : game.isTarget ? (
        <Notice>¡Las pistas son sobre ti! No digas nada 🤫</Notice>
      ) : guessed ? (
        <div className="space-y-2 text-center">
          <p className="text-sm text-white/60">Tu intento</p>
          {myPick && (
            <div className="flex flex-col items-center gap-1 opacity-70">
              <Avatar emoji={myPick.emoji} color={myPick.color} photo={myPick.photoUrl} size={72} />
              <p className="font-black">{myPick.name}</p>
            </div>
          )}
          <p className="text-sm font-bold text-[#F037A5]">No era. ¡Mira quién adivina!</p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-center text-sm font-bold text-[#CDF564]">¿Quién es? Tienes un solo intento.</p>
          <div className="grid grid-cols-4 gap-2">
            {game.candidates.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPicked(m.id)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-[14px] p-2 text-[11px] font-bold transition active:scale-95',
                  picked === m.id ? 'fw-b-selected' : 'fw-b-secondary',
                )}
              >
                <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={44} />
                <span className="line-clamp-1">{m.name.split(' ')[0]}</span>
              </button>
            ))}
          </div>
          {error && <Notice tone="red">{error}</Notice>}
          <Button size="lg" className="w-full" disabled={picked === null || busy} onClick={send}>
            {busy ? 'Enviando…' : 'Es esta persona'}
          </Button>
        </div>
      )}
    </div>
  );
}
