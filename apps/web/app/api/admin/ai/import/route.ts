import { aiImportSchema } from '@fw/shared';
import { importSurprises } from '@/lib/ai';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

/** Importa las preguntas que devolvió Claude en un chat (opción sin API). Reemplaza la cola. */
export const POST = handler(async (req) => {
  await requireAdmin();
  const { text } = await readBody(req, aiImportSchema);
  return importSurprises(text);
});
