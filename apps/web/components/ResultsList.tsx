import type { ResultRow } from '@fw/shared';
import { medal } from '@/lib/format';
import { OptionVisual } from './Avatar';
import { cn } from './ui';

export function ResultsList({ results, voters }: { results: ResultRow[]; voters: number | null }) {
  if (results.length === 0) return <p className="text-white/50">No hubo opciones en esta categoría.</p>;
  return (
    <div className="space-y-2">
      {voters !== null && <p className="text-sm text-white/50">Votaron {voters} personas</p>}
      {results.map((r) => (
        <div
          key={r.option.id}
          className={cn(
            'flex items-center gap-3 rounded-2xl p-3',
            r.rank === 1 ? 'bg-gradient-to-r from-amber-400/30 to-[#1ED760]/20' : 'bg-white/[0.06]',
          )}
        >
          <span className="w-9 text-center text-2xl font-black">{medal(r.rank)}</span>
          <OptionVisual option={r.option} size={44} />
          <span className="min-w-0 flex-1 truncate font-bold">{r.option.label}</span>
          <span className="text-right text-xs text-white/70">{r.display}</span>
        </div>
      ))}
    </div>
  );
}
