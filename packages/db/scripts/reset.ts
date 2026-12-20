import './env';
import { closeDb, db } from '../src/client';

// Borra TODAS las tablas de la app. Solo para desarrollo.
if (!process.argv.includes('--yes')) {
  console.error('Esto borra todos los datos. Si estás seguro: pnpm db:reset -- --yes');
  process.exit(1);
}

await db().unsafe(`
  drop table if exists game_answers, game_rounds, app_state, music_entries, comments, votes,
    nominations, options, categories, members, _migrations cascade;
`);
console.log('✔ Base vaciada. Ahora corre: pnpm db:migrate && pnpm db:seed');
await closeDb();
