import { db, toJson } from './client';

/** Lee una búsqueda guardada (si no está vencida). */
export async function get<T>(key: string, maxAgeHours: number): Promise<T | null> {
  const [row] = await db()<{ data: T }[]>`
    select data from media_cache where key = ${key} and created_at > now() - make_interval(hours => ${maxAgeHours})`;
  return row?.data ?? null;
}

export async function set(key: string, data: unknown) {
  await db()`
    insert into media_cache (key, data) values (${key}, ${toJson(data)}::jsonb)
    on conflict (key) do update set data = excluded.data, created_at = now()`;
}
