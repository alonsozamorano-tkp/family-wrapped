import { members, party, partyGames, state, type PartyGame } from '@fw/db';
import type { GameControl, GameInfo, GameKind, GameSummary, GameTvView, GuessWhoPlan, Member, PhoneGame } from '@fw/shared';
import { ApiError } from '../api';
import { recordTestGame } from '../testMode';
import { guessWho } from './guessWho';
import type { GameContext, GameDefinition } from './types';

/** Todos los juegos disponibles. Para sumar uno nuevo, agrégalo aquí (ver ./types.ts). */
const GAMES: Record<GameKind, GameDefinition<any>> = {
  guess_who: guessWho,
};

function definition(kind: string): GameDefinition<any> {
  const def = GAMES[kind as GameKind];
  if (!def) throw new ApiError(400, 'Ese juego no existe');
  return def;
}

async function context(): Promise<GameContext> {
  const [people, participants] = await Promise.all([members.listPublic(), party.participants()]);
  const list: Member[] = people.map((p) => ({ id: p.id, name: p.name, emoji: p.emoji, color: p.color, photoUrl: p.photoUrl }));
  return {
    members: list,
    byId: new Map(list.map((m) => [m.id, m])),
    onlineIds: new Set(participants.filter((p) => p.online).map((p) => p.memberId)),
  };
}

async function load(gameId: number) {
  const game = await partyGames.get(gameId);
  if (!game) throw new ApiError(404, 'El juego ya no existe');
  const [guesses, ctx] = await Promise.all([partyGames.guesses(gameId), context()]);
  return { game, guesses, ctx, def: definition(game.kind) };
}

/** Juegos con sus condiciones (para el panel del admin). */
export async function listGames(): Promise<GameInfo[]> {
  return Promise.all(
    Object.values(GAMES).map(async (g) => ({ kind: g.kind, name: g.name, description: g.description, ...(await g.availability()) })),
  );
}

export async function recentGames(): Promise<GameSummary[]> {
  const [list, ctx] = await Promise.all([partyGames.list(), context()]);
  return list
    .filter((g) => GAMES[g.kind as GameKind])
    .map((g) => ({
      id: g.id,
      kind: g.kind as GameKind,
      status: g.status,
      title: definition(g.kind).title(g, ctx),
      winner: g.winnerId ? (ctx.byId.get(g.winnerId) ?? null) : null,
      createdAt: g.createdAt,
    }));
}

/** Empieza una partida y la pone en la tele. */
export async function startGame(kind: GameKind, opts?: { plan?: GuessWhoPlan }): Promise<PartyGame> {
  const def = definition(kind);
  // Si lo preparó Claude, no hace falta cumplir las condiciones del modo automático
  if (!opts?.plan) {
    const avail = await def.availability();
    if (!avail.available) throw new ApiError(400, avail.reason);
  }
  const initial = await def.start(await context(), opts);
  const game = await partyGames.create(kind, initial, def.points);
  await recordTestGame(game.id); // si es una prueba, se borra al terminarla
  await state.setScreen({ type: 'game', gameId: game.id });
  return game;
}

export async function gameControl(gameId: number): Promise<GameControl> {
  const { game, guesses, ctx, def } = await load(gameId);
  return { id: game.id, kind: game.kind as GameKind, status: game.status, ...def.control(game, guesses, ctx) };
}

export async function gameAction(gameId: number, key: string) {
  const { game, guesses, ctx, def } = await load(gameId);
  await def.action(game, key, guesses, ctx);
}

export async function gameGuess(gameId: number, memberId: number, choice: number) {
  const s = await state.get();
  if (s.screen.type !== 'game' || s.screen.gameId !== gameId) throw new ApiError(400, 'Este juego ya no está en pantalla');
  const { game, guesses, def } = await load(gameId);
  return def.guess(game, memberId, choice, guesses);
}

export async function gameTv(gameId: number): Promise<GameTvView | null> {
  const game = await partyGames.get(gameId);
  if (!game) return null;
  const { guesses, ctx, def } = await load(gameId);
  return def.tv(game, guesses, ctx);
}

export async function gamePhone(gameId: number, memberId: number): Promise<{ title: string; game: PhoneGame } | null> {
  const game = await partyGames.get(gameId);
  if (!game) return null;
  const { guesses, ctx, def } = await load(gameId);
  return { title: def.title(game, ctx), game: def.phone(game, guesses, memberId, ctx) };
}

export async function deleteGame(gameId: number) {
  await partyGames.remove(gameId);
}
