import { handler } from '@/lib/api';
import { requireMember } from '@/lib/auth';
import { phoneParty } from '@/lib/server';

/** Lo que ve el celular durante la fiesta. Se consulta cada 2 segundos. */
export const GET = handler(async () => phoneParty(await requireMember()));
