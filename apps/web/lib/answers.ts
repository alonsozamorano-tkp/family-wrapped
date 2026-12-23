import { profile, state } from '@fw/db';
import { isOwnImageUrl, mediaLabel, type MediaItem } from '@fw/shared';
import { ApiError } from './api';

type AnswerIn = { questionId: number; valueNum: number | null; valueText: string; valueMedia?: MediaItem | null };

/**
 * Valida y guarda respuestas de "Mi año en datos".
 * Los integrantes solo pueden cambiar preguntas abiertas; el admin (anyPhase) puede corregir cualquiera.
 */
export async function saveAnswers(memberId: number, answers: AnswerIn[], opts: { anyPhase?: boolean } = {}) {
  const questions = new Map((await profile.listQuestions(true)).map((q) => [q.id, q]));
  if (!opts.anyPhase && (await state.get()).partyUnlocked) throw new ApiError(400, 'Las respuestas se cerraron: ya empezó la fiesta');
  for (const a of answers) {
    const q = questions.get(a.questionId);
    if (!q) throw new ApiError(400, 'Una de las preguntas no existe');
    if (q.kind === 'choice' && a.valueText && !q.choices.includes(a.valueText)) {
      throw new ApiError(400, `Opción inválida en "${q.prompt}"`);
    }
    if (q.kind === 'date' && a.valueText && !/^\d{4}-\d{2}-\d{2}$/.test(a.valueText)) {
      throw new ApiError(400, `Fecha inválida en "${q.prompt}"`);
    }
    if (a.valueMedia && (q.kind !== 'song' || a.valueMedia.kind !== 'track')) {
      throw new ApiError(400, `Respuesta inválida en "${q.prompt}"`);
    }
    if (q.kind === 'photo' && a.valueText && !isOwnImageUrl(a.valueText)) {
      throw new ApiError(400, `Foto inválida en "${q.prompt}"`);
    }
  }
  for (const a of answers) {
    const q = questions.get(a.questionId)!;
    await profile.saveAnswer(memberId, {
      questionId: q.id,
      valueNum: q.kind === 'number' ? a.valueNum : null,
      valueText: q.kind === 'number' ? '' : q.kind === 'song' && a.valueMedia ? mediaLabel(a.valueMedia) : a.valueText,
      valueMedia: q.kind === 'song' ? a.valueMedia ?? null : null,
    });
  }
}
