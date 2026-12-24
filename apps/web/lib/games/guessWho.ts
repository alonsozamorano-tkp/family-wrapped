import { partyGames, profile, type GameGuess, type PartyGame } from '@fw/db';
import { POINTS, type GuessWhoPhone, type GuessWhoPlan, type GuessWhoTv, type Member } from '@fw/shared';
import { ApiError } from '../api';
import { evaluateGameAchievements } from '../achievements';
import { getTest } from '../testMode';
import type { GameContext, GameDefinition } from './types';

/** Condiciones: al menos MIN_PLAYERS personas con MIN_FACTS datos "sobre mí" completos. */
export const MIN_PLAYERS = 5;
export const MIN_FACTS = 6;
export const MAX_CLUES = 10;

interface State {
  targetId: number;
  clues: string[];
  /** cuántas pistas se ven (empieza en 1) */
  shown: number;
  /** en qué pista se adivinó (para mostrarlo al final) */
  winnerClue: number | null;
  /** partida de prueba: el tester puede adivinar aunque sea sobre él */
  testMode?: boolean;
  /** si la preparó Claude (para devolverla a la cola al terminar una prueba) */
  plan?: GuessWhoPlan;
}

const shuffle = <T,>(a: T[]) => {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Texto de la respuesta para la pista (las fechas como "14 de marzo"). */
function answerText(a: { kind: string; valueNum: number | null; valueText: string }) {
  if (a.kind === 'number') return a.valueNum != null ? String(a.valueNum) : '';
  if (a.kind === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a.valueText);
    if (m) return `${Number(m[3])} de ${MONTHS[Number(m[2]) - 1] ?? ''}`;
  }
  return a.valueText;
}

async function qualifying() {
  const counts = await profile.clueCounts();
  return counts.filter((c) => c.n >= MIN_FACTS).map((c) => c.memberId);
}

export const guessWho: GameDefinition<State> = {
  kind: 'guess_who',
  name: 'Adivina quién es',
  description: `Aparecen hasta ${MAX_CLUES} pistas sobre alguien de la familia, de a una. Cada uno tiene un solo intento desde su celular; el primero que acierta gana.`,
  points: POINTS.guessWho,

  async availability() {
    const ok = (await qualifying()).length;
    // En modo prueba basta 1 persona con datos suficientes.
    if ((await getTest()).active && ok >= 1) return { available: true, reason: `Modo prueba: ${ok} persona(s) con ${MIN_FACTS}+ datos` };
    if (ok >= MIN_PLAYERS) return { available: true, reason: `${ok} personas tienen ${MIN_FACTS}+ datos con pista (Yo y Mis números)` };
    return {
      available: false,
      reason: `Faltan ${MIN_PLAYERS - ok} persona(s) con al menos ${MIN_FACTS} datos con pista en Yo y Mis números (hay ${ok} de ${MIN_PLAYERS}).`,
    };
  },

  async start(ctx, opts) {
    // Preparado por Claude: él eligió a quién y qué pistas (de la más difícil a la más fácil)
    const plan = opts?.plan;
    if (plan) {
      if (!ctx.byId.has(plan.targetId)) throw new ApiError(400, 'La persona de este "Adivina quién es" ya no está');
      const clues = plan.clues.map((c) => c.trim()).filter(Boolean).slice(0, MAX_CLUES);
      if (!clues.length) throw new ApiError(400, 'Este "Adivina quién es" no tiene pistas');
      return { targetId: plan.targetId, clues, shown: 1, winnerClue: null, testMode: (await getTest()).active, plan };
    }
    const pool = await qualifying();
    if (!(await this.availability()).available) throw new ApiError(400, (await this.availability()).reason);
    // Preferimos a alguien que todavía no haya salido en otra partida.
    const used = new Set(
      (await partyGames.list())
        .filter((g) => g.kind === 'guess_who')
        .map((g) => Number((g.state as Partial<State>).targetId)),
    );
    const fresh = pool.filter((id) => !used.has(id));
    const candidates = fresh.length ? fresh : pool;
    const targetId = candidates[Math.floor(Math.random() * candidates.length)]!;

    const clues = shuffle(await profile.cluesOf(targetId))
      .map((a) => {
        const text = answerText(a);
        return text ? a.clue.replace('{}', text) : null;
      })
      .filter((c): c is string => !!c)
      .slice(0, MAX_CLUES);
    return { targetId, clues, shown: 1, winnerClue: null, testMode: (await getTest()).active };
  },

  title: () => 'Adivina quién es',

  control(game, guesses, ctx) {
    const s = game.state;
    const target = ctx.byId.get(s.targetId);
    const actions: { key: string; label: string; primary?: boolean }[] = [];
    if (game.status === 'playing') {
      if (s.shown < s.clues.length) actions.push({ key: 'next', label: `Siguiente pista (${s.shown + 1}/${s.clues.length})`, primary: true });
      actions.push({ key: 'reveal', label: 'Revelar quién era (nadie adivinó)' });
    }
    const winner = game.winnerId ? ctx.byId.get(game.winnerId) : null;
    return {
      actions,
      info:
        game.status === 'finished'
          ? winner
            ? `¡${winner.name} adivinó en la pista ${s.winnerClue}!`
            : 'Terminado: nadie adivinó.'
          : `Pista ${s.shown} de ${s.clues.length} · ${guesses.length} intento(s) fallido(s)`,
      answer: target?.name ?? null,
    };
  },

  async action(game, key) {
    if (game.status !== 'playing') throw new ApiError(400, 'El juego ya terminó');
    const s = game.state;
    if (key === 'next') {
      await partyGames.setState(game.id, { ...s, shown: Math.min(s.clues.length, s.shown + 1) });
    } else if (key === 'reveal') {
      await partyGames.finish(game.id, null);
    } else {
      throw new ApiError(400, 'Acción desconocida');
    }
  },

  async guess(game, memberId, choice, guesses) {
    const s = game.state;
    if (game.status !== 'playing') throw new ApiError(400, 'El juego ya terminó');
    // En prueba, el tester puede adivinar aunque las pistas sean sobre él (si no, no podría probar solo).
    if (memberId === s.targetId && !(await getTest()).active) throw new ApiError(400, 'Las pistas son sobre ti: no puedes adivinar 🤫');
    if (guesses.some((g) => g.memberId === memberId)) throw new ApiError(400, 'Ya usaste tu intento');
    const correct = choice === s.targetId;
    const saved = await partyGames.addGuess(game.id, memberId, choice, correct);
    if (!saved) throw new ApiError(400, 'Ya usaste tu intento');
    // El primero que acierta gana y el juego se corta.
    if (correct && (await partyGames.finish(game.id, memberId))) {
      await partyGames.setState(game.id, { ...s, winnerClue: s.shown });
      await evaluateGameAchievements(game.id, { kind: 'guess_who', winnerId: memberId, winnerClue: s.shown });
    }
    return { correct };
  },

  tv(game, guesses, ctx): GuessWhoTv {
    const s = game.state;
    const done = game.status === 'finished';
    return {
      kind: 'guess_who',
      gameId: game.id,
      status: game.status,
      clues: done ? s.clues.slice(0, Math.max(s.shown, s.winnerClue ?? 0)) : s.clues.slice(0, s.shown),
      totalClues: s.clues.length,
      failed: guesses.filter((g) => !g.correct).map((g) => ctx.byId.get(g.memberId)).filter((m): m is Member => !!m),
      eligible: [...ctx.onlineIds].filter((id) => id !== s.targetId).length,
      target: done ? (ctx.byId.get(s.targetId) ?? null) : null,
      winner: done && game.winnerId ? (ctx.byId.get(game.winnerId) ?? null) : null,
      winnerClue: done ? s.winnerClue : null,
    };
  },

  phone(game, guesses, memberId, ctx): GuessWhoPhone {
    const s = game.state;
    const done = game.status === 'finished';
    const mine = guesses.find((g) => g.memberId === memberId);
    return {
      kind: 'guess_who',
      gameId: game.id,
      status: game.status,
      clues: s.clues.slice(0, s.shown),
      totalClues: s.clues.length,
      isTarget: memberId === s.targetId && !s.testMode,
      myGuess: mine?.choice ?? null,
      myGuessCorrect: mine ? mine.correct : null,
      candidates: ctx.members.filter((m) => m.id !== memberId),
      target: done ? (ctx.byId.get(s.targetId) ?? null) : null,
      winner: done && game.winnerId ? (ctx.byId.get(game.winnerId) ?? null) : null,
    };
  },
};

export type { GameGuess, PartyGame, GameContext };
