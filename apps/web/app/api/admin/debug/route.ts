import { defaultPhotos, logs, settings, state, timeline } from '@fw/db';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { getAutoSettings, nextLabel } from '@/lib/autopilot';
import { buildScreenView } from '@/lib/server';
import { getTest } from '@/lib/testMode';

/** Prueba un paso y devuelve su resultado o el error (nunca lanza). */
async function probe<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; error: string; stack?: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (e) {
    const err = e as Error & { code?: string };
    return { ok: false, error: `${err.code ? `[${err.code}] ` : ''}${err.message}`, stack: err.stack?.split('\n').slice(0, 6).join('\n') };
  }
}

/**
 * Diagnóstico de la fiesta (abrir /api/admin/debug con la sesión de admin y copiar el resultado):
 * estado, prueba, ajustes, la pantalla actual y su vista, la etiqueta del botón y los últimos errores.
 */
export const GET = handler(async () => {
  await requireAdmin();
  const s = await probe(() => state.get());
  const screen = s.ok ? s.value.screen : null;
  const [test, auto, flags, kitty, days, view, label, errors, steps] = await Promise.all([
    probe(() => getTest()),
    probe(() => getAutoSettings()),
    probe(async () => ({
      introDone: await settings.get('auto_intro_done'),
      timelineDone: await settings.get('auto_timeline_done'),
      sinceGame: await settings.get('auto_since_game'),
    })),
    probe(async () => (await defaultPhotos.urls('kitty')).length),
    probe(async () => new Set((await timeline.list(null)).map((r) => r.eventDate)).size),
    probe(async () => {
      const v = await buildScreenView(screen as never);
      return v.type === 'missing' ? v : { type: v.type };
    }),
    probe(() => nextLabel(screen as never)),
    probe(async () => (await logs.list({ level: 'error', limit: 15 })).map((l) => ({ at: l.at, path: l.path, status: l.status, message: l.message, detail: l.detail.slice(0, 600) }))),
    probe(async () => (await logs.list({ level: 'info', limit: 15 })).map((l) => ({ at: l.at, message: l.message }))),
  ]);
  return { now: new Date().toISOString(), state: s, test, auto, flags, kittyPhotos: kitty, timelineDays: days, view, label, lastSteps: steps, lastErrors: errors };
});
