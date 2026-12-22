import { buildChatText } from '@/lib/ai';
import { handler } from '@/lib/api';
import { requireAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** Texto para pegar en un chat de claude.ai: prompt + datos de la familia + formato de respuesta. */
export const GET = handler(async () => {
  await requireAdmin();
  return { text: await buildChatText() };
});
