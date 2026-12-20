import './env';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { closeDb, db } from '../src/client';

// En Vercel solo migramos en producción: los previews comparten la misma base
// y no deben cambiarla desde una rama de prueba.
if (process.env.VERCEL && process.env.VERCEL_ENV !== 'production') {
  console.log(`• Migraciones omitidas (VERCEL_ENV=${process.env.VERCEL_ENV})`);
  process.exit(0);
}

const dir = resolve(dirname(fileURLToPath(import.meta.url)), '../migrations');
const sql = db();

await sql.unsafe(`
  create table if not exists _migrations (
    name text primary key,
    applied_at timestamptz not null default now()
  );
  alter table _migrations enable row level security;
`);

const done = new Set((await sql<{ name: string }[]>`select name from _migrations`).map((r) => r.name));
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
let applied = 0;

for (const file of files) {
  if (done.has(file)) continue;
  const text = readFileSync(resolve(dir, file), 'utf8');
  await sql.begin(async (tx) => {
    await tx.unsafe(text);
    await tx.unsafe('insert into _migrations (name) values ($1)', [file]);
  });
  console.log(`✔ Migración aplicada: ${file}`);
  applied++;
}

console.log(applied ? `Listo: ${applied} migración(es) aplicada(s).` : 'La base ya estaba al día.');
await closeDb();
