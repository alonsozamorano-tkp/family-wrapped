// Cola de "Adivina quién es" preparados por Claude (a quién y con qué pistas).
// Las preguntas (conclusión / ¿quién dijo esto?) van en game_rounds; ambas comparten el mismo orden.
import { settings } from '@fw/db';
import type { GuessWhoPlan } from '@fw/shared';

const KEY = 'ai_guess_who_queue';

export async function guessWhoQueue(): Promise<GuessWhoPlan[]> {
  try {
    const list = JSON.parse((await settings.get(KEY)) ?? '[]') as GuessWhoPlan[];
    return Array.isArray(list) ? list.sort((a, b) => a.order - b.order) : [];
  } catch {
    return [];
  }
}

export async function saveGuessWhoQueue(list: GuessWhoPlan[]) {
  await settings.set(KEY, JSON.stringify(list.sort((a, b) => a.order - b.order)));
}

/** Saca el plan con este orden de la cola. */
export async function takeGuessWho(order: number): Promise<GuessWhoPlan | null> {
  const list = await guessWhoQueue();
  const plan = list.find((p) => p.order === order) ?? null;
  if (plan) await saveGuessWhoQueue(list.filter((p) => p !== plan));
  return plan;
}

/** Lo devuelve a la cola (al terminar una prueba). */
export async function requeueGuessWho(plan: GuessWhoPlan) {
  const list = (await guessWhoQueue()).filter((p) => p.order !== plan.order);
  await saveGuessWhoQueue([...list, plan]);
}

export async function removeGuessWho(order: number) {
  await saveGuessWhoQueue((await guessWhoQueue()).filter((p) => p.order !== order));
}
