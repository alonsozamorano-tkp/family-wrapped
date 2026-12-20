import { handler } from '@/lib/api';
import { endMemberSession } from '@/lib/auth';

export const POST = handler(async () => {
  await endMemberSession();
  return { ok: true };
});
