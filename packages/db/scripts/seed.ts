import './env';
import { closeDb, db } from '../src/client';
import { EXAMPLE_CATEGORIES, FAMILY, PARTY_AT } from './seed-data';

const sql = db();

for (const [i, m] of FAMILY.entries()) {
  await sql`
    insert into members (name, emoji, color, sort_order)
    values (${m.name}, ${m.emoji}, ${m.color}, ${i + 1})
    on conflict (name) do update set emoji = excluded.emoji, color = excluded.color, sort_order = excluded.sort_order`;
}
console.log(`✔ ${FAMILY.length} integrantes`);

const [row] = await sql<{ n: number }[]>`select count(*)::int as n from categories`;
if ((row?.n ?? 0) === 0) {
  for (const c of EXAMPLE_CATEGORIES) {
    await sql`
      insert into categories (title, description, emoji, mode, phase, option_kind, members_can_nominate,
        max_nominations, max_votes, allow_self_vote, allow_comments, sort_order)
      values (${c.title}, ${c.description}, ${c.emoji}, ${c.mode}, ${c.phase}, ${c.optionKind}, ${c.membersCanNominate},
        ${c.maxNominations}, ${c.maxVotes}, ${c.allowSelfVote}, ${c.allowComments}, ${c.sortOrder})`;
  }
  console.log(`✔ ${EXAMPLE_CATEGORIES.length} categorías de ejemplo (en borrador)`);
} else {
  console.log('• Ya había categorías; no se agregaron ejemplos');
}

await sql`update app_state set party_at = ${PARTY_AT} where id = 1 and party_at is null`;
console.log('✔ Fecha de la fiesta');

await closeDb();
