import { achievements, bets, categories, members, options, profile, settings, votes } from '@fw/db';
import { computeResults, countVoters, type AchievementView, type Member } from '@fw/shared';
import { withTestReveals } from './testMode';

/**
 * Logros de la fiesta. Se revisan cada vez que se revela un resultado y se entregan
 * SOLO al primero (o a los primeros, si lo consiguen en el mismo momento).
 * Se muestran en la tele y en el celular justo cuando se consiguen.
 *
 * Para agregar uno: súmalo a DEFS y escribe su condición en evaluateAchievements().
 */
export const ACHIEVEMENTS: Record<string, { icon: string; title: string; description: string }> = {
  bitcoin: { icon: '₿', title: 'Inversor de Bitcoin 2007', description: 'Ganó 3 apuestas seguidas' },
  pecho_frio: { icon: '🥶', title: 'Pecho frío', description: 'Perdió 3 apuestas seguidas' },
  lobo: { icon: '🐺', title: 'Lobo de Wall Street', description: 'Fue el único que acertó una apuesta (apostaron 3 o más)' },
  narciso: { icon: '🪞', title: 'Narciso', description: 'Votó por sí mismo… y ganó' },
  clarividente: { icon: '🔮', title: 'Clarividente', description: 'Votó por el ganador 4 veces seguidas' },
  francotirador: { icon: '🎯', title: 'Francotirador', description: 'Acertó la apuesta en una categoría reñida' },
  fantasma: { icon: '🫥', title: 'Fantasma', description: 'No votó en ninguna de las primeras 5 categorías reveladas' },
  hat_trick: { icon: '👑', title: 'Hat-trick', description: 'Ganó 2 categorías seguidas' },
  mente_colmena: { icon: '🐝', title: 'Mente colmena', description: 'Votó igual que la mayoría en 5 categorías' },
  todo_al_rojo: { icon: '🎲', title: 'Todo al rojo', description: 'Acertó apostando por alguien al que casi nadie le apostó' },
  detective: { icon: '🕵️', title: 'Detective', description: 'Adivinó en “Adivina quién es” con 3 pistas o menos' },
};

type Def = { icon: string; title: string; description: string };

/** Nombres editables desde el admin (se guardan como cambios sobre los de fábrica). */
export async function getDefs(): Promise<Record<string, Def>> {
  let overrides: Record<string, Partial<Def>> = {};
  try {
    overrides = JSON.parse((await settings.get('achievement_overrides')) ?? '{}') as Record<string, Partial<Def>>;
  } catch {
    /* sin cambios */
  }
  return Object.fromEntries(
    Object.entries(ACHIEVEMENTS).map(([k, d]) => {
      const o = overrides[k] ?? {};
      return [k, { icon: o.icon?.trim() || d.icon, title: o.title?.trim() || d.title, description: o.description?.trim() || d.description }];
    }),
  );
}

export async function saveDef(key: string, d: Partial<Def> | null) {
  let overrides: Record<string, Partial<Def>> = {};
  try {
    overrides = JSON.parse((await settings.get('achievement_overrides')) ?? '{}') as Record<string, Partial<Def>>;
  } catch {
    /* empezamos de cero */
  }
  if (d === null) delete overrides[key];
  else overrides[key] = d;
  await settings.set('achievement_overrides', JSON.stringify(overrides));
}

type Ref = { kind: 'category' | 'question' | 'game' | 'round'; id: number };

interface RevealEvent {
  ref: Ref;
  at: number;
  /** ids ganadores: opciones (categorías) o integrantes (preguntas de número) */
  winners: Set<number>;
  bets: { memberId: number; choice: number }[];
  /** quiénes votaron por el ganador (solo categorías) */
  votedWinner: Set<number>;
  /** quiénes votaron (solo categorías) */
  voters: Set<number>;
  /** integrantes ganadores que votaron por sí mismos */
  selfVoteWinners: number[];
  /** integrantes que ganaron (categorías de integrantes) */
  winnerMembers: Set<number>;
  /** resultado reñido (la animación de suspenso uno por uno) */
  close: boolean;
}

/** Mismo criterio que la tele para la animación de suspenso (resultado reñido). */
function isClose(scores: number[], topCount: number) {
  if (topCount > 1) return false;
  const [a, b, c] = scores;
  if (!b || b <= 0 || a! >= b * 1.8) return false;
  return c !== undefined && c > 0 && a! - c <= Math.max(1, a! * 0.3);
}

const sameRef = (a: Ref, b: Ref) => a.kind === b.kind && a.id === b.id;
const correctBets = (e: RevealEvent) => e.bets.filter((b) => e.winners.has(b.choice));

/** Todo lo revelado, en el orden en que se reveló. */
async function revealEvents(): Promise<RevealEvent[]> {
  const [rawCats, opts, allVotes, allBets, rawQuestions, answers] = await Promise.all([
    categories.listAll(),
    options.listAll(),
    votes.listAll(),
    bets.listAll(),
    profile.listQuestions(true),
    profile.allAnswers(),
  ]);
  const cats = await withTestReveals(rawCats, 'category');
  const questions = await withTestReveals(rawQuestions, 'question');
  const events: RevealEvent[] = [];
  for (const c of cats.filter((x) => x.phase === 'revealed')) {
    const o = opts.filter((x) => x.categoryId === c.id);
    const vs = allVotes.filter((v) => v.categoryId === c.id);
    const results = computeResults(c.mode, o, vs);
    const winners = new Set(countVoters(vs) > 0 ? results.filter((r) => r.rank === 1).map((r) => r.option.id) : []);
    const positive = (value: number) => (c.mode === 'ranking' ? value === 1 : c.mode === 'rating' ? value >= 4 : value > 0);
    const votedWinner = new Set(vs.filter((v) => winners.has(v.optionId) && positive(v.value)).map((v) => v.memberId));
    const selfVoteWinners = o
      .filter((x) => winners.has(x.id) && x.memberId && vs.some((v) => v.optionId === x.id && v.memberId === x.memberId && positive(v.value)))
      .map((x) => x.memberId!);
    events.push({
      ref: { kind: 'category', id: c.id },
      at: c.revealedAt ? Date.parse(c.revealedAt) : 0,
      winners,
      bets: allBets.filter((b) => b.targetKind === 'category' && b.targetId === c.id),
      votedWinner,
      voters: new Set(vs.map((v) => v.memberId)),
      selfVoteWinners,
      winnerMembers: new Set(o.filter((x) => winners.has(x.id) && x.memberId).map((x) => x.memberId!)),
      close: countVoters(vs) > 0 && isClose(results.map((r) => r.score), results.filter((r) => r.rank === 1).length),
    });
  }
  for (const q of questions.filter((x) => x.phase === 'revealed' && x.kind === 'number')) {
    const nums = answers.filter((a) => a.questionId === q.id && a.valueNum !== null);
    const max = Math.max(...nums.map((a) => a.valueNum!), -Infinity);
    events.push({
      ref: { kind: 'question', id: q.id },
      at: q.revealedAt ? Date.parse(q.revealedAt) : 0,
      winners: new Set(nums.filter((a) => a.valueNum === max).map((a) => a.memberId)),
      bets: allBets.filter((b) => b.targetKind === 'question' && b.targetId === q.id),
      votedWinner: new Set(),
      voters: new Set(),
      selfVoteWinners: [],
      winnerMembers: new Set(),
      close: false,
    });
  }
  return events.sort((a, b) => a.at - b.at);
}

/** ¿Las últimas n entradas son `value` y la última es justo esta revelación? */
function streakEndsHere<T>(seq: { ref: Ref; v: T }[], current: Ref, value: T, n: number) {
  if (seq.length < n) return false;
  const last = seq.slice(-n);
  return sameRef(last[n - 1]!.ref, current) && last.every((x) => x.v === value);
}

/** Revisa los logros justo después de revelar `current` y entrega los nuevos. */
export async function evaluateAchievements(current: Ref) {
  const [events, given, people] = await Promise.all([revealEvents(), achievements.list(), members.listPublic()]);
  const taken = new Set(given.map((g) => g.key));
  const now = events.find((e) => sameRef(e.ref, current));
  if (!now) return;

  const winners: Record<string, number[]> = {};
  const add = (key: string, id: number) => (winners[key] ??= []).push(id);

  for (const p of people) {
    // Apuestas en orden (solo donde apostó)
    const betSeq = events.flatMap((e) => {
      const b = e.bets.find((x) => x.memberId === p.id);
      return b ? [{ ref: e.ref, v: e.winners.has(b.choice) }] : [];
    });
    if (streakEndsHere(betSeq, current, true, 3)) add('bitcoin', p.id);
    if (streakEndsHere(betSeq, current, false, 3)) add('pecho_frio', p.id);

    // Votos en orden (solo categorías donde votó)
    const voteSeq = events.flatMap((e) => (e.ref.kind === 'category' && e.voters.has(p.id) ? [{ ref: e.ref, v: e.votedWinner.has(p.id) }] : []));
    if (streakEndsHere(voteSeq, current, true, 4)) add('clarividente', p.id);
    // Mente colmena: 5 veces con la mayoría (se entrega justo al llegar a 5)
    const lastVote = voteSeq[voteSeq.length - 1];
    if (voteSeq.filter((x) => x.v).length >= 5 && lastVote?.v && sameRef(lastVote.ref, current)) add('mente_colmena', p.id);

    // Hat-trick: ganó esta categoría y la categoría revelada justo antes
    const catEvents = events.filter((e) => e.ref.kind === 'category');
    const idx = catEvents.findIndex((e) => sameRef(e.ref, current));
    if (idx >= 1 && catEvents[idx]!.winnerMembers.has(p.id) && catEvents[idx - 1]!.winnerMembers.has(p.id)) add('hat_trick', p.id);

    // Fantasma: justo al revelarse la 5ª categoría, no votó en ninguna de las 5
    if (idx === 4 && catEvents.slice(0, 5).every((e) => !e.voters.has(p.id))) add('fantasma', p.id);
  }

  // Francotirador: acertó en una categoría reñida
  if (now.close) for (const b of correctBets(now)) add('francotirador', b.memberId);

  // Todo al rojo: acertó apostando por alguien que tuvo menos del 20% de las apuestas (con 5 o más apuestas)
  if (now.bets.length >= 5) {
    for (const b of correctBets(now)) {
      const share = now.bets.filter((x) => x.choice === b.choice).length / now.bets.length;
      if (share < 0.2) add('todo_al_rojo', b.memberId);
    }
  }

  const correct = now.bets.filter((b) => now.winners.has(b.choice));
  if (now.bets.length >= 3 && correct.length === 1) add('lobo', correct[0]!.memberId);
  for (const id of now.selfVoteWinners) add('narciso', id);

  for (const [key, ids] of Object.entries(winners)) {
    if (!taken.has(key) && ACHIEVEMENTS[key]) await achievements.award(key, [...new Set(ids)], current.kind as 'category' | 'question', current.id);
  }
}

/** Trofeos de juegos: se revisan cuando termina la partida. */
export async function evaluateGameAchievements(gameId: number, info: { kind: string; winnerId: number | null; winnerClue: number | null }) {
  const taken = new Set((await achievements.list()).map((g) => g.key));
  if (info.kind === 'guess_who' && info.winnerId && info.winnerClue !== null && info.winnerClue <= 3 && !taken.has('detective')) {
    await achievements.award('detective', [info.winnerId], 'game', gameId);
  }
}

/** Vista de trofeos (para la tele y los celulares). */
export async function achievementViews(keys: string[], byId: Map<number, Member>): Promise<AchievementView[]> {
  const [rows, defs] = await Promise.all([achievements.byKeys(keys), getDefs()]);
  return keys.flatMap((key) => {
    const def = defs[key];
    if (!def) return [];
    return [{ key, ...def, members: rows.filter((r) => r.key === key).flatMap((r) => (byId.has(r.memberId) ? [byId.get(r.memberId)!] : [])) }];
  });
}

/** Logros conseguidos con una revelación. */
export async function achievementsAt(ref: Ref, byId: Map<number, Member>): Promise<AchievementView[]> {
  const [rows, defs] = await Promise.all([achievements.byRef(ref.kind, ref.id), getDefs()]);
  const keys = [...new Set(rows.map((r) => r.key))];
  return keys.flatMap((key) => {
    const def = defs[key];
    if (!def) return [];
    return [{ key, ...def, members: rows.filter((r) => r.key === key).flatMap((r) => (byId.has(r.memberId) ? [byId.get(r.memberId)!] : [])) }];
  });
}
