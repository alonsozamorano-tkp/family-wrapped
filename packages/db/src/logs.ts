import { db } from './client';

export interface LogInput {
  source: 'server' | 'client';
  level: 'error' | 'slow' | 'info';
  method?: string;
  path?: string;
  status?: number | null;
  ms?: number | null;
  memberId?: number | null;
  message?: string;
  detail?: string;
  userAgent?: string;
}

export interface LogRow extends Required<Omit<LogInput, 'memberId'>> {
  id: number;
  at: string;
  memberId: number | null;
  memberName: string | null;
}

const cut = (s: string | undefined, n: number) => (s ?? '').slice(0, n);

/** Guarda una entrada. Nunca lanza: si la BD está caída, el error ya quedó en los logs de Vercel. */
export async function record(e: LogInput) {
  try {
    await db()`
      insert into request_logs (source, level, method, path, status, ms, member_id, message, detail, user_agent)
      values (${e.source}, ${e.level}, ${cut(e.method, 10)}, ${cut(e.path, 300)}, ${e.status ?? null}, ${e.ms ?? null},
        ${e.memberId ?? null}, ${cut(e.message, 500)}, ${cut(e.detail, 4000)}, ${cut(e.userAgent, 300)})`;
    // De vez en cuando, dejamos solo las últimas 3000 entradas.
    if (Math.random() < 0.05) {
      await db()`delete from request_logs where id < (select coalesce(max(id), 0) - 3000 from request_logs)`;
    }
  } catch (err) {
    console.error('[registro] no se pudo guardar', (err as Error).message);
  }
}

export async function list(opts: { level?: string; source?: string; limit?: number } = {}): Promise<LogRow[]> {
  const limit = Math.min(opts.limit ?? 300, 1000);
  return db()<LogRow[]>`
    select l.*, m.name as member_name from request_logs l left join members m on m.id = l.member_id
    where (${opts.level ?? null}::text is null or l.level = ${opts.level ?? null})
      and (${opts.source ?? null}::text is null or l.source = ${opts.source ?? null})
    order by l.id desc limit ${limit}`;
}

export async function summary() {
  const [r] = await db()<{ errors24h: number; slow24h: number; avgMs24h: number | null }[]>`
    select count(*) filter (where level = 'error')::int as errors_24h,
           count(*) filter (where level = 'slow')::int as slow_24h,
           round(avg(ms))::int as avg_ms_24h
    from request_logs where at > now() - interval '24 hours'`;
  return r!;
}

export async function clear() {
  await db()`delete from request_logs`;
}
