import { db } from './client';

/** family = portada de Premios (y categorías sin fotos); numbers = portada de "Mis números del 2026". */
export type DefaultPhotoKind = 'family' | 'numbers' | 'timeline' | 'kitty' | 'claude';

export interface DefaultPhoto {
  id: number;
  url: string;
  kind: DefaultPhotoKind;
  createdAt: string;
}

export async function list(kind: DefaultPhotoKind): Promise<DefaultPhoto[]> {
  return db()<DefaultPhoto[]>`select * from default_photos where kind = ${kind} order by id`;
}

export async function add(kind: DefaultPhotoKind, url: string) {
  await db()`insert into default_photos (url, kind) values (${url}, ${kind}) on conflict (url) do update set kind = excluded.kind`;
}

export async function remove(id: number) {
  await db()`delete from default_photos where id = ${id}`;
}

export async function urls(kind: DefaultPhotoKind): Promise<string[]> {
  const rows = await db()<{ url: string }[]>`select url from default_photos where kind = ${kind}`;
  return rows.map((r) => r.url);
}
