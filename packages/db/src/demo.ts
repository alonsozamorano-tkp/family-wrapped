import { UserError } from '@fw/shared';
import { db, toJson, transaction } from './client';

/**
 * Eventos de PRUEBA para ensayar las animaciones de resultados.
 * Todo queda marcado con is_demo = true y el título empieza con "🧪 PRUEBA ·".
 * Los integrantes no los ven; se borran con deleteDemo() (con votos, apuestas y respuestas).
 */
export const DEMO_PREFIX = '🧪 PRUEBA · ';

export interface DemoItem {
  kind: 'category' | 'question';
  id: number;
  title: string;
  animation: string;
  trigger: string;
}

/** Reparte votos: cada integrante vota una vez, en orden, según la cantidad para cada candidato. */
function plan(memberIds: number[], counts: number[]) {
  const out: { voter: number; candidateIdx: number }[] = [];
  let v = 0;
  counts.forEach((n, idx) => {
    for (let k = 0; k < n && v < memberIds.length; k++) out.push({ voter: memberIds[v++]!, candidateIdx: idx });
  });
  return out;
}

export async function hasDemo(): Promise<boolean> {
  const [r] = await db()<{ n: number }[]>`
    select (select count(*) from categories where is_demo) + (select count(*) from profile_questions where is_demo) as n`;
  return Number(r?.n ?? 0) > 0;
}

export async function createDemo(): Promise<DemoItem[]> {
  if (await hasDemo()) throw new UserError('Ya existen eventos de prueba: bórralos primero');
  const members = await db()<{ id: number; name: string }[]>`select id, name from members order by sort_order, name`;
  const ids = members.map((m) => m.id);
  if (ids.length < 4) throw new UserError('Se necesitan al menos 4 integrantes');
  const pick = (i: number) => ids[i % ids.length]!;
  const created: DemoItem[] = [];

  await transaction(async (t) => {
    // ── Categorías: los mismos integrantes, distintos repartos de votos ──
    const cats: { title: string; counts: number[]; offset: number; bets: [number, number][]; animation: string; trigger: string }[] = [
      {
        title: 'Paliza',
        counts: [10, 3, 2, 1],
        offset: 0,
        // Solo 1 de 6 apostó por el ganador → "Todo al rojo" y "Lobo de Wall Street"
        bets: [[0, 0], [1, 1], [2, 1], [3, 2], [4, 3], [5, 1]],
        animation: 'Barras (paliza)',
        trigger: 'El 1° tiene 1,8 veces o más los votos del 2° (10 vs 3).',
      },
      {
        title: 'Empate',
        counts: [6, 6, 3, 1],
        offset: 4,
        bets: [[0, 0], [1, 1], [2, 2], [3, 0]],
        animation: 'Barras de empate',
        trigger: 'Dos o más empatan en el 1° lugar (6 y 6).',
      },
      {
        title: 'Reñida',
        counts: [5, 4, 4, 3],
        offset: 8,
        // Acertar aquí (reñida) da "Francotirador"; el integrante 0 acierta todas → "Inversor de Bitcoin 2007"
        bets: [[0, 0], [1, 0], [2, 3], [3, 1]],
        animation: 'Suspenso uno por uno (3°, 2° y al final el 1°)',
        trigger: 'El 1° no duplica al 2° y el 3° está a 1 voto o a menos del 30% del 1° (5, 4, 4).',
      },
      {
        title: 'Podio',
        counts: [7, 4, 2, 1],
        offset: 12,
        bets: [[0, 0], [1, 2], [2, 1]],
        animation: 'Podio',
        trigger: 'Ganador claro pero sin paliza: el 1° no llega a 1,8× el 2° y el 3° queda lejos (7, 4, 2).',
      },
      {
        title: 'Nadie votó',
        counts: [],
        offset: 0,
        bets: [],
        animation: 'Pantalla “Nadie votó”',
        trigger: 'La categoría tiene candidatos pero 0 votos.',
      },
    ];

    let order = 900;
    for (const c of cats) {
      const title = `${DEMO_PREFIX}${c.title}`;
      const [cat] = await t<{ id: number }[]>`
        insert into categories (title, description, emoji, section, mode, phase, option_kind, members_can_nominate,
          max_nominations, max_votes, allow_self_vote, allow_comments, sort_order, is_demo)
        values (${title}, 'Evento de prueba para ensayar animaciones. Se borra después.', '🧪', 'awards', 'vote', 'voting',
          'member', false, 3, 1, true, false, ${order++}, true)
        returning id`;
      const catId = cat!.id;
      await t`insert into options (category_id, label, member_id) select ${catId}, name, id from members`;
      const opts = await t<{ id: number; memberId: number }[]>`select id, member_id from options where category_id = ${catId}`;
      const optionOf = (memberId: number) => opts.find((o) => o.memberId === memberId)!.id;
      // Candidatos de esta categoría: 4 integrantes distintos según offset
      const candidates = [0, 1, 2, 3].map((i) => pick(c.offset + i));
      for (const v of plan(ids, c.counts)) {
        await t`insert into votes (category_id, option_id, member_id, value) values (${catId}, ${optionOf(candidates[v.candidateIdx]!)}, ${v.voter}, 1)`;
      }
      for (const [bettorIdx, candIdx] of c.bets) {
        await t`
          insert into bets (member_id, target_kind, target_id, choice) values (${pick(bettorIdx)}, 'category', ${catId}, ${optionOf(candidates[candIdx]!)})
          on conflict do nothing`;
      }
      created.push({ kind: 'category', id: catId, title, animation: c.animation, trigger: c.trigger });
    }

    // ── Preguntas de Mis números (cada tipo tiene su animación) ──
    const q = async (prompt: string, kind: string, unit: string, choices: string[]) => {
      const [row] = await t<{ id: number }[]>`
        insert into profile_questions (prompt, kind, unit, choices, phase, sort_order, section, clue, in_party, is_demo)
        values (${DEMO_PREFIX + prompt}, ${kind}, ${unit}, ${toJson(choices)}::text::jsonb, 'open', ${order++}, 'fun', '', true, true)
        returning id`;
      return row!.id;
    };

    const numId = await q('¿Cuántas tazas de café tomaste este año?', 'number', 'tazas', []);
    const nums = [730, 512, 365, 300, 180, 90, 12, 0];
    for (let i = 0; i < nums.length && i < ids.length; i++) {
      await t`insert into profile_answers (question_id, member_id, value_num, value_text) values (${numId}, ${pick(i)}, ${nums[i]!}, '')`;
    }
    for (const [b, c] of [[1, 0], [2, 3], [3, 0]] as const) {
      await t`insert into bets (member_id, target_kind, target_id, choice) values (${pick(b)}, 'question', ${numId}, ${pick(c)}) on conflict do nothing`;
    }
    created.push({
      kind: 'question',
      id: numId,
      title: `${DEMO_PREFIX}¿Cuántas tazas de café tomaste este año?`,
      animation: 'Ranking de barras + panel de apuestas',
      trigger: 'Pregunta de tipo Número: barras de mayor a menor y, al final, quién acertó la apuesta.',
    });

    const textId = await q('Tu frase del año', 'text', '', []);
    const phrases = ['Ya voy llegando (prueba)', '¿Quién se comió lo último? (prueba)', 'Este año sí empiezo el gym (prueba)', 'Yo no fui (prueba)', 'Mañana lo hago (prueba)', 'Está todo bien (prueba)'];
    for (let i = 0; i < phrases.length && i < ids.length; i++) {
      await t`insert into profile_answers (question_id, member_id, value_text) values (${textId}, ${pick(i + 2)}, ${phrases[i]!})`;
    }
    created.push({
      kind: 'question',
      id: textId,
      title: `${DEMO_PREFIX}Tu frase del año`,
      animation: 'Tarjetas que se dan vuelta y luego muestran de quién es cada respuesta',
      trigger: 'Pregunta de tipo Texto (o Fecha).',
    });

    const choiceId = await q('¿Dónde pasarías tus vacaciones ideales?', 'choice', '', ['Playa', 'Campo', 'Ciudad', 'Nieve']);
    const dist = ['Playa', 'Playa', 'Playa', 'Playa', 'Campo', 'Campo', 'Campo', 'Ciudad', 'Ciudad', 'Nieve'];
    for (let i = 0; i < dist.length && i < ids.length; i++) {
      await t`insert into profile_answers (question_id, member_id, value_text) values (${choiceId}, ${pick(i + 5)}, ${dist[i]!})`;
    }
    created.push({
      kind: 'question',
      id: choiceId,
      title: `${DEMO_PREFIX}¿Dónde pasarías tus vacaciones ideales?`,
      animation: 'Barras por opción con las caras de quién eligió cada una',
      trigger: 'Pregunta de tipo Opciones.',
    });

    // Foto: usamos fotos ya subidas (de integrantes o de la familia), si hay.
    const urls = (
      await t<{ url: string }[]>`
        (select url from member_photos order by id limit 6) union (select url from default_photos order by id limit 6) limit 6`
    ).map((r) => r.url);
    if (urls.length > 0) {
      const photoId = await q('Tu foto del año', 'photo', '', []);
      for (let i = 0; i < urls.length && i < ids.length; i++) {
        await t`insert into profile_answers (question_id, member_id, value_text) values (${photoId}, ${pick(i + 1)}, ${urls[i]!})`;
      }
      created.push({
        kind: 'question',
        id: photoId,
        title: `${DEMO_PREFIX}Tu foto del año`,
        animation: 'Muro de fotos que se dan vuelta y luego el nombre de cada uno',
        trigger: 'Pregunta de tipo Foto (usa fotos ya subidas a la app).',
      });
    }
  });
  return created;
}

/** Borra TODOS los eventos de prueba, con sus votos, apuestas y respuestas. */
export async function deleteDemo(): Promise<{ categories: number; questions: number }> {
  return transaction(async (t) => {
    await t`delete from bets where target_kind = 'category' and target_id in (select id from categories where is_demo)`;
    await t`delete from bets where target_kind = 'question' and target_id in (select id from profile_questions where is_demo)`;
    const c = await t`delete from categories where is_demo returning id`;
    const q = await t`delete from profile_questions where is_demo returning id`;
    return { categories: c.length, questions: q.length };
  });
}

/** Lista de los eventos de prueba existentes (para el admin). */
export async function listDemo(): Promise<{ kind: 'category' | 'question'; id: number; title: string; phase: string }[]> {
  return db()<{ kind: 'category' | 'question'; id: number; title: string; phase: string }[]>`
    select 'category' as kind, id, title, phase from categories where is_demo
    union all
    select 'question', id, prompt, phase from profile_questions where is_demo
    order by kind, id`;
}
