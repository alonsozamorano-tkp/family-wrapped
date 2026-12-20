// Lógica de negocio del servidor que combina varias consultas.
import { categories, comments, game, members, music, options, state, stats, votes } from '@fw/db';
import {
  canVoteFor,
  computeResults,
  countVoters,
  UserError,
  voteListSchema,
  voteSingleSchema,
  type Category,
  type GameRound,
  type Member,
  type PartyPhoneData,
  type PartyScreen,
  type ScreenView,
} from '@fw/shared';
import type { z } from 'zod';
import { ApiError } from './api';

function parse<S extends z.ZodType>(schema: S, raw: unknown): z.infer<S> {
  const r = schema.safeParse(raw);
  if (!r.success) throw new ApiError(400, r.error.issues[0]?.message ?? 'Datos inválidos');
  return r.data as z.infer<S>;
}

// ───────────── Resultados ─────────────

export async function categoryResults(category: Category) {
  const [opts, vs] = await Promise.all([options.list(category.id), votes.listForCategory(category.id)]);
  return { options: opts, results: computeResults(category.mode, opts, vs), voters: countVoters(vs) };
}

// ───────────── Votos ─────────────

export async function submitVotes(category: Category, me: Member, raw: unknown) {
  if (category.phase !== 'voting') throw new ApiError(400, 'Esta categoría no está abierta para votar');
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

// ───────────── Rondas de juego ─────────────

export type RoundRequest =
  | { kind: 'music'; memberId?: number }
  | { kind: 'predict'; categoryId: number }
  | { kind: 'custom'; prompt: string; correctMemberId?: number | null; points?: number };

export async function createRound(input: RoundRequest): Promise<GameRound> {
  const all = await members.listPublic();
  const memberChoices = all.map((m) => ({ id: m.id, label: m.name, emoji: m.emoji, color: m.color }));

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
      choices: opts.map((o) => ({ id: o.id, label: o.label, emoji: o.memberEmoji, color: o.memberColor, imageUrl: o.imageUrl })),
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

// ───────────── Pantalla grande ─────────────

/** Cambia lo que muestra la pantalla de la fiesta, con sus efectos (revelar resultados). */
export async function applyScreen(screen: PartyScreen) {
  if (screen.type === 'category') {
    const c = await categories.get(screen.categoryId);
    if (!c) throw new ApiError(404, 'Categoría no encontrada');
    if (screen.step === 'results') {
      if (c.phase !== 'revealed') await categories.setPhase(c.id, 'revealed');
      await game.revealPredictionsFor(c.id);
    }
  }
  if (screen.type === 'round' && !(await game.get(screen.roundId))) throw new ApiError(404, 'Ronda no encontrada');
  await state.setScreen(screen);
}

export async function buildScreenView(screen: PartyScreen): Promise<ScreenView> {
  switch (screen.type) {
    case 'welcome':
      return { type: 'welcome' };
    case 'category': {
      const c = await categories.get(screen.categoryId);
      if (!c) return { type: 'missing', message: 'La categoría ya no existe' };
      const r = await categoryResults(c);
      const cm = await comments.list(c.id, 12);
      return { type: 'category', step: screen.step, category: c, ...r, comments: cm };
    }
    case 'round': {
      const round = await game.get(screen.roundId);
      if (!round) return { type: 'missing', message: 'La ronda ya no existe' };
      const [ans, total] = await Promise.all([game.answers(round.id), members.count()]);
      const counts: Record<string, number> = {};
      for (const a of ans) counts[a.choice] = (counts[a.choice] ?? 0) + 1;
      return {
        type: 'round',
        round,
        answeredMemberIds: ans.map((a) => a.memberId),
        counts,
        eligible: total - (round.excludedMemberId ? 1 : 0),
      };
    }
    case 'music':
      return { type: 'music', entry: await music.getWithMember(screen.memberId) };
    case 'family':
      return { type: 'family', stats: await stats.family() };
    case 'leaderboard':
      return { type: 'leaderboard', rows: await game.leaderboard() };
  }
}

// ───────────── Celular durante la fiesta ─────────────

export async function phoneParty(me: Member): Promise<PartyPhoneData> {
  const s = await state.get();
  if (!s.partyUnlocked) return { unlocked: false, partyAt: s.partyAt };

  const screen = s.screen;
  let title: string | null = null;
  let round: Extract<PartyPhoneData, { unlocked: true }>['round'] = null;
  let topResults: Extract<PartyPhoneData, { unlocked: true }>['topResults'] = null;

  if (screen.type === 'round') {
    const r = await game.get(screen.roundId);
    if (r) {
      title = r.prompt;
      round = {
        id: r.id,
        prompt: r.prompt,
        choices: r.choices,
        status: r.status,
        points: r.points,
        myChoice: await game.myAnswer(r.id, me.id),
        correctChoice: r.status === 'revealed' ? r.correctChoice : null,
        excluded: r.excludedMemberId === me.id,
      };
    }
  } else if (screen.type === 'category') {
    const c = await categories.get(screen.categoryId);
    if (c) {
      title = `${c.emoji} ${c.title}`;
      if (screen.step === 'results' && c.phase === 'revealed') {
        const { results } = await categoryResults(c);
        topResults = results.slice(0, 3).map((r) => ({ rank: r.rank, label: r.option.label, display: r.display }));
      }
    }
  }

  const board = await game.leaderboard();
  const myPoints = board.find((r) => r.id === me.id)?.points ?? 0;
  const position = 1 + board.filter((r) => r.points > myPoints).length;
  const revealed = (await categories.listAll())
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
  };
}
