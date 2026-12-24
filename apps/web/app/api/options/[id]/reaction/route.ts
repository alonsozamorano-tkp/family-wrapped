import { z } from 'zod';
import { optionReactions } from '@fw/db';
import { ApiError, handler, idParam, readBody, type IdCtx } from '@/lib/api';
import { requireMember } from '@/lib/auth';

const Body = z.object({ kind: z.enum(['super', 'poop']).nullable() });

/** Super like / caca a una nominación. { kind: 'super' | 'poop' | null } (null = quitar). */
export const POST = handler(async (req, ctx: IdCtx) => {
  const me = await requireMember();
  const id = await idParam(ctx);
  const { kind } = await readBody(req, Body);
  try {
    return await optionReactions.set(me.id, id, kind);
  } catch (e) {
    if (e instanceof optionReactions.ReactionError) throw new ApiError(400, e.message);
    throw e;
  }
});
