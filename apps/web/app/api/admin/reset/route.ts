import { reset, state } from '@fw/db';
import { z } from 'zod';
import { handler, readBody } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';
import { removeImages } from '@/lib/storage';
import { endTest } from '@/lib/testMode';

/** Admin → Reiniciar datos. Solo con la palabra de confirmación; nunca corre en un despliegue. */
export const POST = handler(
  async (req) => {
    await requireAdmin();
    await readBody(req, z.object({ confirm: z.literal('BORRAR', { message: 'Escribe BORRAR para confirmar' }) }));
    await endTest().catch(() => {});
    const r = await reset.resetData();
    await state.setScreen({ type: 'welcome' }).catch(() => {});
    // Los archivos de las fotos se borran después: si falla, los datos ya quedaron limpios.
    const filesRemoved = await removeImages(r.paths).catch(() => 0);
    const { paths, ...counts } = r;
    return { ok: true, ...counts, files: paths.length, filesRemoved };
  },
  { timeoutMs: 25000 },
);
