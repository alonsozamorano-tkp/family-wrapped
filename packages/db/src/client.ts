import postgres from 'postgres';

export type Sql = postgres.Sql<{}>;

const globalForDb = globalThis as unknown as { __fwSql?: Sql };

/**
 * Cliente de Postgres (perezoso y reutilizado entre recargas en desarrollo).
 * - prepare:false es obligatorio con el "Transaction pooler" de Supabase (puerto 6543).
 * - transform camel: las columnas snake_case llegan como camelCase a TypeScript.
 */
export function db(): Sql {
  if (!globalForDb.__fwSql) {
    const raw = process.env.DATABASE_URL;
    if (!raw) throw new Error('Falta DATABASE_URL. Revisa apps/web/.env.local');
    // Quitamos parámetros como ?sslmode=require: postgres.js los reenvía al servidor
    // y el pooler de Supabase se queda esperando. El SSL se configura abajo.
    const parsed = new URL(raw);
    parsed.search = '';
    const url = parsed.toString();
    globalForDb.__fwSql = postgres(url, {
      prepare: false,
      // Supabase exige SSL; en Postgres local (Docker) no hay.
      ssl: /supabase\.(co|com)/.test(url) ? 'require' : false,
      max: Number(process.env.DATABASE_POOL_MAX ?? 5),
      idle_timeout: 20,
      connect_timeout: 8,
      onnotice: () => {},
      transform: { ...postgres.camel, undefined: null },
    }) as Sql;
  }
  return globalForDb.__fwSql;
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

/** Serializa a JSON para usar con `${toJson(x)}::jsonb`. */
export const toJson = (value: unknown) => JSON.stringify(value ?? null);

/** Cliente aparte, de una sola conexión, para pruebas de diagnóstico (/api/health?deep). */
export function createProbeClient(url: string, ssl: unknown) {
  return postgres(url, {
    ssl: ssl as 'require',
    prepare: false,
    max: 1,
    connect_timeout: 6,
    idle_timeout: 1,
    onnotice: () => {},
  });
}
