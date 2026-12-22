import { db } from './client';

export interface AchievementRow {
  key: string;
  memberId: number;
  refKind: 'category' | 'question';
  refId: number;
  at: string;
}

export async function list(): Promise<AchievementRow[]> {
  return db()<AchievementRow[]>`select * from achievements order by at`;
}

export async function byRef(refKind: string, refId: number): Promise<AchievementRow[]> {
  return db()<AchievementRow[]>`select * from achievements where ref_kind = ${refKind} and ref_id = ${refId} order by key`;
}

/** Entrega un logro solo si nadie lo tiene todavía (los que lo logran a la vez lo comparten). */
export async function award(key: string, memberIds: number[], refKind: 'category' | 'question', refId: number) {
  if (!memberIds.length) return;
  await db()`
    insert into achievements (key, member_id, ref_kind, ref_id)
    select ${key}, m, ${refKind}, ${refId} from unnest(${memberIds}::int[]) as m
    where not exists (select 1 from achievements where key = ${key})
    on conflict do nothing`;
}

export async function clear() {
  await db()`delete from achievements`;
}
