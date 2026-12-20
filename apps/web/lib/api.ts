import { isUserError } from '@fw/shared';
import type { ZodType } from 'zod';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type IdCtx = { params: Promise<{ id: string }> };

/** Envuelve un route handler: devuelve JSON y convierte errores en respuestas con su código. */
export function handler<C = unknown>(fn: (req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      const data = await fn(req, ctx);
      return Response.json(data ?? { ok: true }, { headers: { 'cache-control': 'no-store' } });
    } catch (e) {
      if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
      if (isUserError(e)) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: 'Error interno del servidor' }, { status: 500 });
    }
  };
}

export async function readBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? 'Datos inválidos');
  return parsed.data;
}

export async function idParam(ctx: IdCtx): Promise<number> {
  const { id } = await ctx.params;
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, 'Id inválido');
  return n;
}

export function notFound(what = 'No encontrado'): never {
  throw new ApiError(404, what);
}
