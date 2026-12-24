import { lookup } from 'node:dns/promises';
import { connect } from 'node:net';
import { createProbeClient, db, resetDb, stats } from '@fw/db';
import { keyKind, storageKey } from '@/lib/storage';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Diagnóstico de la conexión. También lo llama el cron de Vercel una vez al día
 * para que Supabase no pause la base por inactividad.
 * Abre /api/health en el navegador para ver si la base responde.
 */
export async function GET(req: Request) {
  if (new URL(req.url).searchParams.has('deep')) return Response.json(await deepProbe(process.env.DATABASE_URL), { headers: { 'cache-control': 'no-store' } });
  const env = {
    DATABASE_URL: describeUrl(process.env.DATABASE_URL),
    SESSION_SECRET: process.env.SESSION_SECRET
      ? process.env.SESSION_SECRET.length >= 32
        ? 'ok'
        : 'muy corta (mínimo 32)'
      : 'FALTA',
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ? 'ok' : 'FALTA',
    SUPABASE_URL: process.env.SUPABASE_URL
      ? /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(process.env.SUPABASE_URL.trim())
        ? 'ok'
        : 'formato raro (debería ser https://xxxx.supabase.co)'
      : 'FALTA (fotos desactivadas)',
    SUPABASE_SECRET_KEY: (() => {
      const kind = keyKind(storageKey());
      if (kind === 'secret' || kind === 'service_role') return `ok (${kind})`;
      if (kind === 'falta') return 'FALTA (fotos desactivadas)';
      if (kind === 'publishable' || kind === 'anon') return `ERROR: es la clave pública (${kind}); usa la secreta (sb_secret_…)`;
      return 'formato desconocido: debería empezar con sb_secret_';
    })(),
    TMDB_READ_TOKEN: process.env.TMDB_READ_TOKEN || process.env.TMDB_API_KEY ? 'ok' : 'FALTA (sin búsqueda de películas y series)',
    TWITCH_CLIENT_ID: process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET ? 'ok (IGDB)' : process.env.RAWG_API_KEY ? 'no, se usa RAWG' : 'FALTA (sin búsqueda de juegos)',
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

const withTimeout = <T,>(p: Promise<T>, ms: number, label: string) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`${label}: sin respuesta en ${ms / 1000} s`)), ms))]);

/** ¿El servidor acepta SSL? Envía el SSLRequest del protocolo de Postgres y lee 1 byte ('S' = sí). */
function sslRequest(host: string, port: number) {
  return new Promise<string>((resolve) => {
    const socket = connect({ host, port });
    const done = (r: string) => {
      socket.destroy();
      resolve(r);
    };
    socket.setTimeout(5000, () => done('sin respuesta en 5 s'));
    socket.once('connect', () => socket.write(Buffer.from([0, 0, 0, 8, 0x04, 0xd2, 0x16, 0x2f])));
    socket.once('data', (d) => done(d[0] === 0x53 ? "acepta SSL ('S')" : d[0] === 0x4e ? "no acepta SSL ('N')" : `respuesta rara: ${d[0]}`));
    socket.once('error', (e) => done(`error: ${e.message}`));
  });
}

/** /api/health?deep — prueba varias formas de conectarse y reporta cuál funciona. */
async function deepProbe(raw: string | undefined) {
  if (!raw) return { error: 'Falta DATABASE_URL' };
  const base = new URL(raw);
  base.search = '';
  const host = base.hostname;
  const result: Record<string, unknown> = { sslRequest6543: await sslRequest(host, 6543) };

  const variants: { name: string; port: string; ssl: unknown }[] = [
    { name: '6543 ssl=require', port: '6543', ssl: 'require' },
    { name: '6543 ssl sin verificar', port: '6543', ssl: { rejectUnauthorized: false } },
    { name: '6543 sin ssl', port: '6543', ssl: false },
    { name: '5432 (session pooler) ssl=require', port: '5432', ssl: 'require' },
  ];
  for (const v of variants) {
    const u = new URL(base.toString());
    u.port = v.port;
    const sql = createProbeClient(u.toString(), v.ssl);
    const t = Date.now();
    try {
      const rows = await withTimeout(sql`select current_user as u, version() as v`, 8000, 'consulta');
      result[v.name] = { ok: true, ms: Date.now() - t, user: rows[0]?.u, version: String(rows[0]?.v).slice(0, 40) };
    } catch (e) {
      const err = e as Error & { code?: string };
      result[v.name] = { ok: false, ms: Date.now() - t, error: err.message, code: err.code ?? null };
    } finally {
      sql.end({ timeout: 0 }).catch(() => {});
    }
  }

  // Igual que una página real: 6 consultas a la vez con el cliente de la app.
  result.region = process.env.VERCEL_REGION ?? 'local';
  for (const round of ['app 6 en paralelo (1)', 'app 6 en paralelo (2, conexiones ya abiertas)']) {
    const t = Date.now();
    try {
      await withTimeout(Promise.all(Array.from({ length: 6 }, () => db()`select pg_sleep(0.05)`)), 8000, round);
      result[round] = { ok: true, ms: Date.now() - t };
    } catch (e) {
      result[round] = { ok: false, ms: Date.now() - t, error: (e as Error).message };
      resetDb();
    }
  }

  // Prueba directa del pipelining: 2 consultas a la vez sobre UNA sola conexión.
  for (const [name, pipeline] of [['1 conexión, 2 consultas encadenadas', 100], ['1 conexión, 2 consultas por turno', 1]] as const) {
    const u = new URL(base.toString());
    const c = createProbeClient(u.toString(), 'require', pipeline);
    const t = Date.now();
    try {
      await withTimeout(c`select 1`, 8000, name);
      await withTimeout(Promise.all([c`select pg_sleep(0.05)`, c`select pg_sleep(0.05)`]), 6000, name);
      result[name] = { ok: true, ms: Date.now() - t };
    } catch (e) {
      result[name] = { ok: false, ms: Date.now() - t, error: (e as Error).message };
    } finally {
      c.end({ timeout: 0 }).catch(() => {});
    }
  }

  // ¿Aguanta varias consultas seguidas por la MISMA conexión? (una tras otra, esperando cada una)
  for (const port of ['6543', '5432']) {
    const u = new URL(base.toString());
    u.port = port;
    const c = createProbeClient(u.toString(), 'require', 1);
    const name = `${port}: 1 conexión, 3 consultas seguidas`;
    const times: number[] = [];
    try {
      for (let i = 0; i < 3; i++) {
        const t = Date.now();
        await withTimeout(c`select ${i}::int as n`, 5000, `${name} (#${i + 1})`);
        times.push(Date.now() - t);
      }
      result[name] = { ok: true, ms: times };
    } catch (e) {
      result[name] = { ok: false, ms: times, error: (e as Error).message };
    } finally {
      c.end({ timeout: 0 }).catch(() => {});
    }
  }
  // 5432 como la app: 6 en paralelo, dos rondas (la segunda reusa las conexiones)
  {
    const u = new URL(base.toString());
    u.port = '5432';
    const c = createProbeClient(u.toString(), 'require', 1, 5);
    for (const round of ['5432: 6 en paralelo (1)', '5432: 6 en paralelo (2, conexiones ya abiertas)']) {
      const t = Date.now();
      try {
        await withTimeout(Promise.all(Array.from({ length: 6 }, () => c`select pg_sleep(0.05)`)), 8000, round);
        result[round] = { ok: true, ms: Date.now() - t };
      } catch (e) {
        result[round] = { ok: false, ms: Date.now() - t, error: (e as Error).message };
      }
    }
    c.end({ timeout: 0 }).catch(() => {});
  }

  // ¿Quién está ocupando la base? (conexiones colgadas o transacciones abiertas)
  const probe = createProbeClient(base.toString(), 'require');
  try {
    result.conexiones = await withTimeout(
      probe`select coalesce(application_name, '') as app, state, count(*)::int as n,
              max(extract(epoch from now() - state_change))::int as max_seg
            from pg_stat_activity where datname = current_database()
            group by 1, 2 order by n desc`,
      8000,
      'pg_stat_activity',
    );
  } catch (e) {
    result.conexiones = { error: (e as Error).message };
  } finally {
    probe.end({ timeout: 0 }).catch(() => {});
  }
  return result;
}
