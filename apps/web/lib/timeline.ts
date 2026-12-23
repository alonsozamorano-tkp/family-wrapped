import { timeline, type TimelineComment, type TimelineRow } from '@fw/db';
import type { Member, TimelineCommentItem, TimelineEvent, TimelineIdea } from '@fw/shared';

const author = (r: { name: string | null; emoji: string | null; color: string | null; photoUrl: string | null }, id: number | null): Member | null =>
  id && r.name ? { id, name: r.name, emoji: r.emoji ?? '🙂', color: r.color ?? '#1ED760', photoUrl: r.photoUrl } : null;

export function toEvent(r: TimelineRow, meId: number | null): TimelineEvent {
  return {
    id: r.id,
    title: r.title,
    date: r.eventDate,
    photoUrl: r.photoUrl,
    likes: r.likes,
    likedByMe: r.likedByMe,
    comments: r.comments,
    author: author({ name: r.authorName, emoji: r.authorEmoji, color: r.authorColor, photoUrl: r.authorPhoto }, r.memberId),
    mine: meId !== null && r.memberId === meId,
  };
}

export function toComment(c: TimelineComment, meId: number | null): TimelineCommentItem {
  return { id: c.id, text: c.text, createdAt: c.createdAt, author: author(c, c.memberId), mine: meId !== null && c.memberId === meId };
}

export async function eventsFor(meId: number | null) {
  return (await timeline.list(meId)).map((r) => toEvent(r, meId));
}

// ───────────── Ideas: fechas típicas de Chile en 2026 + el cumpleaños ─────────────

type IdeaDef = { key: string; emoji: string; prompt: string; date: string; from: string; to: string; example: string };

/** Ventana [from, to]: si ya subiste un momento en esas fechas, la idea no aparece. */
const CHILE_2026: IdeaDef[] = [
  { key: 'ano-nuevo', emoji: '🎆', prompt: '¿Cómo recibiste el Año Nuevo?', date: '2026-01-01', from: '2026-01-01', to: '2026-01-02', example: 'Año Nuevo' },
  { key: 'verano', emoji: '🏖️', prompt: '¿Dónde fueron las vacaciones de verano?', date: '2026-02-10', from: '2026-01-05', to: '2026-02-28', example: 'Vacaciones de verano' },
  { key: 'san-valentin', emoji: '💘', prompt: '¿Qué hiciste para San Valentín?', date: '2026-02-14', from: '2026-02-13', to: '2026-02-15', example: 'San Valentín' },
  { key: 'pascua', emoji: '🐣', prompt: '¿Hubo búsqueda de huevitos en Semana Santa?', date: '2026-04-05', from: '2026-04-02', to: '2026-04-06', example: 'Semana Santa' },
  { key: 'dia-madre', emoji: '💐', prompt: '¿Cómo celebraron el Día de la Madre?', date: '2026-05-10', from: '2026-05-09', to: '2026-05-11', example: 'Día de la Madre' },
  { key: 'dia-padre', emoji: '👔', prompt: '¿Qué hicieron para el Día del Padre?', date: '2026-06-21', from: '2026-06-20', to: '2026-06-22', example: 'Día del Padre' },
  { key: 'invierno', emoji: '⛄', prompt: '¿Qué hiciste en las vacaciones de invierno?', date: '2026-07-10', from: '2026-06-22', to: '2026-07-31', example: 'Vacaciones de invierno' },
  { key: 'dia-nino', emoji: '🧸', prompt: '¿Qué pasó el Día del Niño?', date: '2026-08-09', from: '2026-08-08', to: '2026-08-10', example: 'Día del Niño' },
  { key: 'dieciocho', emoji: '🇨🇱', prompt: '¿Qué hiciste este 18?', date: '2026-09-18', from: '2026-09-16', to: '2026-09-21', example: 'Fiestas Patrias' },
  { key: 'halloween', emoji: '🎃', prompt: '¿De qué te disfrazaste en Halloween?', date: '2026-10-31', from: '2026-10-30', to: '2026-11-01', example: 'Halloween' },
];

const shift = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

/** Hoy en Chile (YYYY-MM-DD). */
const todayChile = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());

/**
 * Ideas que le faltan a este integrante: fechas que ya pasaron y en las que todavía no subió
 * ningún momento. Su cumpleaños va primero.
 */
export async function ideasFor(meId: number, meName: string, events: TimelineEvent[]): Promise<TimelineIdea[]> {
  const mine = events.filter((e) => e.mine).map((e) => e.date);
  const has = (from: string, to: string) => mine.some((d) => d >= from && d <= to);
  const today = todayChile();
  const defs: IdeaDef[] = [];
  const bday = await timeline.birthdayOf(meId).catch(() => null);
  const md = bday?.match(/(\d{2})-(\d{2})$/);
  if (md && !(md[1] === '02' && md[2] === '29')) {
    const date = `2026-${md[1]}-${md[2]}`;
    defs.push({ key: 'cumple', emoji: '🎂', prompt: '¿Cómo celebraste tu cumpleaños?', date, from: shift(date, -3), to: shift(date, 3), example: 'Cumpleaños' });
  }
  defs.push(...[...CHILE_2026].reverse());
  return defs
    .filter((d) => d.date <= today && !has(d.from, d.to))
    // Título preliminar: "Halloween de Alonso" (se puede cambiar).
    .map(({ key, emoji, prompt, date, example }) => ({ key, emoji, prompt, date, example: `${example} de ${meName}`.slice(0, 80) }));
}
