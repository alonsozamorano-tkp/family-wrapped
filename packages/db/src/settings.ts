import { db } from './client';

export async function getAll(): Promise<Record<string, string>> {
  const rows = await db()<{ key: string; value: string }[]>`select key, value from settings`;
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function get(key: string): Promise<string | null> {
  const [row] = await db()<{ value: string }[]>`select value from settings where key = ${key}`;
  return row?.value ?? null;
}

export async function set(key: string, value: string) {
  await db()`
    insert into settings (key, value) values (${key}, ${value})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

export async function remove(key: string) {
  await db()`delete from settings where key = ${key}`;
}
