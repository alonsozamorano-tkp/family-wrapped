/** Tests de las validaciones compartidas (lo que el servidor acepta o rechaza). */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  categoryInputSchema,
  isMediaUrl,
  isOwnImageUrl,
  mediaItemSchema,
  mediaLabel,
  nominateSchema,
  timelineEventSchema,
} from '../src/index';

const PHOTO = 'https://abc.supabase.co/storage/v1/object/public/images/x/y.webp';

describe('Nuestro 2026: fechas', () => {
  test('acepta fechas reales del 2026', () => {
    for (const date of ['2026-01-01', '2026-02-28', '2026-09-18', '2026-12-31']) {
      assert.ok(timelineEventSchema.safeParse({ title: 'x', date, photoUrl: PHOTO }).success, date);
    }
  });
  test('rechaza otros años y fechas que no existen', () => {
    for (const date of ['2025-12-31', '2027-01-01', '2026-02-29', '2026-04-31', '2026-13-01', '18-09-2026']) {
      assert.ok(!timelineEventSchema.safeParse({ title: 'x', date, photoUrl: PHOTO }).success, date);
    }
  });
  test('pide nombre y foto propia', () => {
    assert.ok(!timelineEventSchema.safeParse({ title: '', date: '2026-01-01', photoUrl: PHOTO }).success);
    assert.ok(!isOwnImageUrl('https://evil.com/a.webp'));
    assert.ok(isOwnImageUrl(PHOTO));
  });
});

describe('fichas de las APIs (películas, música…)', () => {
  const ok = { kind: 'movie', source: 'tmdb', id: '693134', title: 'Dune', subtitle: '2024', year: 2024, image: 'https://image.tmdb.org/t/p/w342/a.jpg', wide: null, preview: null };
  test('acepta imágenes de los sitios oficiales', () => {
    assert.ok(mediaItemSchema.safeParse(ok).success);
    assert.ok(isMediaUrl('https://images.igdb.com/igdb/image/upload/t_cover_big/abc.jpg'));
    assert.ok(isMediaUrl('https://cdn-images.dzcdn.net/images/cover/x/250x250.jpg'));
  });
  test('rechaza imágenes de otros sitios o sin https', () => {
    assert.ok(!mediaItemSchema.safeParse({ ...ok, image: 'https://evil.com/a.jpg' }).success);
    assert.ok(!isMediaUrl('http://image.tmdb.org/t/p/w342/a.jpg'));
    assert.ok(!mediaItemSchema.safeParse({ ...ok, id: 'a b; drop' }).success);
  });
  test('texto de una canción incluye al artista', () => {
    assert.equal(mediaLabel({ kind: 'track', title: 'Harder', subtitle: 'Daft Punk' }), 'Harder – Daft Punk');
    assert.equal(mediaLabel({ kind: 'movie', title: 'Dune', subtitle: '2024' }), 'Dune');
  });
  test('nominar: sirve con ficha, con integrante o con nombre', () => {
    assert.ok(nominateSchema.safeParse({ media: ok }).success);
    assert.ok(nominateSchema.safeParse({ targetMemberId: 3 }).success);
    assert.ok(nominateSchema.safeParse({ label: 'Pan amasado' }).success);
    assert.ok(!nominateSchema.safeParse({}).success);
  });
});

describe('premios', () => {
  const base = {
    title: 'Película del año', description: '', emoji: '🎬', section: 'awards', mode: 'vote', optionKind: 'text',
    membersCanNominate: true, maxNominations: 20, maxVotes: 1, allowSelfVote: true, allowComments: false, sortOrder: 1,
  };
  test('acepta un premio con búsqueda', () => {
    assert.ok(categoryInputSchema.safeParse({ ...base, mediaKind: 'movie' }).success);
    assert.ok(categoryInputSchema.safeParse({ ...base, mediaKind: null }).success);
  });
  test('rechaza un tipo de búsqueda desconocido y títulos vacíos', () => {
    assert.ok(!categoryInputSchema.safeParse({ ...base, mediaKind: 'libros' }).success);
    assert.ok(!categoryInputSchema.safeParse({ ...base, title: ' ' }).success);
  });
});
