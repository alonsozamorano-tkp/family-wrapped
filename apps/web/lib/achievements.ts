import { achievements, bets, categories, members, options, profile, votes } from '@fw/db';
import { computeResults, countVoters, type AchievementView, type Member } from '@fw/shared';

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
};

type Ref = { kind: 'category' | 'question'; id: number };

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
}

const sameRef = (a: Ref, b: Ref) => a.kind === b.kind && a.id === b.id;

/** Todo lo revelado, en el orden en que se reveló. */
async function revealEvents(): Promise<RevealEvent[]> {
  const [cats, opts, allVotes, allBets, questions, answers] = await Promise.all([
    categories.listAll(),
    options.listAll(),
    votes.listAll(),
    bets.listAll(),
    profile.listQuestions(true),
    profile.allAnswers(),
  ]);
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
  }

  const correct = now.bets.filter((b) => now.winners.has(b.choice));
  if (now.bets.length >= 3 && correct.length === 1) add('lobo', correct[0]!.memberId);
  for (const id of now.selfVoteWinners) add('narciso', id);

  for (const [key, ids] of Object.entries(winners)) {
    if (!taken.has(key) && ACHIEVEMENTS[key]) await achievements.award(key, [...new Set(ids)], current.kind, current.id);
  }
}

/** Logros conseguidos con una revelación (para la tele). */
export async function achievementsAt(ref: Ref, byId: Map<number, Member>): Promise<AchievementView[]> {
  const rows = await achievements.byRef(ref.kind, ref.id);
  const keys = [...new Set(rows.map((r) => r.key))];
  return keys.flatMap((key) => {
    const def = ACHIEVEMENTS[key];
    if (!def) return [];
    return [{ key, ...def, members: rows.filter((r) => r.key === key).flatMap((r) => (byId.has(r.memberId) ? [byId.get(r.memberId)!] : [])) }];
  });
}
