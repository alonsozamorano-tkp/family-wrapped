import { db } from './client';

export type BetKind = 'category' | 'question';

export interface BetRow {
  memberId: number;
  targetKind: BetKind;
  targetId: number;
  choice: number;
}

export async function listAll(): Promise<BetRow[]> {
  return db()<BetRow[]>`select member_id, target_kind, target_id, choice from bets`;
}

export async function listForTarget(kind: BetKind, targetId: number): Promise<BetRow[]> {
  return db()<BetRow[]>`
    select member_id, target_kind, target_id, choice from bets
    where target_kind = ${kind} and target_id = ${targetId}`;
}

export async function mine(memberId: number): Promise<BetRow[]> {
  return db()<BetRow[]>`
    select member_id, target_kind, target_id, choice from bets where member_id = ${memberId}`;
}

export async function getMine(memberId: number, kind: BetKind, targetId: number): Promise<number | null> {
  const [row] = await db()<{ choice: number }[]>`
    select choice from bets where member_id = ${memberId} and target_kind = ${kind} and target_id = ${targetId}`;
  return row?.choice ?? null;
}

export async function place(memberId: number, kind: BetKind, targetId: number, choice: number) {
  await db()`
    insert into bets (member_id, target_kind, target_id, choice)
    values (${memberId}, ${kind}, ${targetId}, ${choice})
    on conflict (member_id, target_kind, target_id) do update set choice = excluded.choice, updated_at = now()`;
}

export async function clear(memberId: number, kind: BetKind, targetId: number) {
  await db()`delete from bets where member_id = ${memberId} and target_kind = ${kind} and target_id = ${targetId}`;
}

export async function countFor(kind: BetKind): Promise<{ targetId: number; n: number }[]> {
  return db()<{ targetId: number; n: number }[]>`
    select target_id, count(*)::int as n from bets where target_kind = ${kind} group by target_id`;
}
