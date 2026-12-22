import { achievements, db, game, party, partyGames, settings, state } from '@fw/db';

/**
 * Modo prueba: la fiesta se abre SOLO para algunos integrantes (los "testers").
 * El resto sigue en pre-fiesta (votando, apostando) sin ver nada de lo que se revela.
 * Al terminar, se deshace todo: revelaciones, juegos, sorpresas usadas y la sala.
 */
export interface TestState {
  active: boolean;
  memberIds: number[];
  /** sorpresas de Claude lanzadas durante la prueba (vuelven a la cola al terminar) */
  roundIds: number[];
  /** juegos jugados durante la prueba (se borran al terminar) */
  gameIds: number[];
}

const EMPTY: TestState = { active: false, memberIds: [], roundIds: [], gameIds: [] };

export async function getTest(): Promise<TestState> {
  try {
    return { ...EMPTY, ...(JSON.parse((await settings.get('test')) ?? '{}') as Partial<TestState>) };
  } catch {
    return EMPTY;
  }
}

async function saveTest(t: TestState) {
  await settings.set('test', JSON.stringify(t));
}

export async function isTester(memberId: number) {
  const t = await getTest();
  return t.active && t.memberIds.includes(memberId);
}

/** ¿Este integrante ve la fiesta? (abierta para todos, o es tester de una prueba) */
export async function partyOpenFor(memberId: number) {
  const s = await state.get();
  return s.partyUnlocked || (await isTester(memberId));
}

/** ¿Este integrante puede ver lo ya revelado? Durante una prueba, solo los testers. */
export async function canSeeReveals(memberId: number) {
  return partyOpenFor(memberId);
}

export async function startTest(memberIds: number[]) {
  await saveTest({ active: true, memberIds, roundIds: [], gameIds: [] });
  await party.resetParticipants();
  await settings.set('auto_since_game', '0');
}

export async function recordTestRound(id: number) {
  const t = await getTest();
  if (t.active) await saveTest({ ...t, roundIds: [...t.roundIds, id] });
}

export async function recordTestGame(id: number) {
  const t = await getTest();
  if (t.active) await saveTest({ ...t, gameIds: [...t.gameIds, id] });
}

/** Termina la prueba y deja todo como estaba antes. */
export async function endTest() {
  const t = await getTest();
  // Antes de la fiesta nada está revelado de verdad: todo lo revelado vino de la prueba.
  if (!(await state.get()).partyUnlocked) {
    await db()`update categories set phase = 'voting' where phase = 'revealed'`;
    await db()`update profile_questions set phase = 'open' where phase = 'revealed'`;
    await achievements.clear();
  }
  for (const id of t.roundIds) await game.requeue(id);
  for (const id of t.gameIds) await partyGames.remove(id);
  await party.resetParticipants();
  await settings.set('auto_since_game', '0');
  await saveTest(EMPTY);
  await state.setScreen({ type: 'welcome' });
}

/**
 * Para quien no es tester durante una prueba: lo "revelado" se ve como si no lo estuviera
 * (así nadie ve resultados de la prueba). Fuera de una prueba, no cambia nada.
 */
export function hideReveals<T extends { phase: string }>(items: T[], show: boolean, asPhase: T['phase']): T[] {
  if (show) return items;
  return items.map((i) => (i.phase === 'revealed' ? { ...i, phase: asPhase } : i));
}
