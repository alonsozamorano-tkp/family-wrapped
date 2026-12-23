import { db, toJson } from './client';

export interface PartyGame<S = Record<string, unknown>> {
  id: number;
  kind: string;
  status: 'playing' | 'finished';
  state: S;
  winnerId: number | null;
  points: number;
  createdAt: string;
  finishedAt: string | null;
}

export interface GameGuess {
  gameId: number;
  memberId: number;
  choice: number;
  correct: boolean;
  at: string;
}

export async function create<S>(kind: string, state: S, points = 1): Promise<PartyGame<S>> {
  const [g] = await db()<PartyGame<S>[]>`
    insert into party_games (kind, state, points) values (${kind}, ${toJson(state)}::text::jsonb, ${points}) returning *`;
  return g!;
}

export async function get<S = Record<string, unknown>>(id: number): Promise<PartyGame<S> | null> {
  const [g] = await db()<PartyGame<S>[]>`select * from party_games where id = ${id}`;
  return g ?? null;
}

export async function list(): Promise<PartyGame[]> {
  return db()<PartyGame[]>`select * from party_games order by id desc limit 50`;
}

export async function setState<S>(id: number, state: S) {
  await db()`update party_games set state = ${toJson(state)}::text::jsonb where id = ${id}`;
}

/** Termina el juego. Solo el primero que llega gana (si ya terminó, devuelve false). */
export async function finish(id: number, winnerId: number | null): Promise<boolean> {
  const rows = await db()`
    update party_games set status = 'finished', winner_id = ${winnerId}, finished_at = now()
    where id = ${id} and status = 'playing' returning id`;
  return rows.length > 0;
}

export async function remove(id: number) {
  await db()`delete from party_games where id = ${id}`;
}

export async function guesses(id: number): Promise<GameGuess[]> {
  return db()<GameGuess[]>`select * from party_game_guesses where game_id = ${id} order by at`;
}

/** Registra un intento. Devuelve false si la persona ya había intentado. */
export async function addGuess(id: number, memberId: number, choice: number, correct: boolean): Promise<boolean> {
  const rows = await db()`
    insert into party_game_guesses (game_id, member_id, choice, correct) values (${id}, ${memberId}, ${choice}, ${correct})
    on conflict do nothing returning member_id`;
  return rows.length > 0;
}

/** Ganadores de juegos terminados (para la tabla de puntos). */
export async function winners(): Promise<{ memberId: number; points: number }[]> {
  return db()<{ memberId: number; points: number }[]>`
    select winner_id as member_id, points from party_games where status = 'finished' and winner_id is not null`;
}
