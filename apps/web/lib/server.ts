import { after } from 'next/server';
// Lógica de negocio del servidor que combina varias consultas.
import { logs, achievements, bets, categories, defaultPhotos, timeline, comments, game, members, music, optionReactions, options, party, partyGames, profile, state, stats, votes } from '@fw/db';
import { achievementViews, evaluateAchievements } from './achievements';
import { gamePhone, gameTv } from './games';
import { getTexts } from './partyTexts';
import { isTester, recordTestReveal, recordTestRound, testRevealsActive, withTestReveals } from './testMode';
import { FINAL_SHOW_SECONDS } from './finalShow';
import {
  canVoteFor,
  computeResults,
  countVoters,
  POINTS,
  UserError,
  voteListSchema,
  voteSingleSchema,
  type Category,
  type CategoryInput,
  type GameRound,
  type Member,
  type MemberPublic,
  type PartyPhoneData,
  type PartyScreen,
  type PickItem,
  type PickerStyle,
  type ProfileAnswer,
  type ProfileQuestion,
  type QuestionRow,
  type ResultRow,
  type RevealInfo,
  type ScoreRow,
  type SurpriseDetail,
  type SurpriseResult,
  type FinalAward,
  type FinalRow,
  type ProgressRow,
  type ScreenView,
  type VoteRow,
  type AchievementView,
  type TimelineTvEvent,
} from '@fw/shared';
import type { z } from 'zod';
import { getAiSettings, getNextAt, revealedCount, scheduleNext, surpriseDue } from './ai';
import { ApiError } from './api';

function parse<S extends z.ZodType>(schema: S, raw: unknown): z.infer<S> {
  const r = schema.safeParse(raw);
  if (!r.success) throw new ApiError(400, r.error.issues[0]?.message ?? 'Datos inválidos');
  return r.data as z.infer<S>;
}

const toMember = (m: MemberPublic | Member): Member => ({ id: m.id, name: m.name, emoji: m.emoji, color: m.color, photoUrl: m.photoUrl });

// ───────────── Categorías ─────────────

/**
 * Reglas fijas:
 * - Categorías de integrantes: toda la familia es candidata, nadie nomina.
 * - Categorías de cosas: la familia nomina.
 * - "Más probable que": integrantes, un voto por persona.
 * - La fase no se elige: queda activa ('voting') hasta revelarse en la fiesta.
 */
export function normalizeCategory<T extends Partial<CategoryInput>>(input: T, current?: Category): T {
  const section = input.section ?? current?.section;
  const out: T = section === 'family' ? { ...input, optionKind: 'member', mode: 'vote', maxVotes: 1 } : { ...input };
  const kind = out.optionKind ?? current?.optionKind;
  if (kind) out.membersCanNominate = kind === 'text';
  if (kind === 'member') out.mediaKind = null;
  if (out.phase !== undefined && out.phase !== 'revealed') out.phase = 'voting';
  return out;
}

/** En las categorías de integrantes, todos quedan como candidatos. */
export async function ensureFamilyOptions(category: Category) {
  if (category.optionKind === 'member') await options.addAllMembers(category.id);
}

/** Antes de la fiesta todo está abierto; al liberarla, se cierra solo. */
export async function assertPreParty(what: string) {
  if ((await state.get()).partyUnlocked) throw new ApiError(400, `${what} se cerraron: ya empezó la fiesta`);
}

// ───────────── Resultados ─────────────

export async function categoryResults(category: Category) {
  const [opts, vs] = await Promise.all([options.list(category.id), votes.listForCategory(category.id)]);
  return { options: opts, results: computeResults(category.mode, opts, vs), voters: countVoters(vs) };
}

/** Quién ganó y quién acertó la apuesta (empates: todos los primeros lugares cuentan). */
function revealFor(
  category: Category,
  results: ResultRow[],
  voters: number,
  catBets: { memberId: number; choice: number }[],
  people: Map<number, Member>,
): RevealInfo {
  const top = voters > 0 ? results.filter((r) => r.rank === 1) : [];
  const topIds = new Set(top.map((r) => r.option.id));
  const winners = top.flatMap((r) => (r.option.memberId && people.has(r.option.memberId) ? [people.get(r.option.memberId)!] : []));
  const correctBettors = catBets.filter((b) => topIds.has(b.choice)).flatMap((b) => (people.has(b.memberId) ? [people.get(b.memberId)!] : []));
  return { winners, correctBettors, betCount: catBets.length, points: { win: POINTS.win, bet: POINTS.bet } };
}

/** Filas de una pregunta de "Mi año en datos", ordenadas (las numéricas de mayor a menor). */
function questionRowsFrom(question: ProfileQuestion, answers: ProfileAnswer[], people: Map<number, Member>): QuestionRow[] {
  const rows = answers
    .filter((a) => people.has(a.memberId))
    .map((a) => ({ member: people.get(a.memberId)!, valueNum: a.valueNum, valueText: a.valueText, valueMedia: a.valueMedia ?? null, rank: 0 }));
  if (question.kind === 'number') {
    const withNum = rows.filter((r) => r.valueNum !== null).sort((a, b) => b.valueNum! - a.valueNum! || a.member.name.localeCompare(b.member.name));
    withNum.forEach((r, i) => {
      const prev = withNum[i - 1];
      r.rank = prev && prev.valueNum === r.valueNum ? prev.rank : i + 1;
    });
    return withNum;
  }
  return rows.filter((r) => r.valueText.trim() !== '').sort(() => Math.random() - 0.5);
}

function questionReveal(question: ProfileQuestion, rows: QuestionRow[], qBets: { memberId: number; choice: number }[], people: Map<number, Member>): RevealInfo | null {
  if (question.kind !== 'number') return null;
  const winnerIds = new Set(rows.filter((r) => r.rank === 1).map((r) => r.member.id));
  return {
    winners: rows.filter((r) => r.rank === 1).map((r) => r.member),
    correctBettors: qBets.filter((b) => winnerIds.has(b.choice)).flatMap((b) => (people.has(b.memberId) ? [people.get(b.memberId)!] : [])),
    betCount: qBets.length,
    points: { win: 0, bet: POINTS.bet },
  };
}

// ───────────── Tabla de puntuaciones y tabla final ─────────────

let statsCache: { at: number; rows: FinalRow[] } | null = null;

/** Quién gana una sorpresa: en "choice" quienes eligieron la correcta; en "number" los más cercanos. */
function surpriseWinners(round: GameRound, answers: { memberId: number; choice: number }[]) {
  const d = round.detail as unknown as SurpriseDetail;
  if (round.correctChoice === null || !answers.length) return { winnerIds: new Set<number>(), diffs: new Map<number, number>() };
  if (d.answerType === 'number') {
    const diffs = new Map(answers.map((a) => [a.memberId, Math.abs(a.choice - round.correctChoice!)]));
    const best = Math.min(...diffs.values());
    return { winnerIds: new Set([...diffs].filter(([, v]) => v === best).map(([k]) => k)), diffs };
  }
  return { winnerIds: new Set(answers.filter((a) => a.choice === round.correctChoice).map((a) => a.memberId)), diffs: new Map<number, number>() };
}

/** ¿Este voto fue para el ganador? (en ranking cuenta solo su #1; en estrellas, 4 o 5) */
function votedForWinner(mode: Category['mode'], value: number) {
  if (mode === 'ranking') return value === 1;
  if (mode === 'rating') return value >= 4;
  if (mode === 'swipe') return value > 0;
  return true;
}

/**
 * Estadísticas de cada integrante sobre lo ya revelado: categorías ganadas, apuestas ganadas y perdidas,
 * nominaciones ganadoras, votos al ganador, juegos y comentarios.
 * Se calcula con pocas consultas, se comparte entre los pedidos simultáneos y se guarda 10 s.
 */
export async function computeStats(force = false): Promise<FinalRow[]> {
  // Los puntos solo cambian al revelar algo (ahí se borra la caché), así que 10 s es suficiente.
  if (!force && statsCache && Date.now() - statsCache.at < 10_000) return statsCache.rows;
  // Si ya hay un cálculo en curso y es reciente (< 3 s), lo compartimos. Si es más viejo, probablemente
  // se quedó colgado en una conexión muerta: NO lo esperamos (antes todos quedaban pegados a ese cálculo).
  if (!force && statsInFlight && Date.now() - statsInFlight.at < 3000) return statsInFlight.promise;
  const mine = { at: Date.now(), promise: computeStatsNow() };
  statsInFlight = mine;
  mine.promise
    .finally(() => {
      if (statsInFlight === mine) statsInFlight = null;
    })
    .catch(() => {});
  return mine.promise;
}

let statsInFlight: { at: number; promise: Promise<FinalRow[]> } | null = null;

async function computeStatsNow(): Promise<FinalRow[]> {

  const [people, rawCats, allOptions, allVotes, allBets, rawQuestions, answers, rounds, noms, surprises, gameWinners, trophyRows, reactionRows] = await Promise.all([
    members.listPublic(),
    categories.listAll(),
    options.listAll(),
    votes.listAll(),
    bets.listAll(),
    profile.listQuestions(true),
    profile.allAnswers(),
    game.leaderboard(),
    options.nominationsAll(),
    game.revealedSurprises(),
    partyGames.winners(),
    achievements.list(),
    optionReactions.receivedByMember(),
  ]);
  // En una prueba, lo revelado está anotado aparte (la base no se toca)
  const cats = await withTestReveals(rawCats, 'category');
  const questions = await withTestReveals(rawQuestions, 'question');
  const byId = new Map(people.map((p) => [p.id, toMember(p)]));
  const blank = () => ({ wins: 0, betsWon: 0, betsLost: 0, nominations: 0, nominationsWon: 0, votesWithWinner: 0, games: 0, surprises: 0, votesReceived: 0, trophies: 0, superLikes: 0, poops: 0 });
  const st = new Map(people.map((p) => [p.id, blank()]));
  const add = (id: number, key: keyof ReturnType<typeof blank>, n = 1) => {
    const row = st.get(id);
    if (row) row[key] += n;
  };

  for (const c of cats.filter((x) => x.phase === 'revealed')) {
    const opts = allOptions.filter((o) => o.categoryId === c.id);
    const vs: (VoteRow & { categoryId: number })[] = allVotes.filter((v) => v.categoryId === c.id);
    const catBets = allBets.filter((b) => b.targetKind === 'category' && b.targetId === c.id);
    const results = computeResults(c.mode, opts, vs);
    const r = revealFor(c, results, countVoters(vs), catBets, byId);
    const topIds = new Set(countVoters(vs) > 0 ? results.filter((x) => x.rank === 1).map((x) => x.option.id) : []);

    for (const w of r.winners) add(w.id, 'wins');
    for (const b of catBets) add(b.memberId, topIds.has(b.choice) ? 'betsWon' : 'betsLost');
    for (const n of noms) if (topIds.has(n.optionId)) add(n.memberId, 'nominationsWon');
    for (const v of vs) if (topIds.has(v.optionId) && votedForWinner(c.mode, v.value)) add(v.memberId, 'votesWithWinner');
    // Votos recibidos como candidato (para la mención "El más votado")
    for (const v of vs) {
      const opt = opts.find((o) => o.id === v.optionId);
      if (opt?.memberId && votedForWinner(c.mode, v.value)) add(opt.memberId, 'votesReceived');
    }
  }

  for (const q of questions.filter((x) => x.phase === 'revealed' && x.kind === 'number')) {
    const rows = questionRowsFrom(q, answers.filter((a) => a.questionId === q.id), byId);
    const winnerIds = new Set(rows.filter((r) => r.rank === 1).map((r) => r.member.id));
    for (const b of allBets.filter((x) => x.targetKind === 'question' && x.targetId === q.id)) {
      add(b.memberId, winnerIds.has(b.choice) ? 'betsWon' : 'betsLost');
    }
  }

  // "games" ya queda en puntos: rondas manuales × POINTS.round y juegos (Adivina quién es) con sus puntos.
  for (const g of rounds) add(g.id, 'games', g.points * POINTS.round);
  for (const w of gameWinners) add(w.memberId, 'games', w.points);
  for (const t of trophyRows) add(t.memberId, 'trophies');
  for (const sp of surprises) for (const id of surpriseWinners(sp.round, sp.answers).winnerIds) add(id, 'surprises');
  // Quién nominó cada cosa: cuenta cuántas nominó cada uno.
  for (const n of noms) add(n.memberId, 'nominations');
  // Super likes y cacas que recibieron sus nominaciones
  for (const r of reactionRows) {
    add(r.memberId, 'superLikes', r.superLikes);
    add(r.memberId, 'poops', r.poops);
  }

  const rows: FinalRow[] = people
    .map((p) => {
      const x = st.get(p.id)!;
      return {
        id: p.id,
        name: p.name,
        emoji: p.emoji,
        color: p.color,
        photoUrl: p.photoUrl,
        ...x,
        total:
          x.wins * POINTS.win +
          x.betsWon * POINTS.bet +
          x.games +
          x.surprises * POINTS.surprise +
          x.nominationsWon * POINTS.nominationWon +
          x.votesWithWinner * POINTS.voteWithWinner +
          x.trophies * POINTS.trophy,
        rank: 0,
      };
    })
    .sort((a, b) => b.total - a.total || b.betsWon - a.betsWon || b.wins - a.wins || a.name.localeCompare(b.name));
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    r.rank = prev && prev.total === r.total ? prev.rank : i + 1;
  });

  statsCache = { at: Date.now(), rows };
  return rows;
}

/** Tabla de puntuaciones durante la fiesta. */
export async function computeScoreboard(force = false): Promise<ScoreRow[]> {
  return (await computeStats(force)).map((r) => ({
    id: r.id,
    name: r.name,
    emoji: r.emoji,
    color: r.color,
    photoUrl: r.photoUrl,
    bets: r.betsWon * POINTS.bet,
    wins: r.wins * POINTS.win,
    games: r.games + r.nominationsWon * POINTS.nominationWon + r.votesWithWinner * POINTS.voteWithWinner + r.trophies * POINTS.trophy,
    surprises: r.surprises * POINTS.surprise,
    total: r.total,
  }));
}

/** Premios bonus de la tabla final (como las estrellas extra de Mario Party). */
export function finalAwards(rows: FinalRow[]): FinalAward[] {
  // Siempre 8 (2 filas de 4), en este orden; si nadie lo consiguió, queda "desierto".
  const defs: { key: keyof FinalRow; emoji: string; title: string; description: string; unit: string }[] = [
    { key: 'total', emoji: '👑', title: 'Gran ganador', description: 'Más puntos de la noche', unit: 'puntos' },
    { key: 'betsWon', emoji: '🎯', title: 'Mejor apostador', description: 'Más apuestas ganadas', unit: 'apuestas ganadas' },
    { key: 'votesReceived', emoji: '🗳️', title: 'El más votado', description: 'El candidato con más votos', unit: 'votos recibidos' },
    { key: 'superLikes', emoji: '🌟', title: 'Mejor nominador', description: 'Más super likes en sus nominaciones', unit: 'super likes' },
    { key: 'poops', emoji: '💩', title: 'Peor nominador', description: 'Más cacas en sus nominaciones', unit: 'cacas' },
    { key: 'nominationsWon', emoji: '🦅', title: 'Ojo de águila', description: 'Sus nominaciones ganaron', unit: 'nominaciones ganadoras' },
    { key: 'games', emoji: '🎮', title: 'Rey de los juegos', description: 'Más puntos en los juegos', unit: 'puntos en juegos' },
    { key: 'betsLost', emoji: '😅', title: 'Mala suerte', description: 'Más apuestas perdidas', unit: 'apuestas perdidas' },
  ];
  return defs.map((d) => {
    const max = Math.max(0, ...rows.map((r) => Number(r[d.key])));
    return {
      key: String(d.key),
      emoji: d.emoji,
      title: d.title,
      description: d.description,
      unit: d.unit,
      memberIds: max > 0 ? rows.filter((r) => Number(r[d.key]) === max).map((r) => r.id) : [],
      value: max,
    };
  });
}

// ───────────── Votos ─────────────

export async function submitVotes(category: Category, me: Member, raw: unknown) {
  await assertPreParty('Las votaciones');
  const opts = await options.list(category.id);
  const eligible = new Set(opts.filter((o) => canVoteFor(category, o, me.id)).map((o) => o.id));

  if (category.mode === 'vote' || category.mode === 'ranking') {
    const { optionIds } = parse(voteListSchema, raw);
    if (new Set(optionIds).size !== optionIds.length) throw new ApiError(400, 'Hay opciones repetidas');
    if (optionIds.some((id) => !eligible.has(id))) throw new ApiError(400, 'Una de las opciones no es válida');

    if (category.mode === 'vote') {
      if (optionIds.length < 1) throw new ApiError(400, 'Elige al menos una opción');
      if (optionIds.length > category.maxVotes) throw new ApiError(400, `Puedes elegir máximo ${category.maxVotes}`);
      await votes.replaceMine(category.id, me.id, optionIds.map((optionId) => ({ optionId, value: 1 })));
    } else {
      if (optionIds.length !== eligible.size) {
        throw new ApiError(400, 'Tienes que ordenar todas las opciones (recarga si aparecieron nuevas)');
      }
      await votes.replaceMine(category.id, me.id, optionIds.map((optionId, i) => ({ optionId, value: i + 1 })));
    }
    return;
  }

  const { optionId, value } = parse(voteSingleSchema, raw);
  if (!eligible.has(optionId)) throw new ApiError(400, 'Esa opción no es válida');
  if (category.mode === 'swipe' && value > 1) throw new ApiError(400, 'Valor inválido');
  if (category.mode === 'rating' && value < 1) throw new ApiError(400, 'Pon de 1 a 5 estrellas');
  await votes.upsertOne(category.id, me.id, optionId, value);
}

// ───────────── Apuestas ─────────────

export async function betsLocked() {
  return (await state.get()).partyUnlocked;
}

export async function placeBet(me: Member, kind: 'category' | 'question', targetId: number, choice: number) {
  if (await betsLocked()) throw new ApiError(400, 'Las apuestas se cerraron: ya empezó la fiesta 🎉');
  if (kind === 'category') {
    const c = await categories.get(targetId);
    if (!c) throw new ApiError(404, 'Categoría no encontrada');
    const opts = await options.list(c.id);
    if (!opts.some((o) => o.id === choice)) throw new ApiError(400, 'Ese candidato no existe en esta categoría');
  } else {
    const q = await profile.getQuestion(targetId);
    if (!q) throw new ApiError(404, 'Pregunta no encontrada');
    if (q.kind !== 'number') throw new ApiError(400, 'En esta pregunta no se apuesta');
    if (!(await members.get(choice))) throw new ApiError(400, 'Esa persona no existe');
  }
  await bets.place(me.id, kind, targetId, choice);
}

// ───────────── Rondas de juego ─────────────

export type RoundRequest =
  | { kind: 'music'; memberId?: number }
  | { kind: 'predict'; categoryId: number }
  | { kind: 'custom'; prompt: string; correctMemberId?: number | null; points?: number };

export async function createRound(input: RoundRequest): Promise<GameRound> {
  const all = await members.listPublic();
  const memberChoices = all.map((m) => ({ id: m.id, label: m.name, emoji: m.emoji, color: m.color, imageUrl: m.photoUrl }));

  if (input.kind === 'music') {
    const entries = (await music.listAll()).filter(
      (e) => e.minutes != null || e.topArtists.length > 0 || e.topSongs.length > 0,
    );
    let entry = input.memberId ? entries.find((e) => e.memberId === input.memberId) : undefined;
    if (input.memberId && !entry) throw new UserError('Esa persona no ha cargado su música');
    if (!entry) {
      const used = new Set(await game.usedMusicMembers());
      const pool = entries.filter((e) => !used.has(e.memberId));
      const from = pool.length ? pool : entries;
      if (!from.length) throw new UserError('Nadie ha cargado su música todavía');
      entry = from[Math.floor(Math.random() * from.length)]!;
    }
    return game.create({
      kind: 'music',
      prompt: '¿De quién es este Wrapped? 🎧',
      detail: {
        memberId: entry.memberId,
        minutes: entry.minutes,
        topArtists: entry.topArtists,
        topSongs: entry.topSongs,
        topGenre: entry.topGenre,
        note: entry.note,
      },
      choices: memberChoices,
      correctChoice: entry.memberId,
      excludedMemberId: entry.memberId,
      points: 2,
    });
  }

  if (input.kind === 'predict') {
    const category = await categories.get(input.categoryId);
    if (!category) throw new ApiError(404, 'Categoría no encontrada');
    const { options: opts, results, voters } = await categoryResults(category);
    if (!voters || !results[0]) throw new UserError('Nadie ha votado en esa categoría');
    return game.create({
      kind: 'predict',
      prompt: `¿${category.optionKind === 'member' ? 'Quién' : 'Qué'} gana "${category.title}"?`,
      detail: { categoryId: category.id },
      choices: opts.map((o) => ({ id: o.id, label: o.label, emoji: o.memberEmoji, color: o.memberColor, imageUrl: o.imageUrl ?? o.memberPhoto })),
      correctChoice: results[0].option.id,
      excludedMemberId: null,
      points: 1,
    });
  }

  const correct = input.correctMemberId ?? null;
  return game.create({
    kind: 'custom',
    prompt: input.prompt,
    detail: {},
    choices: memberChoices,
    correctChoice: correct,
    excludedMemberId: null,
    points: input.points ?? (correct ? 1 : 0),
  });
}

// ───────────── Selector de la siguiente categoría ─────────────

/** Qué entra en la ruleta: todo, solo categorías, solo Mis números o solo los eventos de PRUEBA. */
export type PickInclude = 'all' | 'categories' | 'questions' | 'demo';

/** Lo que todavía no se revela: categorías (no borrador) y preguntas de "Mi año en datos". */
export async function pendingItems(include: PickInclude = 'all'): Promise<PickItem[]> {
  const items: PickItem[] = [];
  // Los eventos de PRUEBA solo salen cuando se pide "demo"; y en ese caso, solo ellos.
  const wantDemo = include === 'demo';
  if (include !== 'questions') {
    for (const c of await withTestReveals(await categories.listAll(), 'category')) {
      if (c.phase === 'revealed' || !!c.isDemo !== wantDemo) continue;
      items.push({ kind: 'category', id: c.id, title: c.title, emoji: c.emoji });
    }
  }
  if (include !== 'categories') {
    for (const q of await withTestReveals(await profile.listQuestions(true), 'question')) {
      // Solo las marcadas para la fiesta (los datos básicos sirven de pistas, no se revelan).
      if (q.phase === 'revealed' || q.phase === 'draft' || !q.inParty || !!q.isDemo !== wantDemo) continue;
      items.push({ kind: 'question', id: q.id, title: q.prompt, emoji: q.kind === 'number' ? '📈' : q.kind === 'photo' ? '📸' : '📋' });
    }
  }
  return items;
}

/** Elige al azar la siguiente categoría y la anima en la tele (ruleta o tragamonedas). */
export async function startPicker(style: PickerStyle, include: PickInclude = 'all', opts: { surprises?: boolean } = {}) {
  // Cada 3-4 categorías, en vez de girar aparece una sorpresa de Claude (el modo automático las maneja aparte).
  if (opts.surprises !== false && (await surpriseDue())) {
    const round = await launchSurprise();
    if (round) return { chosen: null, surprise: round.prompt };
  }
  const pending = await pendingItems(include);
  if (!pending.length) throw new UserError('No quedan categorías por revelar 🎉');
  const chosenItem = pending[Math.floor(Math.random() * pending.length)]!;
  // La ruleta se ve bien con hasta 12 trozos: si hay más, mostramos 11 al azar + la elegida.
  const max = style === 'wheel' ? 12 : 20;
  let items = pending;
  if (items.length > max) {
    const others = pending.filter((p) => p !== chosenItem).sort(() => Math.random() - 0.5).slice(0, max - 1);
    items = [...others, chosenItem].sort(() => Math.random() - 0.5);
  }
  const screen: PartyScreen = {
    type: 'picker',
    style,
    items,
    chosen: items.indexOf(chosenItem),
    startedAt: new Date().toISOString(),
  };
  await state.setScreen(screen);
  return { chosen: chosenItem, surprise: null };
}

/** Abre la siguiente sorpresa de la cola y la pone en la tele. */
export async function launchSurprise() {
  const round = await game.openNextQueued();
  if (!round) return null;
  await recordTestRound(round.id); // si es una prueba, vuelve a la cola al terminarla
  await state.setScreen({ type: 'round', roundId: round.id });
  await scheduleNext();
  statsCache = null;
  return round;
}

export async function surpriseStatus() {
  const [queue, count, nextAt, due] = await Promise.all([game.queued(), revealedCount(), getNextAt(), surpriseDue()]);
  return { queued: queue.length, revealedCount: count, nextAt, due };
}

// ───────────── Pantalla grande ─────────────

/** Cambia lo que muestra la pantalla de la fiesta, con sus efectos (revelar resultados). */
export async function applyScreen(screen: PartyScreen) {
  if (screen.type === 'category') {
    const c = await categories.get(screen.categoryId);
    if (!c) throw new ApiError(404, 'Categoría no encontrada');
    if (screen.step === 'results') {
      if (await testRevealsActive()) {
        // Prueba: no se cierra el premio (todos siguen votando); se anota aparte
        if ((await withTestReveals([c], 'category'))[0]!.phase !== 'revealed') {
          await recordTestReveal('category', c.id);
          await evaluateAchievements({ kind: 'category', id: c.id });
        }
      } else if (c.phase !== 'revealed') {
        await categories.setPhase(c.id, 'revealed');
        await evaluateAchievements({ kind: 'category', id: c.id });
      }
      await game.revealPredictionsFor(c.id);
    }
  }
  if (screen.type === 'question') {
    const q = await profile.getQuestion(screen.questionId);
    if (!q) throw new ApiError(404, 'Pregunta no encontrada');
    if (screen.step === 'results') {
      if (await testRevealsActive()) {
        if ((await withTestReveals([q], 'question'))[0]!.phase !== 'revealed') {
          await recordTestReveal('question', q.id);
          await evaluateAchievements({ kind: 'question', id: q.id });
        }
      } else if (q.phase !== 'revealed') {
        await profile.setPhase(q.id, 'revealed');
        await evaluateAchievements({ kind: 'question', id: q.id });
      }
    }
  }
  if (screen.type === 'round' && !(await game.get(screen.roundId))) throw new ApiError(404, 'Ronda no encontrada');
  if (screen.type === 'game' && !(await partyGames.get(screen.gameId))) throw new ApiError(404, 'Juego no encontrado');
  await state.setScreen(screen);
  statsCache = null;
}

/**
 * Lo que se dibuja en la tele. Si algo falla, la tele muestra el error en vez de caerse
 * (y queda en el registro del admin).
 */
export async function buildScreenView(screen: PartyScreen): Promise<ScreenView> {
  try {
    const view = await buildScreenViewInner(screen);
    return view ?? { type: 'missing', message: `Pantalla desconocida: ${(screen as { type?: string })?.type ?? '(vacía)'}` };
  } catch (e) {
    const err = e as Error & { code?: string };
    console.error('[pantalla]', JSON.stringify(screen), err);
    return { type: 'missing', message: `Error al mostrar esta pantalla (${(screen as { type?: string })?.type}): ${err.code ? `[${err.code}] ` : ''}${err.message}` };
  }
}

async function buildScreenViewInner(screen: PartyScreen): Promise<ScreenView | undefined> {
  if (!screen || typeof screen !== 'object') return { type: 'welcome' };
  switch (screen.type) {
    case 'welcome':
      return { type: 'welcome' };
    case 'lobby':
      return { type: 'lobby', participants: await party.participants() };
    case 'picker':
      return { type: 'picker', screen };
    case 'preparing':
      return { type: 'preparing', aiName: (await getAiSettings()).aiName };
    case 'game': {
      const g = await gameTv(screen.gameId);
      return g ? { type: 'game', game: g } : { type: 'missing', message: 'El juego ya no existe' };
    }
    case 'intro': {
      // Fotos de la familia (las que subió el admin) para decorar la presentación
      const photos = await defaultPhotos.urls('family');
      return { type: 'intro', slide: screen.slide, photos };
    }
    case 'trophy': {
      const people = new Map((await members.listPublic()).map((p) => [p.id, toMember(p)]));
      return { type: 'trophy', list: await achievementViews(screen.keys, people) };
    }
    case 'timeline': {
      const [rows, likes, comments, people] = await Promise.all([timeline.list(null), timeline.allLikes(), timeline.allComments(), members.listPublic()]);
      const byId = new Map(people.map((p) => [p.id, toMember(p)]));
      const events: TimelineTvEvent[] = rows.map((r) => ({
        id: r.id,
        title: r.title,
        date: r.eventDate,
        photoUrl: r.photoUrl,
        author: r.memberId ? (byId.get(r.memberId) ?? null) : null,
        likes: r.likes,
        likers: likes.filter((l) => l.eventId === r.id).flatMap((l) => (byId.has(l.memberId) ? [byId.get(l.memberId)!] : [])),
        comments: comments.filter((c) => c.eventId === r.id).map((c) => ({ author: c.memberId ? (byId.get(c.memberId) ?? null) : null, text: c.text })),
      }));
      return { type: 'timeline', step: screen.step ?? -1, events, yearPhrase: (await getTexts()).yearPhrase };
    }
    case 'kitty': {
      const [photos, texts] = await Promise.all([defaultPhotos.urls('kitty'), getTexts()]);
      return { type: 'kitty', photos, title: texts.kittyTitle, text: texts.kittyText };
    }
    case 'claudito': {
      const photos = await defaultPhotos.urls('claude');
      return { type: 'claudito', game: screen.game, photo: photos.length ? photos[(screen.n ?? 0) % photos.length]! : null };
    }
    case 'progress': {
      const [rows, people] = await Promise.all([members.engagement(), members.listPublic()]);
      const byId = new Map(people.map((p) => [p.id, p]));
      const list = rows
        .filter((r) => byId.has(r.memberId))
        .map((r) => ({ ...r, extra: r.comments + r.nominations, completion: Math.round(Number(r.completion) || 0) }));
      const top = Math.max(0, ...list.map((r) => r.completion));
      const tiedTop = list.filter((r) => r.completion === top);
      const bestExtra = Math.max(0, ...tiedTop.map((r) => r.extra));
      const tie = tiedTop.length > 1;
      const out: ProgressRow[] = list
        .sort((a, b) => a.completion - b.completion || a.extra - b.extra || b.memberId - a.memberId) // de menor a mayor
        .map((r) => {
          const p = byId.get(r.memberId)!;
          return {
            member: { id: p.id, name: p.name, emoji: p.emoji, color: p.color, photoUrl: p.photoUrl },
            completion: r.completion,
            comments: r.comments,
            nominations: r.nominations,
            winner: top > 0 && r.completion === top && (!tie || r.extra === bestExtra),
            tied: tie && r.completion === top,
          };
        });
      return { type: 'progress', rows: out, tie };
    }
    case 'back': {
      const texts = await getTexts();
      return { type: 'back', title: texts.backTitle, text: texts.backText };
    }
    case 'category': {
      const c = await categories.get(screen.categoryId);
      if (!c) return { type: 'missing', message: 'La categoría ya no existe' };
      const r = await categoryResults(c);
      const cm = await comments.list(c.id, 12);
      let reveal: RevealInfo | null = null;
      let earned: AchievementView[] = [];
      if (screen.step === 'results') {
        const people = new Map((await members.listPublic()).map((p) => [p.id, toMember(p)]));
        reveal = revealFor(c, r.results, r.voters, await bets.listForTarget('category', c.id), people);
      }
      return { type: 'category', step: screen.step, category: c, ...r, comments: cm, reveal, achievements: earned };
    }
    case 'question': {
      const q = await profile.getQuestion(screen.questionId);
      if (!q) return { type: 'missing', message: 'La pregunta ya no existe' };
      const people = new Map((await members.listPublic()).map((p) => [p.id, toMember(p)]));
      const rows = questionRowsFrom(q, await profile.answersFor(q.id), people);
      const reveal = screen.step === 'results' ? questionReveal(q, rows, await bets.listForTarget('question', q.id), people) : null;
      const earned: AchievementView[] = [];
      return { type: 'question', step: screen.step, question: q, rows, reveal, achievements: earned };
    }
    case 'round': {
      const round = await game.get(screen.roundId);
      if (!round) return { type: 'missing', message: 'La ronda ya no existe' };
      const [ans, total] = await Promise.all([game.answers(round.id), members.count()]);
      const counts: Record<string, number> = {};
      for (const a of ans) counts[a.choice] = (counts[a.choice] ?? 0) + 1;
      let surprise: SurpriseResult | null = null;
      if (round.kind === 'ai') {
        const d = round.detail as unknown as SurpriseDetail;
        const people = new Map((await members.listPublic()).map((p) => [p.id, toMember(p)]));
        const { winnerIds, diffs } = round.status === 'revealed' ? surpriseWinners(round, ans) : { winnerIds: new Set<number>(), diffs: new Map<number, number>() };
        surprise = {
          aiName: (await getAiSettings()).aiName,
          answerType: d.answerType,
          style: d.style ?? null,
          context: d.context ?? '',
          correctNumber: d.answerType === 'number' && round.status === 'revealed' ? round.correctChoice : null,
          explanation: round.status === 'revealed' ? d.explanation : '',
          unit: d.unit ?? '',
          winners: [...winnerIds].flatMap((id) => (people.has(id) ? [people.get(id)!] : [])),
          guesses:
            d.answerType === 'number' && round.status === 'revealed'
              ? ans
                  .filter((a) => people.has(a.memberId))
                  .map((a) => ({ member: people.get(a.memberId)!, value: a.choice, diff: diffs.get(a.memberId) ?? 0 }))
                  .sort((a, b) => a.diff - b.diff)
              : [],
        };
      }
      return {
        type: 'round',
        round,
        answeredMemberIds: ans.map((a) => a.memberId),
        counts,
        eligible: total - (round.excludedMemberId ? 1 : 0),
        surprise,
      };
    }
    case 'music':
      return { type: 'music', entry: await music.getWithMember(screen.memberId) };
    case 'family':
      return { type: 'family', stats: await stats.family() };
    case 'leaderboard':
      return { type: 'leaderboard', rows: await computeScoreboard(true) };
    case 'final': {
      const rows = await computeStats(true);
      return { type: 'final', rows, awards: finalAwards(rows), step: screen.step ?? 'show' };
    }
  }
}

// ───────────── Celular durante la fiesta ─────────────

export async function phoneParty(me: Member): Promise<PartyPhoneData> {
  const t0 = Date.now();
  const s = await state.get();
  const tState = Date.now() - t0;
  if (!s.partyUnlocked && !(await isTester(me.id))) return { unlocked: false, partyAt: s.partyAt };

  // En paralelo: entrar a la sala, tabla de puntajes y categorías reveladas.
  // Entrar a la sala se anota después de responder (nunca hace esperar al celular)
  after(() => party.join(me.id).catch(() => {}));
  const extras = Promise.all([Promise.resolve(), computeStats(), categories.listAll()]);
  extras.catch(() => {}); // si la parte de la pantalla falla antes de esperarlo, que no quede sin manejar
  const screen = s.screen;
  let title: string | null = null;
  let round: Extract<PartyPhoneData, { unlocked: true }>['round'] = null;
  let topResults: Extract<PartyPhoneData, { unlocked: true }>['topResults'] = null;
  let phoneGame: Extract<PartyPhoneData, { unlocked: true }>['game'] = null;
  let achievement: AchievementView | null = null;
  // Pantalla de "Trofeo completado": si gané alguno, lo muestro también en mi celular.
  if (screen.type === 'trophy') {
    const mineNow = await achievementViews(screen.keys, new Map([[me.id, me]]));
    achievement = mineNow.find((a) => a.members.length > 0) ?? null;
    title = '¡Trofeo completado! Mira la pantalla';
  }

  if (screen.type === 'round') {
    const [r, myAnswer] = await Promise.all([game.get(screen.roundId), game.myAnswer(screen.roundId, me.id)]);
    if (r) {
      title = r.prompt;
      const d = r.kind === 'ai' ? (r.detail as unknown as SurpriseDetail) : null;
      round = {
        id: r.id,
        kind: r.kind,
        answerType: d?.answerType ?? 'choice',
        explanation: d && r.status === 'revealed' ? d.explanation : null,
        aiName: d ? (await getAiSettings()).aiName : null,
        prompt: r.prompt,
        choices: r.choices,
        status: r.status,
        points: r.points,
        myChoice: myAnswer,
        correctChoice: r.status === 'revealed' ? r.correctChoice : null,
        excluded: r.excludedMemberId === me.id,
      };
    }
  } else if (screen.type === 'category') {
    const c = await categories.get(screen.categoryId);
    if (c) {
      title = `${c.emoji} ${c.title}`;
      if (screen.step === 'results' && (await withTestReveals([c], 'category'))[0]!.phase === 'revealed') {
        const { results } = await categoryResults(c);
        topResults = results.slice(0, 3).map((r) => ({ rank: r.rank, label: r.option.label, display: r.display }));
      }
    }
  } else if (screen.type === 'question') {
    const q = await profile.getQuestion(screen.questionId);
    if (q) title = `📋 ${q.prompt}`;
  } else if (screen.type === 'picker') {
    title = screen.style === 'wheel' ? '🎡 Girando la ruleta…' : '🎰 Eligiendo la siguiente categoría…';
  } else if (screen.type === 'preparing') {
    title = '✨ Preparando la fiesta…';
  } else if (screen.type === 'final') {
    title = '¡Mira la pantalla: se viene el gran ganador de la noche!';
  } else if (screen.type === 'game') {
    const g = await gamePhone(screen.gameId, me.id);
    if (g) {
      title = g.title;
      phoneGame = g.game;
    }
  } else if (screen.type === 'timeline') {
    title = 'Mira la pantalla: ¡Nuestro 2026!';
  } else if (screen.type === 'kitty') {
    title = 'Mira la pantalla 🐾';
  } else if (screen.type === 'claudito') {
    title = '🤖 ¡Se viene un JUEGO CLAUDITO! Mira la pantalla';
  } else if (screen.type === 'progress') {
    title = '¡Mira la pantalla! ¿Quién usó más la app? 📊';
  } else if (screen.type === 'back') {
    title = '¡Mira la pantalla! Seguimos con la fiesta 🎉';
  } else if (screen.type === 'intro') {
    title = '¡Mira la pantalla! Empieza la fiesta';
  } else if (screen.type === 'lobby') {
    title = '¡Estás en la sala! Espera a que empiece 🎉';
  }

  const tScreen = Date.now() - t0;
  const [, board, allCats] = await extras;
  const total = Date.now() - t0;
  // Si tarda, dejamos en el registro qué parte fue (para depurar)
  if (total > 2500) {
    void logs.record({
      source: 'server', level: 'slow', method: 'GET', path: '/api/party (detalle)', status: 200, ms: total, memberId: me.id,
      message: `estado ${tState} ms · pantalla ${screen.type} ${tScreen - tState} ms · puntos y premios ${total - tScreen} ms`,
    });
  }
  const mine = board.find((r) => r.id === me.id) ?? null;
  const myPoints = mine?.total ?? 0;
  const position = 1 + board.filter((r) => r.total > myPoints).length;
  const revealed = (await withTestReveals(allCats, 'category'))
    .filter((c) => c.phase === 'revealed')
    .map((c) => ({ id: c.id, title: c.title, emoji: c.emoji }));

  return {
    unlocked: true,
    partyAt: s.partyAt,
    screen,
    title,
    round,
    topResults,
    me: { points: myPoints, position, total: board.length },
    revealed,
    // En el celular, el resultado final aparece recién cuando termina el show de la tele (no adelantamos al ganador).
    final: screen.type === 'final' && ((screen.step ?? 'show') !== 'show' || Date.now() - Date.parse(s.updatedAt) > FINAL_SHOW_SECONDS * 1000) ? mine : null,
    game: phoneGame,
    achievement,
  };
}

