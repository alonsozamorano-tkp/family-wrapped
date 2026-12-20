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
    return Response.json({ ok: tables === 'ok', db: 'conectada', tables, ms: Date.now() - started, env });
  } catch (e) {
    const err = e as Error & { code?: string };
    return Response.json(
      { ok: false, db: 'ERROR', error: err.message, code: err.code ?? null, ms: Date.now() - started, env },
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
