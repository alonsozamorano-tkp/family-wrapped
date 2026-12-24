import { achievements, categories, defaultPhotos, game, profile, settings, state, timeline } from '@fw/db';
import type { ClauditoGame, PartyScreen } from '@fw/shared';
import { getAiSettings, hasApiKey, scheduleNext } from './ai';
import { ApiError } from './api';
import { FINAL_TIMES } from './finalShow';
import { gameAction, gameControl, listGames, startGame } from './games';
import { applyScreen, launchSurprise, pendingItems, startPicker } from './server';
import { INTRO_SLIDES } from './intro';
import { getTest, startTest, withTestReveals } from './testMode';
import { guessWhoQueue, takeGuessWho } from './gamePlan';

/**
 * Presentación (diapositivas: nada avanza solo, cada "Siguiente" pasa a la próxima):
 *   1. Bienvenida (intro 0) y "Fue un año difícil…" (intro 1)
 *   2. Dedicatoria a Kitty (si hay fotos de Kitty) y "¡De vuelta a la fiesta!"
 *   3. Nuestro 2026: portada → un día por "Siguiente" → zoom out al año y su frase
 *   4. Cómo funciona la noche, puntos, el celular y "¡Empecemos!" (intro 2 a 5)
 *   5. Premios y juegos
 */
const INTRO_MESSAGE_LAST = 1;

async function hasKitty() {
  return (await defaultPhotos.urls('kitty')).length > 0;
}
async function timelineDays() {
  const cfg = await getAutoSettings();
  if (cfg.timeline === 'off') return 0;
  return new Set((await timeline.list(null)).map((r) => r.eventDate)).size;
}
/** Después del mensaje de bienvenida: Kitty → vuelta → progreso → Nuestro 2026 → reglas (lo que exista). */
async function afterIntroMessage(): Promise<PartyScreen> {
  if (await hasKitty()) return { type: 'kitty' };
  return afterBack();
}
/** Después de la vuelta a la fiesta (o del mensaje, si no hay Kitty): progreso → Nuestro 2026 → reglas. */
async function afterBack(): Promise<PartyScreen> {
  if ((await settings.get('auto_progress_done')) !== '1') return { type: 'progress' };
  return afterProgress();
}
async function afterProgress(): Promise<PartyScreen> {
  if ((await timelineDays()) > 0 && (await settings.get('auto_timeline_done')) !== '1') return { type: 'timeline', step: -1 };
  return { type: 'intro', slide: INTRO_MESSAGE_LAST + 1 };
}
const labelFor = (next: PartyScreen) =>
  next.type === 'kitty' ? 'Dedicatoria a Kitty 🐾' : next.type === 'progress' ? '📊 ¿Quién usó más la app?' : next.type === 'timeline' ? 'Empezar Nuestro 2026' : 'Cómo funciona la noche';
/** Al terminar Nuestro 2026: las reglas (si la presentación no terminó) o el siguiente premio/juego. */
async function afterTimeline() {
  await settings.set('auto_timeline_done', '1');
  if ((await settings.get('auto_intro_done')) !== '1') return applyScreen({ type: 'intro', slide: INTRO_MESSAGE_LAST + 1 });
  return nextItem();
}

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
  /** Nuestro 2026 en la presentación ('middle' y 'after_intro' quedan por compatibilidad: ambos = mostrar) */
  timeline: 'middle' | 'after_intro' | 'off';
}

const DEFAULTS: AutoSettings = { gameEvery: 3, include: 'all', leaderboardAfterGame: true, timeline: 'after_intro' };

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

/** Cada cuántas revelaciones toca el próximo juego (al azar entre gameEvery-1 y gameEvery: 3 → cada 2 o 3). */
async function gameGap(cfg: AutoSettings): Promise<number> {
  const saved = Number(await settings.get('auto_game_gap'));
  if (Number.isFinite(saved) && saved > 0) return saved;
  return Math.max(1, cfg.gameEvery - 1);
}

async function afterGameLaunched() {
  const cfg = await getAutoSettings();
  const min = Math.max(1, cfg.gameEvery - 1);
  const gap = min + Math.floor(Math.random() * (Math.max(min, cfg.gameEvery) - min + 1));
  await Promise.all([setSinceGame(0), settings.set('auto_game_gap', String(gap))]);
}

/**
 * Lanza el siguiente juego en el orden que armó Claude (Adivina quién es, conclusiones, ¿quién dijo esto?).
 * Si no hay juegos de Claude, un "Adivina quién es" automático (si se cumplen las condiciones).
 */
async function launchGame(): Promise<boolean> {
  const ai = await getAiSettings();
  if (ai.enabled) {
    for (let tries = 0; tries < 6; tries++) {
      const [rounds, plans] = await Promise.all([game.queued(), guessWhoQueue()]);
      const r = rounds[0];
      const p = plans[0];
      if (!r && !p) break;
      try {
        if (p && (!r || p.order < (r.sortOrder ?? Infinity))) {
          await takeGuessWho(p.order);
          await startGame('guess_who', { plan: p });
        } else if (!(await launchSurprise())) {
          continue;
        }
        await afterGameLaunched();
        return true;
      } catch {
        /* un juego que no cuadra (ya salió de la cola): probamos el siguiente */
      }
    }
  }
  try {
    if ((await listGames()).find((g) => g.kind === 'guess_who')?.available) {
      await startGame('guess_who');
      await afterGameLaunched();
      return true;
    }
  } catch {
    /* sin juego esta vez */
  }
  return false;
}

/** Qué juego saldría ahora (sin sacarlo de la cola), para el anuncio JUEGO CLAUDITO. */
async function peekGame(): Promise<ClauditoGame | null> {
  const ai = await getAiSettings();
  if (ai.enabled) {
    const [rounds, plans] = await Promise.all([game.queued(), guessWhoQueue()]);
    const r = rounds[0];
    const p = plans[0];
    if (p && (!r || p.order < (r.sortOrder ?? Infinity))) return 'guess_who';
    if (r) {
      const d = r.detail as { answerType?: string; style?: string };
      if (d.style === 'who_said' || d.style === 'most_likely') return d.style;
      return d.answerType === 'number' ? 'number' : 'conclusion';
    }
  }
  try {
    if ((await listGames()).find((g) => g.kind === 'guess_who')?.available) return 'guess_who';
  } catch {
    /* sin juego */
  }
  return null;
}

/** Lo siguiente "nuevo": un juego si toca (con su anuncio), si no la ruleta con un premio al azar; o la tabla final. */
async function nextItem() {
  const cfg = await getAutoSettings();
  const pending = await pendingItems(cfg.include);
  if (cfg.gameEvery > 0 && (await sinceGame()) >= (await gameGap(cfg))) {
    const g = await peekGame();
    if (g) {
      // Antes de cada juego: "JUEGO CLAUDITO" (con Siguiente empieza el juego)
      const n = (Number(await settings.get('claudito_n')) || 0) + 1;
      await settings.set('claudito_n', String(n));
      await applyScreen({ type: 'claudito', game: g, n });
      return;
    }
  }
  if (!pending.length) {
    await applyScreen({ type: 'final' });
    return;
  }
  // Siempre el sorteo tipo tragamonedas (gustó más que la ruleta)
  await startPicker('slot', cfg.include, { surprises: false });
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
  // Sin tabla de puntos a mitad de la fiesta: los puntos se ven recién en el gran final
  await nextItem();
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
      return 'Siguiente premio o juego';
    case 'timeline': {
      const n = await timelineDays();
      const step = screen.step ?? -1;
      if (step < 0) return n ? 'Primer día' : 'Seguir';
      if (step < n - 1) return `Siguiente día (${step + 2}/${n})`;
      if (step === n - 1) return 'Ver el año completo';
      return (await settings.get('auto_intro_done')) === '1' ? 'Siguiente premio o juego' : 'Cómo funciona la noche';
    }
    case 'kitty':
      return '¡Volver a la fiesta!';
    case 'back':
      return labelFor(await afterBack());
    case 'progress':
      return labelFor(await afterProgress());
    case 'claudito':
      return '▶ ¡Ver el juego!';
    case 'intro':
      if (screen.slide === INTRO_MESSAGE_LAST) return labelFor(await afterIntroMessage());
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
    case 'final': {
      const step = screen.step ?? 'show';
      if (step === 'show') return '🏅 Ver los logros de la noche';
      if (step === 'awards') return '📊 Ver la tabla completa';
      return 'La fiesta terminó';
    }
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
      // (la tabla de puntos ya no se muestra a mitad de la fiesta)
      return nextItem();
    }
    case 'round': {
      const r = await game.get(screen.roundId);
      if (!r || r.status === 'revealed') {
        if (await showTrophies('next')) return;
        return afterGame();
      }
      return game.setStatus(r.id, r.status === 'open' ? 'closed' : 'revealed');
    }
    case 'game': {
      const c = await gameControl(screen.gameId).catch(() => null);
      if (!c || c.status === 'finished') {
        if (await showTrophies('next')) return;
        return afterGame();
      }
      const action = c.actions.find((a) => a.primary) ?? c.actions[0];
      if (action) return gameAction(screen.gameId, action.key);
      return afterGame();
    }
    case 'intro':
      if (screen.slide === INTRO_MESSAGE_LAST && (await settings.get('auto_intro_done')) !== '1') return applyScreen(await afterIntroMessage());
      if (screen.slide < INTRO_SLIDES - 1) return applyScreen({ type: 'intro', slide: screen.slide + 1 });
      await settings.set('auto_intro_done', '1');
      return nextItem();
    case 'kitty':
      return applyScreen({ type: 'back' });
    case 'back':
      return applyScreen(await afterBack());
    case 'claudito':
      if (await launchGame()) return;
      // No se pudo lanzar: seguimos con los premios
      await setSinceGame(0);
      return nextItem();
    case 'progress':
      await settings.set('auto_progress_done', '1');
      return applyScreen(await afterProgress());
    case 'timeline': {
      const n = await timelineDays();
      const step = screen.step ?? -1;
      // Un día por "Siguiente"; después del último, el zoom out con la frase del año (step = n)
      if (step < n) return applyScreen({ type: 'timeline', step: step + 1 });
      return afterTimeline();
    }
    case 'final': {
      // Final en 3 pasos: show (carrera → Oscars → ganador, se queda celebrando) → logros → tabla completa
      const step = screen.step ?? 'show';
      if (step === 'show') {
        const elapsed = (Date.now() - Date.parse(s.updatedAt)) / 1000;
        if (elapsed < FINAL_TIMES.race + FINAL_TIMES.oscars) throw new ApiError(400, 'Espera a que se anuncie al ganador');
        return applyScreen({ type: 'final', step: 'awards' });
      }
      if (step === 'awards') return applyScreen({ type: 'final', step: 'table' });
      throw new ApiError(400, 'La fiesta ya terminó');
    }
    default:
      // Antes del primer premio, la presentación (una vez por fiesta).
      if ((await settings.get('auto_intro_done')) !== '1') return applyScreen({ type: 'intro', slide: 0 });
      return nextItem();
  }
}

// ───────── Volver atrás: historial de pantallas (para ver algo de nuevo) ─────────
const HISTORY = 'auto_history';
async function readHistory(): Promise<PartyScreen[]> {
  try {
    const list = JSON.parse((await settings.get(HISTORY)) ?? '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
/** Guarda la pantalla que se deja (máx. 80). */
export async function pushHistory(screen: PartyScreen) {
  const list = await readHistory();
  const last = list[list.length - 1];
  if (last && JSON.stringify(last) === JSON.stringify(screen)) return;
  await settings.set(HISTORY, JSON.stringify([...list, screen].slice(-80)));
}
/** Vuelve a la pantalla anterior tal cual estaba (no deshace revelaciones ni puntos). */
export async function goBack() {
  const list = await readHistory();
  const prev = list.pop();
  if (!prev) throw new ApiError(400, 'No hay una diapositiva anterior');
  await settings.set(HISTORY, JSON.stringify(list));
  await state.setScreen(prev);
}

/** Lo que sale una sola vez por fiesta (presentación, Nuestro 2026) vuelve a estar pendiente. */
async function resetOnce() {
  await settings.set(HISTORY, '[]');
  await settings.set('auto_intro_done', '0');
  await settings.set('auto_timeline_done', '0');
  await settings.set('auto_progress_done', '0');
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
  // La prueba usa los datos reales (si quedó en "Solo eventos de PRUEBA", vuelve a todo)
  if ((await getAutoSettings()).include === 'demo') await saveAutoSettings({ include: 'all' });
  await applyScreen({ type: 'lobby' });
}

/** Premios + preguntas revelados en esta fiesta (en una prueba, los de la prueba). */
export async function revealedSoFar(): Promise<number> {
  const [cats, qs] = await Promise.all([categories.listAll(), profile.listQuestions()]);
  const [c, q] = await Promise.all([withTestReveals(cats, 'category'), withTestReveals(qs, 'question')]);
  return c.filter((x) => x.phase === 'revealed').length + q.filter((x) => x.phase === 'revealed').length;
}

/** Desde cuántas rondas aparece el botón "Terminar fiesta". */
export const FINISH_AFTER = 2;

/** "Terminar fiesta": salta directo al anuncio de resultados. */
export async function finishParty() {
  const s = await state.get();
  if (!s.partyUnlocked && !(await getTest()).active) throw new ApiError(400, 'La fiesta no ha empezado');
  if (s.screen.type === 'final') throw new ApiError(400, 'Ya estamos en los resultados');
  await applyScreen({ type: 'final' });
}
