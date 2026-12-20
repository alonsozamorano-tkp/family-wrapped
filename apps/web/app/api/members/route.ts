import { members } from '@fw/db';
import { handler } from '@/lib/api';

export const dynamic = 'force-dynamic';

/** Lista pública de integrantes (para la pantalla de "¿quién eres?"). */
export const GET = handler(async () => members.listPublic());
