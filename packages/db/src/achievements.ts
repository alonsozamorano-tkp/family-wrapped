import { db } from './client';

export interface AchievementRow {
  key: string;
  memberId: number;
  refKind: 'category' | 'question' | 'game' | 'round';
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
export async function award(key: string, memberIds: number[], refKind: 'category' | 'question' | 'game' | 'round', refId: number) {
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

/** Claves de trofeos ganados que todavía no se mostraron en la tele. */
export async function unshownKeys(): Promise<string[]> {
  const rows = await db()<{ key: string }[]>`select key from achievements where shown_at is null group by key order by min(at)`;
  return rows.map((r) => r.key);
}

export async function markShown(keys: string[]) {
  if (!keys.length) return;
  await db()`update achievements set shown_at = now() where key = any(${keys}::text[]) and shown_at is null`;
}

export async function byKeys(keys: string[]): Promise<AchievementRow[]> {
  if (!keys.length) return [];
  return db()<AchievementRow[]>`select * from achievements where key = any(${keys}::text[]) order by at`;
}
