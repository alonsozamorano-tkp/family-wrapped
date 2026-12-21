import { categories } from '@fw/db';
import { categoryBulkSchema, type CategoryInput } from '@fw/shared';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { ensureFamilyOptions, normalizeCategory } from '@/lib/server';

/** Crea varias categorías de una vez (una por línea). Pensado para "¿Quién es más probable que…?". */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { section, titles, phase } = await readBody(req, categoryBulkSchema);
  let order = await categories.nextSortOrder();
  const created = [];
  for (const raw of titles) {
    const title = raw.replace(/^[-•*\d.)\s]+/, '').trim();
    if (!title) continue;
    const input: CategoryInput = normalizeCategory({
      title,
      description: '',
      emoji: section === 'family' ? '🤔' : '🏆',
      section,
      mode: 'vote',
      phase,
      optionKind: 'member',
      membersCanNominate: section !== 'family',
      maxNominations: 3,
      maxVotes: 1,
      allowSelfVote: section === 'family',
      allowComments: true,
      sortOrder: order++,
    });
    const c = await categories.create(input);
    await ensureFamilyOptions(c);
    created.push(c);
  }
  return { created: created.length };
});
