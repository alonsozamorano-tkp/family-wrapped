// Carga apps/web/.env.local para que los scripts usen la misma DATABASE_URL que la web.
// Las variables que ya existan en el entorno tienen prioridad, así puedes hacer:
//   DATABASE_URL="postgres://...produccion..." pnpm db:migrate
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const file = resolve(here, '../../../apps/web/.env.local');

if (existsSync(file)) {
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const key = m[1]!;
    let value = m[2]!;
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

if (!process.env.DATABASE_URL) {
  console.error('✖ Falta DATABASE_URL. Crea apps/web/.env.local (copia .env.example).');
  process.exit(1);
}
