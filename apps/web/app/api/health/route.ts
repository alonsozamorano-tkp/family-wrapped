import { lookup } from 'node:dns/promises';
import { connect } from 'node:net';
import { stats } from '@fw/db';

export const dynamic = 'force-dynamic';

/**
 * Diagnóstico de la conexión. También lo llama el cron de Vercel una vez al día
 * para que Supabase no pause la base por inactividad.
 * Abre /api/health en el navegador para ver si la base responde.
 */
export async function GET() {
  const env = {
    DATABASE_URL: describeUrl(process.env.DATABASE_URL),
    SESSION_SECRET: process.env.SESSION_SECRET
      ? process.env.SESSION_SECRET.length >= 32
        ? 'ok'
        : 'muy corta (mínimo 32)'
      : 'FALTA',
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ? 'ok' : 'FALTA',
  };
  const network = await probeNetwork(process.env.DATABASE_URL);
  const started = Date.now();
  try {
    await Promise.race([
      stats.ping(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('La base no respondió en 10 segundos')), 10000)),
    ]);
    let tables = 'ok';
    try {
      await stats.family();
    } catch (e) {
      tables = `faltan tablas: corre supabase/setup.sql (${(e as Error).message})`;
    }
    return Response.json({ ok: tables === 'ok', db: 'conectada', tables, ms: Date.now() - started, network, env });
  } catch (e) {
    const err = e as Error & { code?: string };
    return Response.json(
      { ok: false, db: 'ERROR', error: err.message, code: err.code ?? null, ms: Date.now() - started, network, env },
      { status: 500, headers: { 'cache-control': 'no-store' } },
    );
  }
}

/** Muestra la forma de la URL sin revelar la contraseña. */
function describeUrl(raw: string | undefined) {
  if (!raw) return 'FALTA';
  try {
    const u = new URL(raw);
    return {
      user: u.username,
      host: u.hostname,
      port: u.port || '(sin puerto)',
      database: u.pathname.slice(1),
      params: u.search || '(ninguno)',
      password: u.password ? (u.password.includes('[') ? 'ERROR: dejaste [YOUR-PASSWORD] sin reemplazar' : 'presente') : 'FALTA',
      hint:
        u.port !== '6543'
          ? 'Usa el Transaction pooler (puerto 6543)'
          : !u.username.includes('.')
            ? 'El usuario debería ser postgres.TUPROYECTO'
            : 'formato ok',
    };
  } catch {
    return 'ERROR: no es una URL válida (¿la contraseña tiene símbolos como @ # / ?)';
  }
}

/** Prueba por etapas: ¿se encuentra el servidor? ¿se abre la conexión TCP? */
async function probeNetwork(raw: string | undefined) {
  if (!raw) return null;
  let host: string;
  let port: number;
  try {
    const u = new URL(raw);
    host = u.hostname;
    port = Number(u.port || 5432);
  } catch {
    return null;
  }
  const out: Record<string, unknown> = { region: process.env.VERCEL_REGION ?? 'local' };
  let t = Date.now();
  try {
    const addrs = await lookup(host, { all: true });
    out.dns = { ok: true, ms: Date.now() - t, addresses: addrs.map((a) => a.address) };
  } catch (e) {
    out.dns = { ok: false, error: (e as Error).message };
    return out;
  }
  t = Date.now();
  out.tcp = await new Promise((resolve) => {
    const socket = connect({ host, port });
    const done = (r: unknown) => {
      socket.destroy();
      resolve(r);
    };
    socket.setTimeout(5000, () => done({ ok: false, error: 'sin respuesta en 5 s' }));
    socket.once('connect', () => done({ ok: true, ms: Date.now() - t }));
    socket.once('error', (e) => done({ ok: false, error: e.message }));
  });
  return out;
}
