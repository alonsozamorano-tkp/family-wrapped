import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { phoneParty } from '@/lib/server';

/** Lo que ve el celular durante la fiesta. Se consulta cada 2 segundos. */
// Corte corto: si una conexión muerta la cuelga, se descarta y se reintenta con una nueva
export const GET = handler(async () => phoneParty(await requireMember()), { timeoutMs: 5000 });
