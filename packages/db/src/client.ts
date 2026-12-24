import postgres from 'postgres';

export type Sql = postgres.Sql<{}>;

const globalForDb = globalThis as unknown as { __fwSql?: Sql; __fwLastUse?: number; __fwGen?: number };

/** Al descartar un cliente, se le da tiempo para terminar lo que está en curso (otras peticiones). */
const DRAIN_S = 5;

/**
 * En Vercel (Fluid compute) la función se "congela" entre peticiones. Mientras está congelada
 * los temporizadores no corren, así que las conexiones abiertas no se cierran solas; el pooler
 * de Supabase las corta por su lado y, al despertar, la siguiente consulta se queda escribiendo
 * en un socket muerto hasta que el navegador se rinde (la petición "falla" tras ~20 s).
 * Solución: si el cliente estuvo quieto más de STALE_MS, se descarta y se abre uno nuevo
 * (cuesta ~100 ms de conexión, en vez de colgarse).
 */
const STALE_MS = 5_000;

function createClient(): Sql {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('Falta DATABASE_URL. Revisa apps/web/.env.local');
  // Quitamos parámetros como ?sslmode=require: postgres.js los reenvía al servidor
  // y el pooler de Supabase se queda esperando. El SSL se configura abajo.
  const parsed = new URL(raw);
  parsed.search = '';
  // Supabase: usamos el SESSION pooler (5432) en vez del transaction pooler (6543).
  // Medido con /api/health?deep: en 6543 las consultas que tardan un poco se cuelgan al reutilizar
  // una conexión (de ahí los 504 y CONNECTION_DESTROYED); en 5432 todo responde normal.
  // Se puede forzar otro puerto con DATABASE_PORT.
  if (/pooler\.supabase\.com$/.test(parsed.hostname)) parsed.port = process.env.DATABASE_PORT || '5432';
  const url = parsed.toString();
  return postgres(url, {
    prepare: false,
    // Supabase exige SSL; en Postgres local (Docker) no hay.
    ssl: /supabase\.(co|com)/.test(url) ? 'require' : false,
    // En session mode cada conexión abierta ocupa una de la base (el plan gratis tiene pocas): pocas por instancia.
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    // Una consulta a la vez por conexión. Por defecto postgres.js "encadena" consultas en una
    // conexión ocupada (pipelining) y el Transaction pooler de Supabase (Supavisor) se queda
    // colgado con eso: la segunda consulta nunca responde. Las demás esperan su turno.
    // (max_pipeline existe en postgres.js pero no en sus tipos)
    ...({ max_pipeline: 1 } as object),
    // Sin temporizadores por conexión: en Vercel la función se congela entre pedidos y, al despertar,
    // esos temporizadores atrasados cerraban una conexión justo cuando un pedido nuevo la tomaba
    // ("write CONNECTION_DESTROYED"). En su lugar, el cliente entero se renueva si estuvo quieto (STALE_MS).
    // En session mode las conexiones quietas ocupan cupos de la base: se cierran a los 20 s.
    // (Si la función estuvo congelada, el cliente entero ya se renovó antes de usarse: ver STALE_MS.)
    idle_timeout: 20,
    ...({ max_lifetime: null } as object),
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
    // Cerramos el viejo sin esperar: las consultas en curso de otras peticiones alcanzan a terminar.
    old.end({ timeout: DRAIN_S }).catch(() => {});
    globalForDb.__fwSql = undefined;
  }
  if (!globalForDb.__fwSql) {
    globalForDb.__fwSql = createClient();
    globalForDb.__fwGen = (globalForDb.__fwGen ?? 0) + 1;
  }
  globalForDb.__fwLastUse = now;
  return globalForDb.__fwSql;
}

/** Generación del cliente actual (para no descartar dos veces por el mismo problema). */
export function dbGeneration() {
  return globalForDb.__fwGen ?? 0;
}

/**
 * Descarta el cliente (p. ej. tras una consulta colgada) para que lo próximo abra conexiones nuevas.
 * Solo si sigue siendo el de la generación que falló: si otra petición ya lo cambió, no matamos el nuevo
 * (antes, varias peticiones fallando a la vez se iban cerrando los clientes unas a otras).
 * Las consultas en curso del cliente viejo alcanzan a terminar (DRAIN_S).
 */
export function resetDb(gen?: number) {
  if (gen !== undefined && gen !== dbGeneration()) return;
  const old = globalForDb.__fwSql;
  globalForDb.__fwSql = undefined;
  old?.end({ timeout: DRAIN_S }).catch(() => {});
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
export function createProbeClient(url: string, ssl: unknown, maxPipeline = 1, max = 1) {
  return postgres(url, {
    ...({ max_pipeline: maxPipeline } as object),
    ssl: ssl as 'require',
    prepare: false,
    max,
    connect_timeout: 6,
    idle_timeout: 1,
    onnotice: () => {},
  });
}
