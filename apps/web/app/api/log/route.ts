import { logs } from '@fw/db';
import { z } from 'zod';
import { peekMemberId } from '@/lib/auth';

const schema = z.object({
  level: z.enum(['error', 'slow']),
  method: z.string().max(10).default('GET'),
  path: z.string().max(300),
  status: z.number().int().nullable().optional(),
  ms: z.number().int().min(0).max(600_000).nullable().optional(),
  message: z.string().max(500).default(''),
  online: z.boolean().optional(),
});

// Freno simple por instancia, por si un celular entra en un bucle de errores.
const recent = new Map<string, number[]>();

/** Los celulares avisan aquí cuando una petición falla o tarda mucho (lo que el servidor no alcanza a ver). */
export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 204 });
  const memberId = await peekMemberId();
  const key = String(memberId ?? req.headers.get('x-forwarded-for') ?? 'anon');
  const now = Date.now();
  const hits = (recent.get(key) ?? []).filter((t) => now - t < 60_000);
  if (hits.length >= 20) return new Response(null, { status: 204 });
  recent.set(key, [...hits, now]);
  const e = parsed.data;
  await logs.record({
    source: 'client',
    level: e.level,
    method: e.method,
    path: e.path,
    status: e.status ?? null,
    ms: e.ms ?? null,
    memberId,
    message: e.online === false ? `${e.message} (el celular estaba sin internet)` : e.message,
    userAgent: req.headers.get('user-agent') ?? '',
  });
  return new Response(null, { status: 204 });
}
