import { timeline, type TimelineComment, type TimelineRow } from '@fw/db';
import type { Member, TimelineCommentItem, TimelineEvent } from '@fw/shared';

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
