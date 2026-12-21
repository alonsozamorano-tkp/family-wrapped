import { db } from './client';

/** Registra una imagen ya subida a Supabase Storage. */
export async function record(input: { id: string; memberId: number | null; path: string; url: string; mime: string; bytes: number }) {
  await db()`
    insert into images (id, member_id, path, url, mime, bytes)
    values (${input.id}, ${input.memberId}, ${input.path}, ${input.url}, ${input.mime}, ${input.bytes})`;
}

/** Cuántas subió esta persona en la última hora (para frenar abusos). */
export async function recentCount(memberId: number): Promise<number> {
  const [row] = await db()<{ n: number }[]>`
    select count(*)::int as n from images where member_id = ${memberId} and created_at > now() - interval '1 hour'`;
  return row?.n ?? 0;
}

export async function usage(): Promise<{ count: number; megabytes: number }> {
  const [row] = await db()<{ count: number; megabytes: number }[]>`
    select count(*)::int as count, round(coalesce(sum(bytes), 0) / 1048576.0, 1)::float8 as megabytes from images`;
  return row ?? { count: 0, megabytes: 0 };
}

/** ¿Esta URL corresponde a una imagen subida por la app? */
export async function exists(url: string): Promise<boolean> {
  const rows = await db()`select 1 from images where url = ${url}`;
  return rows.length > 0;
}
