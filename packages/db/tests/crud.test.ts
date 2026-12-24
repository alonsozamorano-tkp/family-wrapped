/**
 * Tests base de los CRUD de la base de datos (contra un Postgres real con todas las migraciones).
 * Correr:  DATABASE_URL=postgres://… pnpm --filter @fw/db test
 * Usa una base de prueba: crea y borra sus propios datos (y al final prueba "Reiniciar datos").
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { CategoryInput, MediaItem, ProfileQuestionInput } from '@fw/shared';
import {
  bets,
  categories,
  closeDb,
  comments,
  db,
  defaultPhotos,
  mediaCache,
  members,
  music,
  optionReactions,
  options,
  profile,
  reset,
  seen,
  timeline,
  votes,
} from '../src/index';

const here = dirname(fileURLToPath(import.meta.url));
const PHOTO = (n: string) => `https://test.supabase.co/storage/v1/object/public/images/test/${n}.webp`;
const uid = () => Math.random().toString(36).slice(2, 8);

async function migrate() {
  const sql = db();
  await sql.unsafe(`create table if not exists _migrations (name text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await sql<{ name: string }[]>`select name from _migrations`).map((r) => r.name));
  const dir = resolve(here, '../migrations');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    const text = readFileSync(resolve(dir, file), 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx.unsafe('insert into _migrations (name) values ($1)', [file]);
    });
  }
}

const category = (over: Partial<CategoryInput> = {}): CategoryInput => ({
  title: `Premio ${uid()}`,
  description: 'test',
  emoji: '🏆',
  section: 'awards',
  mode: 'vote',
  phase: 'voting',
  optionKind: 'text',
  membersCanNominate: true,
  maxNominations: 20,
  maxVotes: 1,
  allowSelfVote: true,
  allowComments: false,
  sortOrder: 900,
  mediaKind: null,
  ...over,
});

const question = (over: Partial<ProfileQuestionInput> = {}): ProfileQuestionInput => ({
  prompt: `Pregunta ${uid()}`,
  kind: 'text',
  unit: '',
  choices: [],
  phase: 'open',
  sortOrder: 900,
  section: 'year',
  clue: '',
  inParty: true,
  ...over,
});

const movie = (id: string, title = 'Película de prueba'): MediaItem => ({
  kind: 'movie',
  source: 'tmdb',
  id,
  title,
  subtitle: '2026',
  year: 2026,
  image: 'https://image.tmdb.org/t/p/w342/test.jpg',
  wide: null,
  preview: null,
});

let m1: number;
let m2: number;

before(async () => {
  await migrate();
  m1 = (await members.create({ name: `Test A ${uid()}`, emoji: '🙂', color: '#1ED760', sortOrder: 900 }))!.id;
  m2 = (await members.create({ name: `Test B ${uid()}`, emoji: '😎', color: '#F037A5', sortOrder: 901 }))!.id;
});

after(async () => {
  await closeDb();
});

describe('integrantes', () => {
  test('editar y leer', async () => {
    const updated = await members.update(m1, { emoji: '🤠' });
    assert.equal(updated?.emoji, '🤠');
    assert.equal((await members.get(m1))?.emoji, '🤠');
    assert.ok((await members.listPublic()).some((m) => m.id === m1));
  });

  test('fotos: agregar, listar y quitar', async () => {
    assert.equal(await members.addPhoto(m1, PHOTO(`p-${uid()}`)), true);
    const list = await members.photos(m1);
    assert.equal(list.length, 1);
    assert.equal((await members.photoUrls(m1)).length, 1);
    await members.removePhoto(m1, list[0]!.id);
    assert.equal((await members.photos(m1)).length, 0);
  });

  test('completitud es un número entre 0 y 100', async () => {
    const c = await members.completion(m1);
    assert.ok(c >= 0 && c <= 100);
  });
});

describe('premios (categorías)', () => {
  test('crear, editar, cambiar fase y borrar', async () => {
    const c = await categories.create(category());
    assert.ok(c.id > 0);
    assert.equal((await categories.get(c.id))?.title, c.title);
    const u = await categories.update(c.id, { title: 'Nuevo título', mediaKind: 'movie' });
    assert.equal(u?.title, 'Nuevo título');
    assert.equal(u?.mediaKind, 'movie');
    await categories.setPhase(c.id, 'revealed');
    assert.equal((await categories.get(c.id))?.phase, 'revealed');
    assert.ok((await categories.listForMember(m1)).length >= 0);
    await categories.remove(c.id);
    assert.equal(await categories.get(c.id), null);
  });

  test('los 4 premios con búsqueda existen (Película, Serie, Juego y Artista del año)', async () => {
    const kinds = (await categories.listAll()).map((c) => c.mediaKind).filter(Boolean);
    for (const k of ['movie', 'tv', 'game', 'artist']) assert.ok(kinds.includes(k as never), `falta el premio de ${k}`);
  });
});

describe('nominaciones, votos y apuestas', () => {
  test('nominar texto: mismo nombre = misma opción, y se puede quitar', async () => {
    const c = await categories.create(category());
    const a = await options.nominate({ categoryId: c.id, memberId: m1, target: { kind: 'text', label: 'Pan amasado', description: '', imageUrl: null }, reason: '' });
    const b = await options.nominate({ categoryId: c.id, memberId: m2, target: { kind: 'text', label: 'pan AMASADO', description: '', imageUrl: null }, reason: '' });
    assert.equal(a, b);
    const list = await options.list(c.id);
    assert.equal(list.length, 1);
    assert.equal(list[0]!.nominationCount, 2);
    await options.removeNomination(c.id, m2, a);
    assert.deepEqual(await options.myNominations(c.id, m2), []);
    await categories.remove(c.id);
  });

  test('nominar desde la búsqueda: misma ficha = misma opción, con su imagen', async () => {
    const c = await categories.create(category({ mediaKind: 'movie' }));
    const media = movie(`t${uid()}`);
    const a = await options.nominate({ categoryId: c.id, memberId: m1, target: { kind: 'media', media, label: media.title }, reason: '' });
    const b = await options.nominate({ categoryId: c.id, memberId: m2, target: { kind: 'media', media, label: media.title }, reason: '' });
    assert.equal(a, b);
    const [o] = await options.list(c.id);
    assert.equal(o?.media?.id, media.id);
    assert.equal(o?.imageUrl, media.image);
    await categories.remove(c.id);
  });

  test('votar, cambiar el voto y borrarlo', async () => {
    const c = await categories.create(category());
    await options.addText(c.id, { label: 'Opción 1' });
    await options.addText(c.id, { label: 'Opción 2' });
    const [o1, o2] = await options.list(c.id);
    await votes.replaceMine(c.id, m1, [{ optionId: o1!.id, value: 1 }]);
    assert.equal((await votes.mine(c.id, m1))[0]?.optionId, o1!.id);
    await votes.replaceMine(c.id, m1, [{ optionId: o2!.id, value: 1 }]);
    const mine = await votes.mine(c.id, m1);
    assert.equal(mine.length, 1);
    assert.equal(mine[0]?.optionId, o2!.id);
    await votes.upsertOne(c.id, m1, o1!.id, 5);
    assert.equal((await votes.mine(c.id, m1)).length, 2);
    await votes.clearMine(c.id, m1);
    assert.equal((await votes.mine(c.id, m1)).length, 0);
    await categories.remove(c.id);
  });

  test('super like (máx. 2) y caca (ilimitadas); no en propias ni automáticas', async () => {
    const c = await categories.create(category());
    const ids: number[] = [];
    for (const label of ['Idea A', 'Idea B', 'Idea C']) {
      ids.push(await options.nominate({ categoryId: c.id, memberId: m1, target: { kind: 'text', label, description: '', imageUrl: null }, reason: '' }));
    }
    const [a, b, d] = ids as [number, number, number];
    assert.equal((await optionReactions.set(m2, a, 'super')).superLeft, 1);
    assert.equal((await optionReactions.set(m2, b, 'super')).superLeft, 0);
    await assert.rejects(optionReactions.set(m2, d, 'super'), /super likes/);
    const poop = await optionReactions.set(m2, d, 'poop');
    assert.equal(poop.poop, 1);
    // Cambiar super like por caca devuelve el super like
    assert.equal((await optionReactions.set(m2, b, 'poop')).superLeft, 1);
    assert.equal((await optionReactions.set(m2, b, null)).poop, 0);
    await assert.rejects(optionReactions.set(m1, a, 'poop'), /propia/);
    const r = await optionReactions.forCategory(c.id, m2);
    assert.equal(r.counts[a]?.super, 1);
    assert.equal(r.mine[d], 'poop');
    assert.equal(r.superLeft, 1);

    const fam = await categories.create(category({ optionKind: 'member', membersCanNominate: false }));
    await options.addAllMembers(fam.id);
    const auto = (await options.list(fam.id)).find((o) => o.memberId === m1)!;
    await assert.rejects(optionReactions.set(m2, auto.id, 'poop'), /automáticos/);
    await categories.remove(fam.id);
    await categories.remove(c.id);
  });

  test('premio de integrantes: toda la familia queda como opción', async () => {
    const c = await categories.create(category({ optionKind: 'member', membersCanNominate: false }));
    await options.addAllMembers(c.id);
    const ids = (await options.list(c.id)).map((o) => o.memberId);
    assert.ok(ids.includes(m1) && ids.includes(m2));
    await categories.remove(c.id);
  });

  test('apostar, cambiar la apuesta y quitarla', async () => {
    const c = await categories.create(category());
    await bets.place(m1, 'category', c.id, 111);
    await bets.place(m1, 'category', c.id, 222);
    assert.equal(await bets.getMine(m1, 'category', c.id), 222);
    await bets.clear(m1, 'category', c.id);
    assert.equal(await bets.getMine(m1, 'category', c.id), null);
    await categories.remove(c.id);
  });

  test('comentarios de categoría: agregar y borrar', async () => {
    const c = await categories.create(category({ allowComments: true }));
    await comments.add({ categoryId: c.id, memberId: m1, optionId: null, body: 'hola' });
    const [cm] = await comments.list(c.id);
    assert.equal(cm?.body, 'hola');
    await comments.remove(cm!.id);
    assert.equal((await comments.list(c.id)).length, 0);
    await categories.remove(c.id);
  });
});

describe('preguntas y respuestas (Yo / Mis números)', () => {
  test('crear, editar y borrar una pregunta', async () => {
    const q = await profile.createQuestion(question({ kind: 'number', unit: 'km' }));
    assert.equal(q.unit, 'km');
    const u = await profile.updateQuestion(q.id, { prompt: 'Otra' });
    assert.equal(u?.prompt, 'Otra');
    await profile.removeQuestion(q.id);
    assert.equal(await profile.getQuestion(q.id), null);
  });

  test('responder número, texto y canción (con su ficha)', async () => {
    const qn = await profile.createQuestion(question({ kind: 'number' }));
    const qs = await profile.createQuestion(question({ kind: 'song' }));
    const song: MediaItem = { kind: 'track', source: 'deezer', id: '3135556', title: 'Harder', subtitle: 'Daft Punk', year: null, image: null, wide: null, preview: null };
    await profile.saveAnswer(m1, { questionId: qn.id, valueNum: 42, valueText: '' });
    await profile.saveAnswer(m1, { questionId: qs.id, valueNum: null, valueText: 'Harder – Daft Punk', valueMedia: song });
    const mine = await profile.answersOfMember(m1);
    assert.equal(mine.find((a) => a.questionId === qn.id)?.valueNum, 42);
    assert.equal(mine.find((a) => a.questionId === qs.id)?.valueMedia?.title, 'Harder');
    // Cambiar la respuesta
    await profile.saveAnswer(m1, { questionId: qn.id, valueNum: 7, valueText: '' });
    assert.equal((await profile.answersFor(qn.id)).find((a) => a.memberId === m1)?.valueNum, 7);
    await profile.removeQuestion(qn.id);
    await profile.removeQuestion(qs.id);
  });
});

describe('música', () => {
  test('guardar el top con fichas y leerlo', async () => {
    const artist: MediaItem = { kind: 'artist', source: 'deezer', id: '27', title: 'Daft Punk', subtitle: '', year: null, image: null, wide: null, preview: null };
    await music.upsert(m1, { minutes: 1234, topArtists: ['Daft Punk'], topSongs: ['Harder – Daft Punk'], topGenre: 'Electrónica', note: '', artistsMedia: [artist], songsMedia: [null] });
    const e = await music.get(m1);
    assert.equal(e?.minutes, 1234);
    assert.deepEqual(e?.topArtists, ['Daft Punk']);
    assert.ok(Array.isArray(e?.artistsMedia));
    assert.equal(e?.artistsMedia?.[0]?.title, 'Daft Punk');
  });
});

describe('Nuestro 2026 (línea del tiempo)', () => {
  test('crear, editar, like, comentar y borrar un momento', async () => {
    const id = await timeline.create({ memberId: m1, title: 'Asado', date: '2026-09-18', photoUrl: PHOTO(`t-${uid()}`) });
    let row = (await timeline.list(m2)).find((r) => r.id === id);
    assert.equal(row?.eventDate, '2026-09-18');
    assert.equal(await timeline.toggleLike(id, m2), true);
    row = (await timeline.list(m2)).find((r) => r.id === id);
    assert.equal(row?.likes, 1);
    assert.equal(row?.likedByMe, true);
    assert.equal(await timeline.toggleLike(id, m2), false);
    await timeline.addComment(id, m2, '¡Qué buena!');
    const [c] = await timeline.comments(id);
    assert.equal(c?.text, '¡Qué buena!');
    await timeline.removeComment(c!.id);
    assert.equal((await timeline.comments(id)).length, 0);
    await timeline.update(id, { title: 'Asado del 18', date: '2026-09-19', photoUrl: PHOTO(`t-${uid()}`) });
    const edited = (await timeline.list(null)).find((r) => r.id === id);
    assert.equal(edited?.title, 'Asado del 18');
    assert.equal(edited?.eventDate, '2026-09-19');
    await timeline.remove(id);
    assert.equal(await timeline.get(id), null);
  });

  test('cumpleaños sale de la pregunta de fecha', async () => {
    const q = await profile.createQuestion(question({ prompt: '¿Cuándo es tu cumpleaños?', kind: 'date', section: 'basic' }));
    await profile.saveAnswer(m1, { questionId: q.id, valueNum: null, valueText: '1990-03-14' });
    assert.match((await timeline.birthdayOf(m1)) ?? '', /03-14$/);
    await profile.removeQuestion(q.id);
  });
});

describe('fotos de la app y caché de búsquedas', () => {
  test('portadas: agregar, listar y quitar (las 3 galerías)', async () => {
    for (const kind of ['family', 'numbers', 'timeline'] as const) {
      const url = PHOTO(`d-${uid()}`);
      await defaultPhotos.add(kind, url);
      const list = await defaultPhotos.list(kind);
      const item = list.find((p) => p.url === url);
      assert.ok(item, `no quedó la foto en ${kind}`);
      await defaultPhotos.remove(item!.id);
      assert.ok(!(await defaultPhotos.urls(kind)).includes(url));
    }
  });

  test('la caché devuelve listas como listas (y respeta el vencimiento)', async () => {
    const key = `test:${uid()}`;
    await mediaCache.set(key, [movie('1'), movie('2')]);
    const got = await mediaCache.get<MediaItem[]>(key, 24);
    assert.ok(Array.isArray(got), `la caché devolvió ${typeof got}`);
    assert.equal(got?.length, 2);
    assert.equal(await mediaCache.get(key, 0), null);
  });
});

describe('novedades (lo que no has visto)', () => {
  test('premio nuevo, opciones nuevas de otros y marcar como visto', async () => {
    const c = await categories.create(category());
    let n = await seen.news(m1);
    assert.ok(n.categories.some((x) => x.categoryId === c.id && x.isNew), 'el premio nuevo debía salir como novedad');
    assert.equal(await seen.touch(m1, `cat:${c.id}`), null);
    n = await seen.news(m1);
    assert.ok(!n.categories.some((x) => x.categoryId === c.id), 'tras abrirlo ya no es novedad');
    await new Promise((r) => setTimeout(r, 20));
    const optId = await options.nominate({ categoryId: c.id, memberId: m2, target: { kind: 'text', label: `Nueva ${uid()}`, description: '', imageUrl: null }, reason: '' });
    n = await seen.news(m1);
    assert.equal(n.categories.find((x) => x.categoryId === c.id)?.newOptions, 1);
    const prev = await seen.touch(m1, `cat:${c.id}`);
    assert.deepEqual(await seen.newOptionIds(c.id, m1, prev), [optId]);
    // Lo que nomino yo no es novedad para mí
    assert.deepEqual(await seen.newOptionIds(c.id, m2, prev), []);
    await categories.remove(c.id);
  });
});

describe('progreso (votar, apostar y datos)', () => {
  test('votar y apostar suben el progreso; nominar no', async () => {
    const c = await categories.create(category());
    await options.addText(c.id, { label: 'Uno' });
    const [o] = await options.list(c.id);
    const start = await members.completion(m2);
    await options.nominate({ categoryId: c.id, memberId: m2, target: { kind: 'text', label: 'Otra cosa', description: '', imageUrl: null }, reason: '' });
    const afterNominate = await members.completion(m2);
    await votes.replaceMine(c.id, m2, [{ optionId: o!.id, value: 1 }]);
    const afterVote = await members.completion(m2);
    await bets.place(m2, 'category', c.id, o!.id);
    const afterBet = await members.completion(m2);
    assert.ok(afterNominate <= start, 'nominar no debía subir el progreso');
    assert.ok(afterVote > afterNominate, 'votar debía subir el progreso');
    assert.ok(afterBet > afterVote, 'apostar debía subir el progreso');
    await categories.remove(c.id);
  });

  test('responder una pregunta sube el progreso; la música no', async () => {
    const q = await profile.createQuestion(question({ kind: 'number', inParty: false }));
    const start = await members.completion(m2);
    await music.upsert(m2, { minutes: 10, topArtists: ['X'], topSongs: [], topGenre: '', note: '' });
    assert.equal(await members.completion(m2), start, 'la música no debía cambiar el progreso');
    await profile.saveAnswer(m2, { questionId: q.id, valueNum: 3, valueText: '' });
    assert.ok((await members.completion(m2)) > start);
    await profile.removeQuestion(q.id);
  });
});

describe('reiniciar datos', () => {
  test('borra lo de prueba y mantiene integrantes, preguntas y los 4 premios con búsqueda', async () => {
    const c = await categories.create(category());
    await options.addText(c.id, { label: 'x' });
    const q = await profile.createQuestion(question());
    await profile.saveAnswer(m1, { questionId: q.id, valueNum: null, valueText: 'algo' });
    await timeline.create({ memberId: m1, title: 'Borrar', date: '2026-01-01', photoUrl: PHOTO(`r-${uid()}`) });

    const r = await reset.resetData();
    assert.ok(r.categories >= 1);
    assert.equal(await categories.get(c.id), null);
    assert.equal((await timeline.list(null)).length, 0);
    assert.equal((await profile.answersOfMember(m1)).length, 0);
    assert.ok(await profile.getQuestion(q.id), 'la pregunta debía mantenerse');
    assert.ok(await members.get(m1), 'el integrante debía mantenerse');
    const kinds = (await categories.listAll()).map((x) => x.mediaKind);
    assert.ok(kinds.every(Boolean), 'solo debían quedar premios con búsqueda');
    for (const k of ['artist', 'game', 'movie', 'tv']) assert.ok(kinds.includes(k as never), `falta ${k}`);
    await profile.removeQuestion(q.id);
  });
});
