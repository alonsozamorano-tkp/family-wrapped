import { z } from 'zod';
import {
  CATEGORY_MODES,
  CATEGORY_PHASES,
  CATEGORY_SECTIONS,
  GAME_KINDS,
  OPTION_KINDS,
  QUESTION_KINDS,
  QUESTION_PHASES,
  QUESTION_SECTIONS,
  ROUND_STATUSES,
} from './types';
import { MEDIA_KINDS, mediaItemSchema } from './media';

// Nota: evitamos `.default()` a propósito. En los PATCH un default rellenaría
// campos que el admin no quiso tocar. Los valores por omisión se ponen en el servidor.

const text = (max: number) => z.string().trim().max(max);
const id = z.number().int().positive();

const imageUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https?:\/\//i.test(v), 'La imagen debe ser un link que empiece con http');

export const loginSchema = z.object({
  memberId: id,
  pin: z.string().regex(/^\d{4,6}$/, 'El PIN debe tener entre 4 y 6 números'),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1, 'Escribe la clave'),
});

export const nominateSchema = z
  .object({
    targetMemberId: id.optional(),
    label: text(80).optional(),
    description: text(300).optional(),
    imageUrl: imageUrl.optional(),
    reason: text(280).optional(),
    media: mediaItemSchema.optional(),
  })
  .refine((v) => v.targetMemberId || v.media || (v.label && v.label.length > 0), 'Elige a alguien o escribe una opción');

export const removeNominationSchema = z.object({ optionId: id });

export const voteListSchema = z.object({
  optionIds: z.array(id).max(200),
});

export const voteSingleSchema = z.object({
  optionId: id,
  value: z.number().int().min(0).max(5),
});

export const commentSchema = z.object({
  body: z.string().trim().min(1, 'Escribe algo').max(500, 'Máximo 500 caracteres'),
  optionId: id.nullable().optional(),
});

export const musicSchema = z.object({
  minutes: z.number().int().min(0).max(600000).nullable(),
  topArtists: z.array(text(80)).max(5),
  topSongs: z.array(text(120)).max(5),
  topGenre: text(60),
  note: text(280),
  artistsMedia: z.array(mediaItemSchema.nullable()).max(5).optional(),
  songsMedia: z.array(mediaItemSchema.nullable()).max(5).optional(),
});

export const memberInputSchema = z.object({
  name: z.string().trim().min(1, 'Falta el nombre').max(40),
  emoji: z.string().trim().min(1).max(16),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color inválido'),
  sortOrder: z.number().int(),
});
export const memberPatchSchema = memberInputSchema.partial();

/** Agregar una foto a la galería de un integrante. */
export const addPhotoSchema = z.object({ url: imageUrl });

export const categoryInputSchema = z.object({
  title: z.string().trim().min(1, 'Falta el título').max(80),
  description: text(400),
  emoji: z.string().trim().min(1).max(16),
  section: z.enum(CATEGORY_SECTIONS),
  mode: z.enum(CATEGORY_MODES),
  phase: z.enum(CATEGORY_PHASES).default('voting'),
  optionKind: z.enum(OPTION_KINDS),
  membersCanNominate: z.boolean(),
  maxNominations: z.number().int().min(1).max(20),
  maxVotes: z.number().int().min(1).max(20),
  allowSelfVote: z.boolean(),
  allowComments: z.boolean(),
  sortOrder: z.number().int(),
  mediaKind: z.enum(MEDIA_KINDS).nullable().optional(),
});
// La fase ya no se edita a mano (cambia sola con la fiesta).
export const categoryPatchSchema = categoryInputSchema.omit({ phase: true }).partial();

export const optionInputSchema = z.union([
  z.object({ allMembers: z.literal(true) }),
  z.object({ memberId: id }),
  z.object({
    label: z.string().trim().min(1, 'Falta el texto').max(80),
    description: text(300).optional(),
    imageUrl: imageUrl.optional(),
  }),
]);

export const statePatchSchema = z.object({
  partyUnlocked: z.boolean().optional(),
  partyAt: z.string().nullable().optional(),
  closeVoting: z.boolean().optional(),
});

export const screenSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('welcome') }),
  z.object({ type: z.literal('category'), categoryId: id, step: z.enum(['intro', 'nominees', 'results']) }),
  z.object({ type: z.literal('round'), roundId: id }),
  z.object({ type: z.literal('music'), memberId: id }),
  z.object({ type: z.literal('family') }),
  z.object({ type: z.literal('leaderboard') }),
  z.object({ type: z.literal('lobby') }),
  z.object({ type: z.literal('final'), step: z.enum(['show', 'awards', 'table']).optional() }),
  z.object({ type: z.literal('preparing') }),
  z.object({ type: z.literal('question'), questionId: id, step: z.enum(['intro', 'results']) }),
  z.object({ type: z.literal('game'), gameId: id }),
  z.object({ type: z.literal('trophy'), keys: z.array(z.string().max(40)).max(20), then: z.enum(['next', 'leaderboard']) }),
  z.object({ type: z.literal('intro'), slide: z.number().int().min(0).max(20) }),
  z.object({ type: z.literal('timeline'), startedAt: z.string().max(40) }),
]);

export const roundCreateSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('music'), memberId: id.optional(), show: z.boolean().optional() }),
  z.object({ kind: z.literal('predict'), categoryId: id, show: z.boolean().optional() }),
  z.object({
    kind: z.literal('custom'),
    prompt: z.string().trim().min(1, 'Escribe la pregunta').max(200),
    correctMemberId: id.nullable().optional(),
    points: z.number().int().min(0).max(10).optional(),
    show: z.boolean().optional(),
  }),
]);

export const roundPatchSchema = z.object({ status: z.enum(ROUND_STATUSES) });

export const answerSchema = z.object({ roundId: id, choice: z.number().int().min(-1000000000).max(1000000000) });

export const categoryBulkSchema = z.object({
  section: z.enum(CATEGORY_SECTIONS),
  titles: z.array(z.string().trim().min(1).max(80)).min(1).max(100),
});

export const betSchema = z.object({
  targetKind: z.enum(['category', 'question']),
  targetId: id,
  choice: id,
});

export const betClearSchema = z.object({
  targetKind: z.enum(['category', 'question']),
  targetId: id,
});

export const profileAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: id,
        valueNum: z.number().min(0).max(100000000).nullable(),
        valueText: text(300),
        valueMedia: mediaItemSchema.nullable().optional(),
      }),
    )
    .max(100),
});

export const questionInputSchema = z.object({
  prompt: z.string().trim().min(1, 'Escribe la pregunta').max(200),
  kind: z.enum(QUESTION_KINDS),
  unit: text(30),
  choices: z.array(z.string().trim().min(1).max(60)).max(12),
  phase: z.enum(QUESTION_PHASES).default('open'),
  sortOrder: z.number().int(),
  section: z.enum(QUESTION_SECTIONS),
  clue: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === '' || v.includes('{}'), 'La pista debe tener {} donde va la respuesta'),
  inParty: z.boolean(),
});
export const questionPatchSchema = questionInputSchema.omit({ phase: true }).partial();

export const pickerSchema = z.object({
  style: z.enum(['wheel', 'slot']),
  include: z.enum(['all', 'categories', 'questions', 'demo']).optional(),
});

export const aiSettingsSchema = z.object({
  enabled: z.boolean(),
  aiName: z.string().trim().min(1).max(40),
  prompt: z.string().trim().min(20, 'El prompt es muy corto').max(20000),
  count: z.number().int().min(1).max(20),
  everyMin: z.number().int().min(1).max(10),
  everyMax: z.number().int().min(1).max(10),
  model: z.string().trim().min(1).max(80),
});

export const aiGenerateSchema = z.object({
  /** true = al liberar la fiesta (muestra "Preparando fiesta" en la tele) */
  party: z.boolean().optional(),
});

export const aiImportSchema = z.object({
  text: z.string().min(2, 'Pega la respuesta de Claude').max(200000),
});

// ── Juegos ──
export const gameStartSchema = z.object({ kind: z.enum(GAME_KINDS) });
export const gameActionSchema = z.object({ action: z.string().min(1).max(30) });
export const gameGuessSchema = z.object({ gameId: id, choice: id });

// ── Línea del año ──
export const timelineEventSchema = z.object({
  title: z.string().trim().min(1, 'Ponle un nombre al evento').max(80),
  date: z
    .string()
    .regex(/^2026-\d{2}-\d{2}$/, 'La fecha tiene que ser del 2026')
    .refine((v) => !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().startsWith(v), 'Fecha inválida'),
  photoUrl: imageUrl,
});
export const timelineCommentSchema = z.object({ text: z.string().trim().min(1, 'Escribe algo').max(280) });
