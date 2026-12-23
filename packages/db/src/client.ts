import postgres from 'postgres';

export type Sql = postgres.Sql<{}>;

const globalForDb = globalThis as unknown as { __fwSql?: Sql; __fwLastUse?: number };

/**
 * En Vercel (Fluid compute) la función se "congela" entre peticiones. Mientras está congelada
 * los temporizadores no corren, así que las conexiones abiertas no se cierran solas; el pooler
 * de Supabase las corta por su lado y, al despertar, la siguiente consulta se queda escribiendo
 * en un socket muerto hasta que el navegador se rinde (la petición "falla" tras ~20 s).
 * Solución: si el cliente estuvo quieto más de STALE_MS, se descarta y se abre uno nuevo
 * (cuesta ~100 ms de conexión, en vez de colgarse).
 */
const STALE_MS = 8_000;

function createClient(): Sql {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('Falta DATABASE_URL. Revisa apps/web/.env.local');
  // Quitamos parámetros como ?sslmode=require: postgres.js los reenvía al servidor
  // y el pooler de Supabase se queda esperando. El SSL se configura abajo.
  const parsed = new URL(raw);
  parsed.search = '';
  const url = parsed.toString();
  return postgres(url, {
    prepare: false,
    // Supabase exige SSL; en Postgres local (Docker) no hay.
    ssl: /supabase\.(co|com)/.test(url) ? 'require' : false,
    max: Number(process.env.DATABASE_POOL_MAX ?? 8),
    // Una consulta a la vez por conexión. Por defecto postgres.js "encadena" consultas en una
    // conexión ocupada (pipelining) y el Transaction pooler de Supabase (Supavisor) se queda
    // colgado con eso: la segunda consulta nunca responde. Las demás esperan su turno.
    // (max_pipeline existe en postgres.js pero no en sus tipos)
    ...({ max_pipeline: 1 } as object),
    idle_timeout: 5,
    max_lifetime: 60 * 5,
    connect_timeout: 8,
    keep_alive: 10,
    onnotice: () => {},
    transform: { ...postgres.camel, undefined: null },
  }) as Sql;
}

/**
 * Cliente de Postgres (perezoso y reutilizado mientras la instancia esté activa).
 * - prepare:false es obligatorio con el "Transaction pooler" de Supabase (puerto 6543).
 * - transform camel: las columnas snake_case llegan como camelCase a TypeScript.
 */
export function db(): Sql {
  const now = Date.now();
  const old = globalForDb.__fwSql;
  if (old && globalForDb.__fwLastUse && now - globalForDb.__fwLastUse > STALE_MS) {
    // Cerramos el viejo sin esperar (deja terminar lo que esté en curso hasta 5 s).
    old.end({ timeout: 5 }).catch(() => {});
    globalForDb.__fwSql = undefined;
  }
  if (!globalForDb.__fwSql) globalForDb.__fwSql = createClient();
  globalForDb.__fwLastUse = now;
  return globalForDb.__fwSql;
}

/** Descarta el cliente actual (p. ej. tras una consulta colgada) para que la próxima abra conexiones nuevas. */
export function resetDb() {
  const old = globalForDb.__fwSql;
  globalForDb.__fwSql = undefined;
  old?.end({ timeout: 2 }).catch(() => {});
}

/** Ejecuta una función dentro de una transacción. */
export async function transaction<T>(fn: (t: Sql) => Promise<T>): Promise<T> {
  const result = await db().begin((tx) => fn(tx as unknown as Sql));
  return result as T;
}

export async function closeDb() {
  if (globalForDb.__fwSql) {
    await globalForDb.__fwSql.end({ timeout: 5 });
    globalForDb.__fwSql = undefined;
  }
}

/** Serializa a JSON para usar con `${toJson(x)}::text::jsonb`. */
export const toJson = (value: unknown) => JSON.stringify(value ?? null);

/** Cliente aparte, de una sola conexión, para pruebas de diagnóstico (/api/health?deep). */
export function createProbeClient(url: string, ssl: unknown, maxPipeline = 1) {
  return postgres(url, {
    ...({ max_pipeline: maxPipeline } as object),
    ssl: ssl as 'require',
    prepare: false,
    max: 1,
    connect_timeout: 6,
    idle_timeout: 1,
    onnotice: () => {},
  });
}
