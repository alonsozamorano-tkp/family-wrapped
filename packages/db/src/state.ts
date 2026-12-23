import type { AppState, PartyScreen } from '@fw/shared';
import { db, toJson } from './client';

export async function get(): Promise<AppState> {
  const [s] = await db()<AppState[]>`
    select party_unlocked, party_at, screen, updated_at from app_state where id = 1`;
  if (!s) throw new Error('Falta la fila de app_state. ¿Corriste las migraciones?');
  return s;
}

export async function setUnlocked(unlocked: boolean) {
  await db()`update app_state set party_unlocked = ${unlocked}, updated_at = now() where id = 1`;
}

export async function setPartyAt(partyAt: string | null) {
  await db()`update app_state set party_at = ${partyAt}, updated_at = now() where id = 1`;
}

export async function setScreen(screen: PartyScreen) {
  await db()`update app_state set screen = ${toJson(screen)}::text::jsonb, updated_at = now() where id = 1`;
}
