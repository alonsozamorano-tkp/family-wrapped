import type { GameRound, GameRoundWithCount, LeaderboardRow, RoundChoice, RoundKind, RoundStatus } from '@fw/shared';
import { db, toJson } from './client';

export interface NewRound {
  status?: RoundStatus;
  sortOrder?: number;
  kind: RoundKind;
  prompt: string;
  detail: Record<string, unknown>;
  choices: RoundChoice[];
  correctChoice: number | null;
  excludedMemberId: number | null;
  points: number;
}

export async function create(r: NewRound): Promise<GameRound> {
  const [row] = await db()<GameRound[]>`
    insert into game_rounds (kind, prompt, detail, choices, correct_choice, excluded_member_id, points, status, sort_order)
    values (${r.kind}, ${r.prompt}, ${toJson(r.detail)}::text::jsonb, ${toJson(r.choices)}::text::jsonb,
      ${r.correctChoice}, ${r.excludedMemberId}, ${r.points}, ${r.status ?? 'open'}, ${r.sortOrder ?? 0})
    returning *`;
  return row!;
}

export async function list(): Promise<GameRoundWithCount[]> {
  return db()<GameRoundWithCount[]>`
    select r.*, (select count(*)::int from game_answers a where a.round_id = r.id) as answer_count
    from game_rounds r where r.status <> 'queued' order by r.id desc`;
}

export async function get(id: number): Promise<GameRound | null> {
  const [r] = await db()<GameRound[]>`select * from game_rounds where id = ${id}`;
  return r ?? null;
}

export async function setStatus(id: number, status: RoundStatus) {
  await db()`update game_rounds set status = ${status} where id = ${id}`;
}

/** Al revelar una categoría, se revelan sus rondas de predicción. */
export async function revealPredictionsFor(categoryId: number) {
  await db()`
    update game_rounds set status = 'revealed'
    where kind = 'predict' and status <> 'revealed' and (detail->>'categoryId')::int = ${categoryId}`;
}

export async function remove(id: number) {
  await db()`delete from game_rounds where id = ${id}`;
}

export async function answer(roundId: number, memberId: number, choice: number) {
  await db()`
    insert into game_answers (round_id, member_id, choice) values (${roundId}, ${memberId}, ${choice})
    on conflict (round_id, member_id) do update set choice = excluded.choice, created_at = now()`;
}

export async function answers(roundId: number): Promise<{ memberId: number; choice: number }[]> {
  return db()<{ memberId: number; choice: number }[]>`
    select member_id, choice from game_answers where round_id = ${roundId} order by created_at`;
}

export async function myAnswer(roundId: number, memberId: number): Promise<number | null> {
  const [a] = await db()<{ choice: number }[]>`
    select choice from game_answers where round_id = ${roundId} and member_id = ${memberId}`;
  return a?.choice ?? null;
}

/** Ids de integrantes que ya tuvieron una ronda "¿de quién es esta música?". */
export async function usedMusicMembers(): Promise<number[]> {
  const rows = await db()<{ memberId: number }[]>`
    select distinct (detail->>'memberId')::int as member_id from game_rounds where kind = 'music'`;
  return rows.map((r) => r.memberId);
}

/** Puntaje: suma de puntos de las rondas reveladas donde acertaste. */
export async function leaderboard(): Promise<LeaderboardRow[]> {
  return db()<LeaderboardRow[]>`
    select m.id, m.name, m.emoji, m.color, member_photo(m.id) as photo_url,
      coalesce(sum(r.points) filter (where a.choice = r.correct_choice), 0)::int as points,
      (count(*) filter (where a.choice = r.correct_choice))::int as correct
    from members m
    left join game_answers a on a.member_id = m.id
    left join game_rounds r on r.id = a.round_id and r.status = 'revealed' and r.correct_choice is not null and r.kind <> 'ai'
    group by m.id
    order by points desc, correct desc, m.name`;
}

// ───────────── Sorpresas de Claude ─────────────

export async function queued(): Promise<GameRound[]> {
  return db()<GameRound[]>`select * from game_rounds where kind = 'ai' and status = 'queued' order by sort_order, id`;
}

export async function deleteQueued() {
  await db()`delete from game_rounds where kind = 'ai' and status = 'queued'`;
}

/** Saca la siguiente sorpresa de la cola y la abre para responder. */
export async function openNextQueued(): Promise<GameRound | null> {
  const [r] = await db()<GameRound[]>`
    update game_rounds set status = 'open', created_at = now()
    where id = (select id from game_rounds where kind = 'ai' and status = 'queued' order by sort_order, id limit 1)
    returning *`;
  return r ?? null;
}

/** Sorpresas reveladas con sus respuestas (para la tabla de puntajes). */
export async function revealedSurprises(): Promise<{ round: GameRound; answers: { memberId: number; choice: number }[] }[]> {
  const rounds = await db()<GameRound[]>`select * from game_rounds where kind = 'ai' and status = 'revealed'`;
  if (!rounds.length) return [];
  const answers = await db()<{ roundId: number; memberId: number; choice: number }[]>`
    select a.round_id, a.member_id, a.choice from game_answers a
    join game_rounds r on r.id = a.round_id where r.kind = 'ai' and r.status = 'revealed'`;
  return rounds.map((round) => ({ round, answers: answers.filter((a) => a.roundId === round.id) }));
}

/** Devuelve una sorpresa a la cola (y borra sus respuestas). Se usa al terminar una prueba. */
export async function requeue(id: number) {
  await db()`delete from game_answers where round_id = ${id}`;
  await db()`update game_rounds set status = 'queued' where id = ${id} and kind = 'ai'`;
}
