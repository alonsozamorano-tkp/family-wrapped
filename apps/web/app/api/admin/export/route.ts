import { isAdmin } from '@/lib/auth';
import { buildExport } from '@/lib/export';

export const dynamic = 'force-dynamic';

/**
 * Todo lo que respondió la familia en un JSON (solo admin): categorías con nominados, motivos, resultados
 * y comentarios; respuestas de "Mi año en datos" (sin fotos) y música. Es lo mismo que recibe Claude.
 * Con ?download=1 se descarga como archivo.
 */
export async function GET(req: Request) {
  if (!(await isAdmin())) return Response.json({ error: 'Solo el admin puede hacer esto' }, { status: 401 });
  try {
    const body = await buildExport();
    const download = new URL(req.url).searchParams.has('download');
    return new Response(JSON.stringify(body, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        ...(download ? { 'content-disposition': 'attachment; filename="familia-wrapped-datos.json"' } : {}),
      },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
