import { achievements, db, game, party, partyGames, settings, state } from '@fw/db';
import type { GuessWhoPlan } from '@fw/shared';
import { requeueGuessWho } from './gamePlan';

/**
 * Modo prueba: la fiesta se abre SOLO para algunos integrantes (los "testers").
 * Lo que se revela en la prueba NO se marca como revelado en la base: se anota aquí aparte
 * (revealedCats / revealedQs). Así nadie pierde votaciones ni acciones: todos siguen votando,
 * apostando y nominando. La tele, los puntos y los trofeos leen estas revelaciones "virtuales".
 * Al terminar, se deshace todo: revelaciones, trofeos, juegos, sorpresas usadas y la sala.
 */
export interface TestState {
  active: boolean;
  memberIds: number[];
  /** sorpresas de Claude lanzadas durante la prueba (vuelven a la cola al terminar) */
  roundIds: number[];
  /** juegos jugados durante la prueba (se borran al terminar) */
  gameIds: number[];
  /** premios y preguntas revelados en la prueba: id → cuándo (sin tocar la base) */
  revealedCats: Record<string, string>;
  revealedQs: Record<string, string>;
}

const EMPTY: TestState = { active: false, memberIds: [], roundIds: [], gameIds: [], revealedCats: {}, revealedQs: {} };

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

/** ¿Hay una prueba en curso antes de la fiesta real? (ahí las revelaciones son virtuales) */
export async function testRevealsActive() {
  return (await getTest()).active && !(await state.get()).partyUnlocked;
}

/** Anota una revelación de la prueba (en vez de cerrar el premio o la pregunta). */
export async function recordTestReveal(kind: 'category' | 'question', id: number) {
  const t = await getTest();
  const at = new Date().toISOString();
  if (kind === 'category') t.revealedCats = { ...t.revealedCats, [id]: t.revealedCats[id] ?? at };
  else t.revealedQs = { ...t.revealedQs, [id]: t.revealedQs[id] ?? at };
  await saveTest(t);
}

/**
 * Para la fiesta (tele, puntos, trofeos): marca como reveladas las cosas reveladas en la prueba.
 * Fuera de una prueba devuelve la lista tal cual.
 */
export async function withTestReveals<T extends { id: number; phase: string; revealedAt?: string | null }>(
  items: T[],
  kind: 'category' | 'question',
): Promise<T[]> {
  const t = await getTest();
  if (!t.active) return items;
  const map = kind === 'category' ? t.revealedCats : t.revealedQs;
  if (!map || !Object.keys(map).length) return items;
  return items.map((i) => (map[i.id] ? { ...i, phase: 'revealed' as T['phase'], revealedAt: map[i.id] } : i));
}

export async function startTest(memberIds: number[]) {
  await saveTest({ ...EMPTY, active: true, memberIds });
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
  for (const id of t.gameIds) {
    // Un "Adivina quién es" preparado por Claude vuelve a su cola
    const g = await partyGames.get(id);
    const plan = (g?.state as { plan?: GuessWhoPlan } | undefined)?.plan;
    if (plan) await requeueGuessWho(plan);
    await partyGames.remove(id);
  }
  await party.resetParticipants();
  await settings.set('auto_since_game', '0');
  await saveTest(EMPTY);
  await settings.set('auto_history', '[]');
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
