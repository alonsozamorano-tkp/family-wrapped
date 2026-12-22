'use client';

import type { Member } from '@fw/shared';
import { Avatar } from './Avatar';
import { TicketIcon } from './BetStrip';
import { cn } from './ui';

/**
 * Grilla para APOSTAR por un integrante (rosada, con ticket), para que nunca se confunda
 * con votar o responder. La persona elegida queda marcada con "Tu apuesta".
 */
export function MemberBetGrid({
  members,
  bet,
  busy,
  onBet,
  canPick = () => true,
}: {
  members: Member[];
  bet: number | null;
  busy: boolean;
  onBet: (memberId: number) => void;
  canPick?: (memberId: number) => boolean;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {members.map((m) => {
        const active = bet === m.id;
        return (
          <button
            key={m.id}
            type="button"
            disabled={busy || !canPick(m.id)}
            onClick={() => onBet(m.id)}
            className={cn(
              'relative flex flex-col items-center gap-1 rounded-[14px] border-2 p-2 text-[11px] font-bold transition active:scale-95 disabled:opacity-40',
              active ? 'border-[#F037A5] bg-[#F037A5] text-black' : 'border-[#F037A5]/30 bg-black text-white/85',
            )}
          >
            {active && (
              <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black text-[#F037A5] ring-2 ring-[#F037A5]">
                <TicketIcon className="h-3.5 w-3.5" />
              </span>
            )}
            <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={40} />
            <span className="line-clamp-1">{m.name.split(' ')[0]}</span>
          </button>
        );
      })}
    </div>
  );
}
