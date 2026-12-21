import type { ReactionItem } from '@fw/shared';
import { db } from './client';

/** Entra a la sala de la fiesta (o actualiza su "última vez visto"). */
export async function join(memberId: number) {
  await db()`
    insert into party_participants (member_id) values (${memberId})
    on conflict (member_id) do update set last_seen = now()`;
}

export async function participants(): Promise<number[]> {
  const rows = await db()<{ memberId: number }[]>`select member_id from party_participants order by joined_at`;
  return rows.map((r) => r.memberId);
}

export async function resetParticipants() {
  await db()`delete from party_participants`;
}

/** Guarda una reacción. Máximo una cada 300 ms por persona; borra las de hace más de 10 minutos. */
export async function react(memberId: number, emoji: string) {
  const sql = db();
  const recent = await sql`
    select 1 from reactions where member_id = ${memberId} and created_at > now() - interval '300 milliseconds'`;
  if (recent.length) return false;
  await sql`insert into reactions (member_id, emoji) values (${memberId}, ${emoji})`;
  if (Math.random() < 0.05) await sql`delete from reactions where created_at < now() - interval '10 minutes'`;
  return true;
}

export async function recentReactions(seconds = 8): Promise<ReactionItem[]> {
  return db()<ReactionItem[]>`
    select id::int as id, member_id, emoji from reactions
    where created_at > now() - make_interval(secs => ${seconds})
    order by id`;
}
