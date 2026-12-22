import { categories, game, images, members, music, state, stats } from '@fw/db';
import { getAiSettings, hasApiKey } from '@/lib/ai';
import type { AdminOverview } from '@fw/shared';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Resumen de participación: quién falta por votar, nominar o cargar su música. */
export const GET = handler(async (): Promise<AdminOverview> => {
  await requireAdmin();
  const [s, people, cats, part, entries, imageUsage, ai, queue] = await Promise.all([
    state.get(),
    members.listPublic(),
    categories.listAll(),
    stats.participation(),
    music.listAll(),
    images.usage(),
    getAiSettings(),
    game.queued(),
  ]);

  const missing = (done: Set<number>) => people.filter((p) => !done.has(p.id)).map((p) => p.name);

  return {
    state: s,
    memberCount: people.length,
    categories: cats.map((c) => {
      const voters = new Set(part.voters.filter((v) => v.categoryId === c.id).map((v) => v.memberId));
      const nominators = new Set(part.nominators.filter((v) => v.categoryId === c.id).map((v) => v.memberId));
      return {
        id: c.id,
        title: c.title,
        emoji: c.emoji,
        mode: c.mode,
        phase: c.phase,
        optionCount: part.optionCounts.find((o) => o.categoryId === c.id)?.n ?? 0,
        voters: voters.size,
        nominators: nominators.size,
        optionKind: c.optionKind,
        missingVoters: !s.partyUnlocked && c.phase !== 'revealed' ? missing(voters) : [],
        missingNominators: !s.partyUnlocked && c.phase !== 'revealed' && c.optionKind === 'text' ? missing(nominators) : [],
      };
    }),
    music: {
      done: entries.length,
      missing: missing(new Set(entries.map((e) => e.memberId))),
    },
    noPin: people.filter((p) => !p.hasPin).map((p) => p.name),
    images: imageUsage,
    ai: { enabled: ai.enabled, hasKey: hasApiKey(), queued: queue.length },
  };
});
