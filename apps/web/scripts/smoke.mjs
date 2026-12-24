#!/usr/bin/env node
/**
 * Prueba de humo de la app levantada (next start): entra como integrante y como admin,
 * abre todas las pantallas y APIs, y crea / edita / borra cosas. Falla si algo responde 5xx.
 *
 *   BASE_URL=http://localhost:3000 ADMIN_PASSWORD=… node scripts/smoke.mjs
 */
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'test';
const PHOTO = (n) => `https://test.supabase.co/storage/v1/object/public/images/smoke/${n}.webp`;

const failures = [];
let passed = 0;

function cookieFrom(res, name) {
  const all = res.headers.getSetCookie?.() ?? [];
  const c = all.find((x) => x.startsWith(`${name}=`));
  return c ? c.split(';')[0] : '';
}

async function call(label, path, { method = 'GET', body, cookie = '', expect } = {}) {
  let res;
  let text = '';
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    text = await res.text();
  } catch (e) {
    failures.push(`${label}: ${method} ${path} → no respondió (${e.message})`);
    return { status: 0, json: null, res: null };
  }
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  const ok = expect ? expect(res.status, json) : res.status < 500;
  if (ok) passed++;
  else failures.push(`${label}: ${method} ${path} → ${res.status} ${text.slice(0, 300)}`);
  return { status: res.status, json, res };
}

const is2xx = (s) => s >= 200 && s < 300;

// ───────── Integrante ─────────
await call('salud', '/api/health', { expect: is2xx });
const membersRes = await call('integrantes', '/api/members', { expect: (s, j) => is2xx(s) && Array.isArray(j) && j.length > 0 });
const me = membersRes.json?.[0];
const other = membersRes.json?.[1];
if (!me) {
  console.error('No hay integrantes: corre el seed antes.');
  process.exit(1);
}
const login = await call('entrar', '/api/auth/login', { method: 'POST', body: { memberId: me.id }, expect: is2xx });
const M = cookieFrom(login.res, 'fw_member');
if (!M) failures.push('entrar: no llegó la cookie de sesión');

for (const page of ['/', '/entrar', '/inicio', '/premios', '/yo', '/numeros', '/linea', '/jugar', '/fiesta', '/perfil', '/datos', '/musica']) {
  await call('pantalla', page, { cookie: M });
}
for (const api of ['/api/home', '/api/premios', '/api/profile', '/api/music', '/api/recommendation', '/api/party', '/api/me/photos', '/api/news', '/api/party/pulse']) {
  await call('api celular', api, { cookie: M });
}
const tl = await call('Nuestro 2026', '/api/timeline', {
  cookie: M,
  expect: (s, j) => is2xx(s) && Array.isArray(j?.events) && Array.isArray(j?.ideas),
});
if (tl.json?.ideas?.length) {
  const idea = tl.json.ideas[0];
  if (!/ de /.test(idea.example)) failures.push(`ideas: el título preliminar no trae el nombre ("${idea.example}")`);
}

// Búsquedas (sin claves de TMDB/IGDB deben responder 503 con mensaje, nunca 500)
for (const kind of ['movie', 'tv', 'game']) {
  await call('buscar', `/api/media/search?kind=${kind}&q=dune`, { cookie: M, expect: (s) => s !== 500 && s !== 504 });
  await call('ideas', `/api/media/suggest?kind=${kind}`, { cookie: M, expect: (s) => s !== 500 && s !== 504 });
}
await call('buscar (tipo inválido)', '/api/media/search?kind=hack&q=x', { cookie: M, expect: (s) => s === 400 });
await call('buscar sin sesión', '/api/media/search?kind=movie&q=x', { expect: (s) => s === 401 });

// ───────── Admin ─────────
const adminLogin = await call('admin entrar', '/api/admin/login', { method: 'POST', body: { password: ADMIN_PASSWORD }, expect: is2xx });
const A = cookieFrom(adminLogin.res, 'fw_admin');
if (!A) failures.push('admin entrar: no llegó la cookie');
await call('admin clave mala', '/api/admin/login', { method: 'POST', body: { password: 'mala' }, expect: (s) => s === 401 });
await call('admin sin sesión', '/api/admin/categories', { expect: (s) => s === 401 || s === 403 });

for (const page of [
  '/admin', '/admin/login', '/admin/categorias', '/admin/yo', '/admin/numeros', '/admin/musica', '/admin/linea', '/admin/integrantes',
  '/admin/juegos', '/admin/ia', '/admin/fiesta', '/admin/qr', '/admin/fotos', '/admin/registro', '/admin/reiniciar', '/admin/datos',
]) {
  await call('pantalla admin', page, { cookie: A });
}
for (const api of [
  '/api/admin/overview', '/api/admin/categories', '/api/admin/members', '/api/admin/questions', '/api/admin/music', '/api/admin/timeline',
  '/api/admin/logs', '/api/admin/achievements', '/api/admin/games', '/api/admin/auto', '/api/admin/state', '/api/admin/screen',
  '/api/admin/default-photos?kind=family', '/api/admin/default-photos?kind=numbers', '/api/admin/default-photos?kind=timeline',
  '/api/admin/rounds', '/api/admin/demo', '/api/admin/export', '/api/admin/ai', '/api/admin/members/progress',
]) {
  await call('api admin', api, { cookie: A });
}

// CRUD premio (admin) + nominar / votar / apostar (integrante)
const newCat = {
  title: 'Premio de humo', description: 'smoke', emoji: '🧪', section: 'awards', mode: 'vote', phase: 'voting', optionKind: 'text',
  membersCanNominate: true, maxNominations: 20, maxVotes: 1, allowSelfVote: true, allowComments: false, sortOrder: 999, mediaKind: null,
};
const created = await call('crear premio', '/api/admin/categories', { method: 'POST', body: newCat, cookie: A, expect: (s, j) => is2xx(s) && j?.id });
const catId = created.json?.id;
if (catId) {
  await call('ver premio', `/api/admin/categories/${catId}`, { cookie: A, expect: is2xx });
  await call('editar premio', `/api/admin/categories/${catId}`, { method: 'PATCH', body: { ...newCat, title: 'Premio de humo 2' }, cookie: A, expect: is2xx });
  await call('pantalla premio (admin)', `/admin/categorias/${catId}`, { cookie: A });
  await call('pantalla premio', `/c/${catId}`, { cookie: M });
  await call('ver premio (celular)', `/api/categories/${catId}`, { cookie: M, expect: (s, j) => is2xx(s) && Array.isArray(j?.newOptionIds) });
  const nom = await call('nominar', `/api/categories/${catId}/nominations`, { method: 'POST', body: { label: 'Pan amasado', imageUrl: PHOTO('nom') }, cookie: M, expect: is2xx });
  const optionId = nom.json?.optionId;
  if (optionId) {
    await call('votar', `/api/categories/${catId}/votes`, { method: 'POST', body: { optionIds: [optionId] }, cookie: M });
    await call('apostar', '/api/bets', { method: 'POST', body: { targetKind: 'category', targetId: catId, choice: optionId }, cookie: M });
    await call('caca a mi propia nominación (no se puede)', `/api/options/${optionId}/reaction`, { method: 'POST', body: { kind: 'poop' }, cookie: M, expect: (s) => s === 400 });
    await call('reacción inválida', `/api/options/${optionId}/reaction`, { method: 'POST', body: { kind: 'love' }, cookie: M, expect: (s) => s === 400 });
    await call('premio trae reacciones', `/api/categories/${catId}`, { cookie: M, expect: (s, j) => is2xx(s) && typeof j?.reactions?.superLeft === 'number' });
  }
  // Cambiar tipo de candidatos y forma de votar: el celular debe verlo al tiro, sin las opciones viejas
  await call('cambiar a integrantes + tinder', `/api/admin/categories/${catId}`, { method: 'PATCH', body: { ...newCat, optionKind: 'member', mode: 'swipe' }, cookie: A, expect: is2xx });
  await call('celular ve el cambio', `/api/categories/${catId}`, {
    cookie: M,
    expect: (s, j) => is2xx(s) && j?.category?.mode === 'swipe' && j?.category?.optionKind === 'member' && j.options.length > 0 && j.options.every((o) => o.memberId),
  });
  await call('volver a cosas + votación', `/api/admin/categories/${catId}`, { method: 'PATCH', body: { ...newCat, optionKind: 'text', mode: 'vote' }, cookie: A, expect: is2xx });
  await call('celular ve cosas sin integrantes', `/api/categories/${catId}`, {
    cookie: M,
    expect: (s, j) => is2xx(s) && j?.category?.optionKind === 'text' && j?.category?.membersCanNominate === true && j.options.every((o) => !o.memberId),
  });
  await call('borrar premio', `/api/admin/categories/${catId}`, { method: 'DELETE', cookie: A, expect: is2xx });
}

// Premio con búsqueda: sin ficha debe rechazar (400), no caerse
const cats = await call('premios con búsqueda', '/api/admin/categories', { cookie: A, expect: is2xx });
const movieCat = Array.isArray(cats.json) ? cats.json.find((c) => c.mediaKind === 'movie') : null;
if (!movieCat) failures.push('falta el premio "Película del año"');
else {
  await call('nominar sin ficha', `/api/categories/${movieCat.id}/nominations`, { method: 'POST', body: { label: 'algo' }, cookie: M, expect: (s) => s === 400 });
  const media = { kind: 'movie', source: 'tmdb', id: '693134', title: 'Dune: Parte Dos', subtitle: '2024', year: 2024, image: 'https://image.tmdb.org/t/p/w342/x.jpg', wide: null, preview: null };
  await call('nominar película', `/api/categories/${movieCat.id}/nominations`, { method: 'POST', body: { media }, cookie: M, expect: is2xx });
  await call('nominar con imagen falsa', `/api/categories/${movieCat.id}/nominations`, {
    method: 'POST', body: { media: { ...media, id: '1', image: 'https://evil.com/x.jpg' } }, cookie: M, expect: (s) => s === 400,
  });
}

// CRUD pregunta (admin) + responder (integrante)
const q = await call('crear pregunta', '/api/admin/questions', {
  method: 'POST', cookie: A, expect: (s, j) => is2xx(s) && j?.id,
  body: { prompt: '¿Pregunta de humo?', kind: 'number', unit: 'veces', choices: [], phase: 'open', sortOrder: 999, section: 'year', clue: '', inParty: true },
});
await call('Mis números solo acepta número', '/api/admin/questions', {
  method: 'POST', cookie: A, expect: (s) => s === 400,
  body: { prompt: '¿Texto?', kind: 'text', unit: '', choices: [], phase: 'open', sortOrder: 999, section: 'year', clue: '', inParty: true },
});
if (q.json?.id) {
  await call('editar pregunta', `/api/admin/questions/${q.json.id}`, { method: 'PATCH', cookie: A, body: { prompt: '¿Pregunta de humo 2?' } });
  await call('responder número', '/api/profile', { method: 'PUT', cookie: M, expect: is2xx, body: { answers: [{ questionId: q.json.id, valueNum: 12, valueText: '' }] } });
  await call('editar a texto (no permitido)', `/api/admin/questions/${q.json.id}`, { method: 'PATCH', cookie: A, body: { kind: 'text' }, expect: (s) => s === 400 });
  await call('borrar pregunta', `/api/admin/questions/${q.json.id}`, { method: 'DELETE', cookie: A, expect: is2xx });
}

// Música
await call('guardar música', '/api/music', {
  method: 'PUT', cookie: M,
  body: { minutes: 1000, topArtists: ['Daft Punk', '', '', '', ''], topSongs: ['Harder – Daft Punk', '', '', '', ''], topGenre: 'Electrónica', note: '', artistsMedia: [null, null, null, null, null], songsMedia: [null, null, null, null, null] },
});

// Nuestro 2026: crear, like, comentar, editar, borrar
const ev = await call('crear momento', '/api/timeline', { method: 'POST', cookie: M, body: { title: 'Momento de humo', date: '2026-09-18', photoUrl: PHOTO('a') }, expect: (s, j) => is2xx(s) && j?.id });
await call('momento de otro año', '/api/timeline', { method: 'POST', cookie: M, body: { title: 'x', date: '2025-09-18', photoUrl: PHOTO('b') }, expect: (s) => s === 400 });
if (ev.json?.id) {
  const id = ev.json.id;
  await call('like', `/api/timeline/${id}/like`, { method: 'POST', cookie: M, expect: is2xx });
  await call('comentar', `/api/timeline/${id}/comments`, { method: 'POST', cookie: M, body: { text: '¡Bacán!' }, expect: is2xx });
  await call('ver momento', `/api/timeline/${id}`, { cookie: M, expect: (s, j) => is2xx(s) && Array.isArray(j?.comments) });
  if (other) {
    const l2 = await call('entrar (otro)', '/api/auth/login', { method: 'POST', body: { memberId: other.id }, expect: is2xx });
    const M2 = cookieFrom(l2.res, 'fw_member');
    await call('editar momento ajeno', `/api/timeline/${id}`, { method: 'PATCH', cookie: M2, body: { title: 'hack', date: '2026-01-01', photoUrl: PHOTO('c') }, expect: (s) => s === 403 || s === 404 });
  }
  await call('editar momento', `/api/timeline/${id}`, { method: 'PATCH', cookie: M, body: { title: 'Momento de humo 2', date: '2026-09-19', photoUrl: PHOTO('a') }, expect: is2xx });
  await call('admin ve momentos', '/api/admin/timeline', { cookie: A, expect: is2xx });
  await call('borrar momento', `/api/timeline/${id}`, { method: 'DELETE', cookie: M, expect: is2xx });
}

// Modo prueba con datos reales: recorre toda la presentación y premios SIN cerrar votaciones
const testCat = await call('premio para la prueba', '/api/admin/categories', {
  method: 'POST', cookie: A, expect: (s, j) => is2xx(s) && j?.id,
  body: { ...newCat, title: 'Premio de prueba (fiesta)', optionKind: 'member', membersCanNominate: false },
});
// Juegos de Claude (import): Adivina quién es con pistas elegidas, conclusión y ¿quién dijo esto?, en orden
const fam = await call('integrantes', '/api/members', { cookie: M, expect: is2xx });
const names = Array.isArray(fam.json) ? fam.json.map((m) => m.name) : [];
if (names.length >= 3) {
  const plan = { games: [
    { type: 'guess_who', target: names[0], clues: ['Pista difícil', 'Pista media', 'Pista fácil'] },
    { type: 'conclusion', question: '¿Quién es el más entretenido?', answerType: 'choice', choices: names.slice(0, 3), correctChoice: names[1], explanation: 'porque sí' },
    { type: 'who_said', quote: 'Me encanta el pan amasado', context: '¿Tu comida favorita?', answer: names[2], choices: names.slice(0, 3), explanation: 'lo dijo en Yo' },
    { type: 'guess_who', target: 'Nadie Inexistente', clues: ['a', 'b', 'c'] },
    { type: 'most_likely', question: '¿Quién es más probable que se coma todo el pan?', choices: names.slice(0, 3), correctChoice: names[0], explanation: 'pan' },
  ] };
  await call('importar juegos de Claude', '/api/admin/ai/import', {
    method: 'POST', cookie: A, body: { text: '```json\n' + JSON.stringify(plan) + '\n```' },
    expect: (s, j) => is2xx(s) && j?.count === 4 && j?.guessWho === 1 && j?.discarded === 1,
  });
  await call('cola de juegos en orden', '/api/admin/ai', {
    cookie: A, expect: (s, j) => is2xx(s) && j?.guessWho?.length === 1 && j.guessWho[0].order === 1 && j?.queued?.length === 3 && j.queued[0].sortOrder === 2 && j.queued[2].prompt === '¿Quién es más probable que se coma todo el pan?',
  });
}
await call('estado del modo automático', '/api/admin/auto', { cookie: A, expect: (s, j) => is2xx(s) && typeof j?.canFinish === 'boolean' });
await call('empezar prueba', '/api/admin/auto', { method: 'POST', cookie: A, body: { action: 'test', memberIds: [me.id] }, expect: is2xx });
const seenScreens = new Set();
for (let i = 0; i < 40; i++) {
  const st = await call('siguiente (prueba)', '/api/admin/auto', { method: 'POST', cookie: A, body: { action: 'next' }, expect: (s) => s < 500 });
  const scr = await call('pantalla de la tele', '/api/admin/screen', { cookie: A, expect: (s, j) => is2xx(s) && j?.view?.type !== 'missing' });
  if (scr.json?.view?.type) seenScreens.add(scr.json.view.type);
  if (scr.json?.view?.type === 'progress' && !(Array.isArray(scr.json.view.rows) && scr.json.view.rows.length > 0 && typeof scr.json.view.rows[0].completion === 'number')) {
    failures.push('la pantalla de progreso no trae las barras');
  }
  if (st.status === 400) break; // terminó la fiesta
}
await call('volver atrás', '/api/admin/auto', { method: 'POST', cookie: A, body: { action: 'back' }, expect: (s) => s < 500 });
console.log('pantallas vistas en la prueba:', [...seenScreens].join(', '));
if (!seenScreens.has('intro')) failures.push('la prueba no mostró la presentación');
if (!seenScreens.has('progress')) failures.push('la prueba no mostró la pantalla de progreso');
if ((seenScreens.has('game') || seenScreens.has('round')) && !seenScreens.has('claudito')) failures.push('los juegos salieron sin el anuncio JUEGO CLAUDITO');
if (testCat.json?.id) {
  await call('la prueba NO cierra el premio', `/api/categories/${testCat.json.id}`, {
    cookie: M, expect: (s, j) => is2xx(s) && j?.category?.phase !== 'revealed',
  });
  const det = await call('opciones del premio', `/api/categories/${testCat.json.id}`, { cookie: M });
  const opt = det.json?.options?.find((o) => o.memberId !== me.id) ?? det.json?.options?.[0];
  if (opt) await call('se puede votar durante la prueba', `/api/categories/${testCat.json.id}/votes`, { method: 'POST', cookie: M, body: { optionIds: [opt.id] }, expect: is2xx });
  await call('se puede apostar durante la prueba', '/api/bets', { method: 'POST', cookie: M, body: { targetKind: 'category', targetId: testCat.json.id, choice: opt?.id ?? 0 }, expect: is2xx });
}
// Final: los 8 logros (2 filas de 4) y la tabla
await call('final: logros', '/api/admin/screen', { method: 'PUT', cookie: A, body: { type: 'final', step: 'awards' }, expect: is2xx });
await call('tele: 8 logros', '/api/admin/screen', { cookie: A, expect: (s, j) => is2xx(s) && j?.view?.type === 'final' && j.view.step === 'awards' && j.view.awards?.length === 8 });
await call('siguiente: tabla completa', '/api/admin/auto', { method: 'POST', cookie: A, body: { action: 'next' }, expect: is2xx });
await call('tele: tabla', '/api/admin/screen', { cookie: A, expect: (s, j) => is2xx(s) && j?.view?.step === 'table' });
await call('terminar fiesta (salta a resultados)', '/api/admin/auto', { method: 'POST', cookie: A, body: { action: 'finish' }, expect: (s) => s < 500 });
await call('terminar prueba', '/api/admin/auto', { method: 'POST', cookie: A, body: { action: 'endTest' }, expect: is2xx });
if (names.length >= 3) {
  await call('la prueba devuelve los juegos a la cola', '/api/admin/ai', { cookie: A, expect: (s, j) => is2xx(s) && j?.guessWho?.length === 1 && j?.queued?.length === 3 });
}

// Reiniciar datos (al final): sin la palabra no hace nada; con ella, borra
await call('reiniciar sin confirmar', '/api/admin/reset', { method: 'POST', cookie: A, body: { confirm: 'no' }, expect: (s) => s === 400 });
await call('reiniciar', '/api/admin/reset', { method: 'POST', cookie: A, body: { confirm: 'BORRAR' }, expect: is2xx });
await call('celular después de reiniciar', '/api/home', { cookie: M, expect: is2xx });
await call('premios después de reiniciar', '/api/premios', { cookie: M, expect: is2xx });

console.log(`\n${passed} pasaron, ${failures.length} fallaron`);
if (failures.length) {
  for (const f of failures) console.log(`✖ ${f}`);
  process.exit(1);
}
