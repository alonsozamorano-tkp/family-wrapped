import Link from 'next/link';
import type { Member } from '@fw/shared';
import { APP_NAME } from '@/lib/config';
import { Avatar } from './Avatar';

export function TopBar({ me }: { me: Member }) {
  return (
    <header className="mb-4 flex items-center justify-between">
      <Link href="/inicio" className="min-w-0 truncate pr-3 text-sm font-black tracking-tight text-[#1ED760]">
        {APP_NAME}
      </Link>
      <Link href="/yo" className="flex items-center gap-2 rounded-[14px] bg-white/5 py-1 pl-1 pr-3 text-sm">
        <Avatar emoji={me.emoji} color={me.color} photo={me.photoUrl} size={28} />
        <span className="font-semibold">{me.name.split(' ')[0]}</span>
      </Link>
    </header>
  );
}
