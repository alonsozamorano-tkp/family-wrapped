'use client';

import type { GameControl, GameInfo, GameSummary } from '@fw/shared';
import { api, useApi } from '@/lib/client';
import { Badge, Button, Card, cn, Notice } from '../ui';

/** Panel de juegos en Control fiesta: lanzar uno (si se cumplen sus condiciones) y manejarlo. */
export function GamesControl({ onChanged }: { onChanged: () => void }) {
  const { data, reload, error } = useApi<{ games: GameInfo[]; recent: GameSummary[]; current: GameControl | null }>('/api/admin/games', {
    loginPath: '/admin/login',
    refresh: 2500,
  });

  async function run(fn: () => Promise<unknown>) {
    try {
      await fn();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      await reload();
      onChanged();
    }
  }

  if (!data) return error ? <Notice tone="red">{error}</Notice> : null;
  const cur = data.current;

  return (
    <div className="space-y-3">
      {cur && (
        <Card className="space-y-3 ring-2 ring-[#1ED760]">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={cur.status === 'playing' ? 'green' : 'blue'}>{cur.status === 'playing' ? 'En juego' : 'Terminado'}</Badge>
            <span className="font-black">{data.games.find((g) => g.kind === cur.kind)?.name}</span>
            <span className="text-sm text-white/60">{cur.info}</span>
          </div>
          {cur.answer && (
            <p className="text-sm text-white/50">
              Respuesta (solo tú la ves): <b className="text-white">{cur.answer}</b>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {cur.actions.map((a) => (
              <Button
                key={a.key}
                variant={a.primary ? 'primary' : 'secondary'}
                onClick={() => run(() => api(`/api/admin/games/${cur.id}`, { body: { action: a.key } }))}
              >
                {a.label}
              </Button>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {data.games.map((g) => (
          <Card key={g.kind} className={cn('space-y-2', !g.available && 'opacity-70')}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-black">{g.name}</span>
              <Badge tone={g.available ? 'green' : 'amber'}>{g.available ? 'Disponible' : 'Aún no'}</Badge>
            </div>
            <p className="text-sm text-white/60">{g.description}</p>
            <p className="text-xs text-white/45">{g.reason}</p>
            <Button
              disabled={!g.available}
              onClick={() => {
                if (cur?.status === 'playing' && !confirm('Hay un juego en curso. ¿Empezar otro?')) return;
                void run(() => api('/api/admin/games', { body: { kind: g.kind } }));
              }}
            >
              Jugar ahora
            </Button>
          </Card>
        ))}
      </div>

      {data.recent.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-widest text-white/40">Partidas</p>
          {data.recent.map((g) => (
            <div key={g.id} className="flex items-center gap-2 text-sm">
              <span className="text-white/70">
                #{g.id} {g.title}
              </span>
              <span className="text-white/45">
                {g.status === 'playing' ? '· en juego' : g.winner ? `· ganó ${g.winner.name}` : '· nadie adivinó'}
              </span>
              <button
                className="text-xs font-bold text-[#1ED760]"
                onClick={() => run(() => api('/api/admin/screen', { method: 'PUT', body: { type: 'game', gameId: g.id } }))}
              >
                Mostrar
              </button>
              <button
                className="text-xs text-white/40 underline"
                onClick={() => {
                  if (confirm('¿Borrar esta partida? (si tenía ganador, se le quita el punto)')) void run(() => api(`/api/admin/games/${g.id}`, { method: 'DELETE' }));
                }}
              >
                Borrar
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
