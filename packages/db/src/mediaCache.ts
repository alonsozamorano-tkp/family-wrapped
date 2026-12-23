import { db, toJson } from './client';

/** Lee una búsqueda guardada (si no está vencida). */
export async function get<T>(key: string, maxAgeHours: number): Promise<T | null> {
  const [row] = await db()<{ data: T }[]>`
    select data from media_cache where key = ${key} and created_at > now() - make_interval(hours => ${maxAgeHours})`;
  let data: unknown = row?.data ?? null;
  // Por si quedó guardado como texto JSON (doble codificado): lo leemos igual.
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }
  return data as T | null;
}

export async function set(key: string, data: unknown) {
  await db()`
    insert into media_cache (key, data) values (${key}, ${toJson(data)}::text::jsonb)
    on conflict (key) do update set data = excluded.data, created_at = now()`;
}
