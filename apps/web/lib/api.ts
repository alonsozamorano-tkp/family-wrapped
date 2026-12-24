import { dbGeneration, logs, resetDb } from '@fw/db';
import { isUserError } from '@fw/shared';
import { after } from 'next/server';
import type { ZodType } from 'zod';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type IdCtx = { params: Promise<{ id: string }> };

/** Pasado este tiempo damos la petición por colgada (casi siempre, una conexión muerta a la BD). */
const HANG_MS = 9_000;
/** Más lento que esto queda en el registro como "lenta". */
const SLOW_MS = 2_500;

class HangError extends Error {
  constructor(ms: number) {
    super(`La petición no respondió en ${Math.round(ms / 1000)} s`);
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  // Si se corta por tiempo, la consulta original sigue viva: si falla después, que no quede
  // como "unhandledRejection" (eso puede reiniciar la instancia y botar otros pedidos).
  p.catch(() => {});
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p,
    new Promise<never>((_, reject) => {
      t = setTimeout(() => reject(new HangError(ms)), ms);
    }),
  ]).finally(() => clearTimeout(t));
}

/**
 * Errores en que la consulta nunca llegó a la base (no se pudo escribir en el socket o conectar):
 * se pueden reintentar aunque la petición sea un POST, porque no se guardó nada.
 */
function neverSent(e: unknown) {
  const err = e as { code?: string; message?: string };
  return (
    // Cupos de conexión llenos (session pooler): la consulta fue rechazada antes de ejecutarse
    /EMAXCONN|max clients reached/i.test(err?.message ?? '') ||
    ['CONNECTION_DESTROYED', 'CONNECTION_ENDED', 'CONNECT_TIMEOUT', 'ECONNREFUSED'].includes(err?.code ?? '') ||
    /^write (CONNECTION_DESTROYED|CONNECTION_ENDED)/.test(err?.message ?? '')
  );
}

/** Errores de conexión con la BD: vale la pena reconectar y reintentar. */
function isConnectionError(e: unknown) {
  const err = e as { code?: string; message?: string };
  return (
    // Una consulta colgada casi siempre es una conexión muerta (el pooler la cortó): hay que descartarla.
    // Se descarta solo una vez por generación, así varias peticiones colgadas no se pisan.
    e instanceof HangError ||
    ['ECONNRESET', 'ETIMEDOUT', 'EPIPE', 'ECONNREFUSED', 'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'CONNECTION_DESTROYED', 'CONNECT_TIMEOUT'].includes(err?.code ?? '') ||
    /terminat|connection|socket|timeout/i.test(err?.message ?? '')
  );
}

function log(req: Request, entry: Omit<logs.LogInput, 'source' | 'method' | 'path' | 'userAgent'>) {
  const url = new URL(req.url);
  const line = { method: req.method, path: url.pathname + url.search, ...entry };
  if (entry.level === 'error') console.error('[api]', JSON.stringify(line));
  else console.warn('[api]', JSON.stringify(line));
  // Se guarda en la BD después de responder, para no demorar a nadie.
  after(async () => {
    const { peekMemberId } = await import('./auth');
    const memberId = entry.memberId ?? (await peekMemberId());
    await logs.record({ source: 'server', ...line, memberId, userAgent: req.headers.get('user-agent') ?? '' });
  });
}

/**
 * Envuelve un route handler: devuelve JSON, convierte errores en respuestas con su código,
 * corta las peticiones colgadas (reconecta la BD y, si es una lectura, reintenta una vez)
 * y deja en el registro los errores y las respuestas lentas.
 */
export function handler<C = unknown>(fn: (req: Request, ctx: C) => Promise<unknown>, opts: { timeoutMs?: number } = {}) {
  return async (req: Request, ctx: C): Promise<Response> => {
    const start = Date.now();
    let retried = false;
    let retriedTwice = false;
    let fullRetries = 0;
    // Copia del cuerpo (antes de leerlo) para dejarla en el registro si algo falla
    const bodyCopy = req.method !== 'GET' ? req.clone().text().catch(() => '') : Promise.resolve('');
    const run = async (): Promise<Response> => {
      const gen = dbGeneration();
      try {
        const data = await withTimeout(fn(req, ctx), opts.timeoutMs ?? HANG_MS);
        const ms = Date.now() - start;
        if (ms > SLOW_MS || retried) {
          log(req, { level: 'slow', status: 200, ms, message: retried ? 'Respondió tras reconectar la BD' : 'Respuesta lenta' });
        }
        return Response.json(data ?? { ok: true }, { headers: { 'cache-control': 'no-store', 'server-timing': `app;dur=${ms}` } });
      } catch (e) {
        if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
        if (isUserError(e)) return Response.json({ error: e.message }, { status: e.status });
        // Cupos de conexión llenos: no es una conexión rota (no se descarta el cliente), solo esperamos y reintentamos
        if (/EMAXCONN|max clients reached/i.test((e as Error)?.message ?? '') && fullRetries < 3) {
          fullRetries++;
          await new Promise((r) => setTimeout(r, 400 * fullRetries));
          return run();
        }
        if (isConnectionError(e)) {
          resetDb(gen);
          // Las lecturas se reintentan siempre; los POST solo si la consulta nunca llegó a la base
          // (repetir un POST que sí se guardó podría hacerlo dos veces).
          if (!retried && (req.method === 'GET' || neverSent(e))) {
            retried = true;
            return run();
          }
          // Si el reintento también chocó con una conexión que se estaba cerrando, uno más (no se guardó nada)
          if (retried && neverSent(e) && !retriedTwice) {
            retriedTwice = true;
            return run();
          }
        }
        const err = e as Error & { code?: string; detail?: string; where?: string };
        const message = `${err?.code ? `[${err.code}] ` : ''}${err?.message ?? String(e)}`;
        // Contexto para depurar: el cuerpo de la petición (recortado) y el detalle de Postgres si lo hay
        const body = await bodyCopy;
        log(req, {
          level: 'error',
          status: e instanceof HangError ? 504 : 500,
          ms: Date.now() - start,
          message,
          detail: [err?.stack ?? '', err?.detail ? `Postgres: ${err.detail}` : '', err?.where ? `Dónde: ${err.where}` : '', body ? `Cuerpo: ${body.slice(0, 500)}` : '']
            .filter(Boolean)
            .join('\n\n'),
        });
        return Response.json(
          {
            // App familiar: mostramos el error real también en los celulares (ayuda a depurar en vivo)
            error: e instanceof HangError ? 'El servidor tardó demasiado. Intenta de nuevo.' : `Error interno: ${message}`,
          },
          { status: e instanceof HangError ? 504 : 500 },
        );
      }
    };
    return run();
  };
}

export async function readBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Datos inválidos');
  return parsed.data;
}

export async function idParam(ctx: IdCtx): Promise<number> {
  const { id } = await ctx.params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, 'Id inválido');
  return n;
}

export function notFound(what = 'No encontrado'): never {
  throw new ApiError(404, what);
}
