import type { Participant } from '@fw/shared';
import { db } from './client';

/** Entra a la sala de la fiesta. "Última vez visto" se actualiza como máximo cada 30 s (menos escrituras). */
export async function join(memberId: number) {
  await db()`
    insert into party_participants (member_id) values (${memberId})
    on conflict (member_id) do update set last_seen = now()
    where party_participants.last_seen < now() - interval '30 seconds'`;
}

/** Quién entró a la sala y si está conectado ahora (lo vimos en los últimos 75 s). */
export async function participants(): Promise<Participant[]> {
  return db()<Participant[]>`
    select member_id, last_seen > now() - interval '75 seconds' as online
    from party_participants order by joined_at`;
}

export async function resetParticipants() {
  await db()`delete from party_participants`;
}

