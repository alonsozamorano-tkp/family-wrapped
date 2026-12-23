import { achievements, game, settings, state, timeline } from '@fw/db';
import type { PartyScreen } from '@fw/shared';
import { getAiSettings, hasApiKey, scheduleNext } from './ai';
import { ApiError } from './api';
import { gameAction, gameControl, listGames, startGame } from './games';
import { applyScreen, launchSurprise, pendingItems, startPicker } from './server';
import { INTRO_SLIDES } from './intro';
import { getTest, startTest } from './testMode';

/**
 * Modo automático de la fiesta: el admin solo toca "Siguiente".
 * Va mostrando premios al azar (ruleta o tragamonedas → presentación → nominados → resultados)
 * y cada N revelaciones intercala un juego (Adivina quién es o una sorpresa de Claude).
 * Después de cada juego muestra la tabla de puntos. Cuando no queda nada, la tabla final.
 */

export interface AutoSettings {
  /** cada cuántas revelaciones va un juego (0 = sin juegos) */
  gameEvery: number;
  include: 'all' | 'categories' | 'questions' | 'demo';
  /** mostrar la tabla de puntos después de cada juego */
  leaderboardAfterGame: boolean;
  /** cuándo mostrar la línea del año (una vez por fiesta) */
  timeline: 'middle' | 'after_intro' | 'off';
}

const DEFAULTS: AutoSettings = { gameEvery: 3, include: 'all', leaderboardAfterGame: true, timeline: 'middle' };

export async function getAutoSettings(): Promise<AutoSettings> {
  try {
    return { ...DEFAULTS, ...(JSON.parse((await settings.get('auto')) ?? '{}') as Partial<AutoSettings>) };
  } catch {
    return DEFAULTS;
  }
}

export async function saveAutoSettings(patch: Partial<AutoSettings>) {
  await settings.set('auto', JSON.stringify({ ...(await getAutoSettings()), ...patch }));
}

async function sinceGame() {
  return Number((await settings.get('auto_since_game')) ?? 0);
}
const setSinceGame = (n: number) => settings.set('auto_since_game', String(n));

/** Juegos que se pueden lanzar ahora (en orden aleatorio, evitando repetir el último tipo). */
async function availableGames(): Promise<('guess_who' | 'surprise')[]> {
  const [games, ai, queue, last] = await Promise.all([listGames(), getAiSettings(), game.queued(), settings.get('auto_last_game')]);
  const out: ('guess_who' | 'surprise')[] = [];
  if (games.find((g) => g.kind === 'guess_who')?.available) out.push('guess_who');
  if (ai.enabled && queue.length > 0) out.push('surprise');
  out.sort(() => Math.random() - 0.5);
  // Si hay de los dos, no repetimos el mismo tipo dos veces seguidas.
  if (out.length > 1 && out[0] === last) out.reverse();
  return out;
}

async function launchGame(): Promise<boolean> {
  for (const kind of await availableGames()) {
    try {
      if (kind === 'guess_who') await startGame('guess_who');
      else if (!(await launchSurprise())) continue;
      await settings.set('auto_last_game', kind);
      await setSinceGame(0);
      return true;
    } catch {
      /* si uno falla, probamos el otro */
    }
  }
  return false;
}

/** Lo siguiente "nuevo": un juego si toca, si no la ruleta con un premio al azar; o la tabla final. */
/** ¿Toca la línea del año? (una vez: justo después de la presentación, o a mitad de los premios) */
async function timelineDue(cfg: AutoSettings, pendingCount: number) {
  if (cfg.timeline === 'off' || (await settings.get('auto_timeline_done')) === '1') return false;
  if (!(await timeline.photoUrls()).length) return false;
  if (cfg.timeline === 'after_intro') return true;
  let total = Number((await settings.get('auto_total')) ?? 0);
  if (!total) {
    total = pendingCount;
    await settings.set('auto_total', String(total));
  }
  return total > 0 && pendingCount <= Math.ceil(total / 2);
}

async function nextItem() {
  const cfg = await getAutoSettings();
  const pending = await pendingItems(cfg.include);
  if (await timelineDue(cfg, pending.length)) {
    await settings.set('auto_timeline_done', '1');
    await applyScreen({ type: 'timeline', startedAt: new Date().toISOString() });
    return;
  }
  if (cfg.gameEvery > 0 && (await sinceGame()) >= cfg.gameEvery && (await launchGame())) return;
  if (!pending.length) {
    await applyScreen({ type: 'final' });
    return;
  }
  await startPicker(Math.random() < 0.5 ? 'wheel' : 'slot', cfg.include, { surprises: false });
}

async function afterReveal() {
  await setSinceGame((await sinceGame()) + 1);
}

/**
 * Si hay trofeos recién ganados que todavía no se mostraron, los pone en la tele ("TROFEO COMPLETADO").
 * Se marcan como mostrados: cada trofeo sale una sola vez en toda la fiesta.
 */
export async function showTrophies(then: 'next' | 'leaderboard' = 'next'): Promise<boolean> {
  const keys = await achievements.unshownKeys();
  if (!keys.length) return false;
  await achievements.markShown(keys);
  await applyScreen({ type: 'trophy', keys, then });
  return true;
}

async function afterGame() {
  const cfg = await getAutoSettings();
  if (cfg.leaderboardAfterGame) await applyScreen({ type: 'leaderboard' });
  else await nextItem();
}

/** Qué hará el botón "Siguiente" con lo que está en pantalla (sin hacer nada). */
export async function nextLabel(screen: PartyScreen): Promise<string> {
  switch (screen.type) {
    case 'picker':
      return `Presentar: ${screen.items[screen.chosen]?.title ?? ''}`;
    case 'category':
      if (screen.step === 'intro') return 'Mostrar nominados';
      if (screen.step === 'nominees') return 'Revelar resultados';
      return (await achievements.unshownKeys()).length ? '🏆 Trofeo completado' : 'Siguiente premio o juego';
    case 'question':
      if (screen.step === 'intro') return 'Revelar resultados';
      return (await achievements.unshownKeys()).length ? '🏆 Trofeo completado' : 'Siguiente premio o juego';
    case 'trophy':
      return screen.then === 'leaderboard' ? 'Ver tabla de puntos' : 'Siguiente premio o juego';
    case 'timeline':
      return 'Siguiente premio o juego';
    case 'intro':
      return screen.slide < INTRO_SLIDES - 1 ? `Siguiente diapositiva (${screen.slide + 2}/${INTRO_SLIDES})` : '¡Empezar los premios!';
    case 'lobby':
      return (await settings.get('auto_intro_done')) === '1' ? 'Siguiente premio o juego' : 'Empezar la presentación';
    case 'round': {
      const r = await game.get(screen.roundId);
      if (!r) return 'Siguiente';
      if (r.status === 'open') return 'Cerrar respuestas';
      if (r.status === 'closed') return 'Revelar la respuesta';
      return (await achievements.unshownKeys()).length ? '🏆 Trofeo completado' : 'Ver tabla de puntos';
    }
    case 'game': {
      const c = await gameControl(screen.gameId).catch(() => null);
      if (!c || c.status === 'finished') return (await achievements.unshownKeys()).length ? '🏆 Trofeo completado' : 'Ver tabla de puntos';
      return (c.actions.find((a) => a.primary) ?? c.actions[0])?.label ?? 'Siguiente';
    }
    case 'final':
      return 'La fiesta terminó';
    default:
      return 'Siguiente premio o juego';
  }
}

/** Avanza un paso. */
export async function advance() {
  const s = await state.get();
  if (!s.partyUnlocked && !(await getTest()).active) throw new ApiError(400, 'Primero abre la fiesta (o empieza una prueba)');
  const screen = s.screen;

  switch (screen.type) {
    case 'picker': {
      const item = screen.items[screen.chosen];
      if (!item) return nextItem();
      return applyScreen(
        item.kind === 'category' ? { type: 'category', categoryId: item.id, step: 'intro' } : { type: 'question', questionId: item.id, step: 'intro' },
      );
    }
    case 'category':
      if (screen.step === 'intro') return applyScreen({ ...screen, step: 'nominees' });
      if (screen.step === 'nominees') {
        await applyScreen({ ...screen, step: 'results' });
        return afterReveal();
      }
      if (await showTrophies('next')) return;
      return nextItem();
    case 'question':
      if (screen.step === 'intro') {
        await applyScreen({ ...screen, step: 'results' });
        return afterReveal();
      }
      if (await showTrophies('next')) return;
      return nextItem();
    case 'trophy': {
      const cfg = await getAutoSettings();
      if (screen.then === 'leaderboard' && cfg.leaderboardAfterGame) return applyScreen({ type: 'leaderboard' });
      return nextItem();
    }
    case 'round': {
      const r = await game.get(screen.roundId);
      if (!r || r.status === 'revealed') {
        if (await showTrophies('leaderboard')) return;
        return afterGame();
      }
      return game.setStatus(r.id, r.status === 'open' ? 'closed' : 'revealed');
    }
    case 'game': {
      const c = await gameControl(screen.gameId).catch(() => null);
      if (!c || c.status === 'finished') {
        if (await showTrophies('leaderboard')) return;
        return afterGame();
      }
      const action = c.actions.find((a) => a.primary) ?? c.actions[0];
      if (action) return gameAction(screen.gameId, action.key);
      return afterGame();
    }
    case 'intro':
      if (screen.slide < INTRO_SLIDES - 1) return applyScreen({ type: 'intro', slide: screen.slide + 1 });
      await settings.set('auto_intro_done', '1');
      return nextItem();
    case 'final':
      throw new ApiError(400, 'La fiesta ya terminó');
    default:
      // Antes del primer premio, la presentación (una vez por fiesta).
      if ((await settings.get('auto_intro_done')) !== '1') return applyScreen({ type: 'intro', slide: 0 });
      return nextItem();
  }
}

/** Lo que sale una sola vez por fiesta (presentación, línea del año) vuelve a estar pendiente. */
async function resetOnce() {
  await settings.set('auto_intro_done', '0');
  await settings.set('auto_timeline_done', '0');
  await settings.set('auto_total', '0');
}

/** Abre la fiesta: libera los celulares y muestra la sala de espera. */
export async function startParty() {
  await state.setUnlocked(true);
  await scheduleNext();
  await setSinceGame(0);
  await resetOnce();
  await applyScreen({ type: 'lobby' });
  // Si hay API key de Claude, el panel genera las sorpresas en segundo plano.
  const ai = await getAiSettings();
  return { needsAi: ai.enabled && hasApiKey() };
}

/** Prueba: la fiesta se abre solo para estos integrantes (el resto sigue en pre-fiesta). */
export async function startTestParty(memberIds: number[]) {
  if ((await state.get()).partyUnlocked) throw new ApiError(400, 'La fiesta ya está abierta para todos');
  await startTest(memberIds);
  await resetOnce();
  await applyScreen({ type: 'lobby' });
}
