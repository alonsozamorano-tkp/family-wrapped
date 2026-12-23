import { db } from './client';

export interface ResetResult {
  categories: number;
  options: number;
  votes: number;
  nominations: number;
  bets: number;
  events: number;
  answers: number;
  photos: number;
  /** rutas en Supabase Storage de las imágenes borradas (para borrar los archivos) */
  paths: string[];
}

/**
 * Reinicia los datos de la familia para partir de cero (no se ejecuta en los despliegues:
 * solo desde Admin → Reiniciar datos).
 * Borra: premios (menos los que nominan con búsqueda, que quedan vacíos), votos, apuestas,
 * nominaciones, comentarios, momentos de Nuestro 2026 (con likes y comentarios), todas las fotos,
 * respuestas de Yo / Mis números, música, trofeos y eventos de prueba.
 * Mantiene: integrantes, preguntas, juegos y ajustes.
 */
export async function resetData(): Promise<ResetResult> {
  return db().begin(async (t) => {
    const count = async (q: Promise<unknown[]>) => (await q).length;
    const paths = (await t<{ path: string }[]>`select path from images where path is not null`).map((r) => r.path);

    const votes = await count(t`delete from votes returning 1`);
    const bets = await count(t`delete from bets returning 1`);
    const nominations = await count(t`delete from nominations returning 1`);
    await t`delete from comments`;
    await t`delete from reactions`;
    const options = await count(t`delete from options returning 1`);
    const categories = await count(t`delete from categories where media_kind is null returning 1`);
    await t`update categories set phase = 'voting'`;

    const events = await count(t`delete from timeline_events returning 1`);

    const answers = await count(t`delete from profile_answers returning 1`);
    await t`delete from music_entries`;
    await t`delete from profile_questions where is_demo`;
    await t`update profile_questions set phase = 'open' where phase = 'revealed'`;

    const photos = (await count(t`delete from member_photos returning 1`)) + (await count(t`delete from default_photos returning 1`));
    await t`update members set photo_url = null`;
    await t`delete from images`;

    await t`delete from achievements`;
    await t`delete from party_participants`;
    await t`update members set completion = member_completion(id)`;

    return { categories, options, votes, nominations, bets, events, answers, photos, paths };
  }) as Promise<ResetResult>;
}
