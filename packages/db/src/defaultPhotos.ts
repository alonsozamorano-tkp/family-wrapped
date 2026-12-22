import { db } from './client';

export interface DefaultPhoto {
  id: number;
  url: string;
  createdAt: string;
}

export async function list(): Promise<DefaultPhoto[]> {
  return db()<DefaultPhoto[]>`select * from default_photos order by id`;
}

export async function add(url: string) {
  await db()`insert into default_photos (url) values (${url}) on conflict do nothing`;
}

export async function remove(id: number) {
  await db()`delete from default_photos where id = ${id}`;
}

export async function urls(): Promise<string[]> {
  const rows = await db()<{ url: string }[]>`select url from default_photos`;
  return rows.map((r) => r.url);
}
