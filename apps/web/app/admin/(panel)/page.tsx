'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MODE_INFO, PHASE_INFO, type AdminOverview } from '@fw/shared';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, SectionTitle, Toggle } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { formatDate, toLocalInput } from '@/lib/format';

export default function AdminHome() {
  const { data, error, reload } = useApi<AdminOverview>('/api/admin/overview', { refresh: 10000, loginPath: '/admin/login' });
  const [partyAt, setPartyAt] = useState('');
  const [closeVoting, setCloseVoting] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data) setPartyAt(toLocalInput(data.state.partyAt));
    // Solo al cargar por primera vez, para no pisar lo que estás escribiendo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!data]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  async function patchState(body: Record<string, unknown>, ok: string) {
    try {
      await api('/api/admin/state', { method: 'PATCH', body });
      setMsg(ok);
      await reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  const unlocked = data.state.partyUnlocked;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Resumen</h1>

      <Card className={unlocked ? 'bg-party text-black' : ''}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest opacity-70">Modo fiesta</p>
            <p className="text-2xl font-black">{unlocked ? '🎉 Liberado' : '🔒 Bloqueado'}</p>
            <p className="text-sm capitalize opacity-70">{formatDate(data.state.partyAt)}</p>
          </div>
          {unlocked ? (
            <Button variant="secondary" onClick={() => patchState({ partyUnlocked: false }, 'Fiesta bloqueada otra vez')}>
              Volver a bloquear
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={async () => {
                if (!confirm('¿Liberar el modo fiesta para todos?')) return;
                await patchState({ partyUnlocked: true, closeVoting }, '¡Fiesta liberada! 🎉');
                if (data.ai.enabled && data.ai.hasKey) {
                  setMsg('✨ Preparando la fiesta: Claude está generando las preguntas sorpresa (puede tardar hasta un minuto)…');
                  try {
                    const r = await api<{ count: number }>('/api/admin/ai/generate', { body: { party: true } });
                    setMsg(`¡Fiesta liberada! 🎉 ${r.count} sorpresas listas.`);
                  } catch (e) {
                    setMsg(`¡Fiesta liberada! 🎉 Pero no se pudieron generar las sorpresas: ${(e as Error).message}`);
                  }
                  await reload();
                }
              }}
            >
              🎉 Liberar fiesta
            </Button>
          )}
        </div>
        {!unlocked && (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <Toggle
              checked={closeVoting}
              onChange={setCloseVoting}
              label="Cerrar votaciones al liberar"
              hint="Pasa a 'Cerrada' todo lo que esté en nominación o votación"
            />
            <div className="flex items-end gap-2">
              <Field label="Fecha y hora de la fiesta">
                <Input type="datetime-local" value={partyAt} onChange={(e) => setPartyAt(e.target.value)} />
              </Field>
              <Button
                variant="secondary"
                onClick={() =>
                  patchState({ partyAt: partyAt ? new Date(partyAt).toISOString() : null }, 'Fecha guardada')
                }
              >
                Guardar
              </Button>
            </div>
          </div>
        )}
      </Card>
      {msg && <Notice>{msg}</Notice>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <p className="text-sm text-white/50">Integrantes</p>
          <p className="text-3xl font-black">{data.memberCount}</p>
          {data.noPin.length > 0 && (
            <p className="mt-1 text-xs text-amber-300">Sin entrar aún: {data.noPin.join(', ')}</p>
          )}
          <p className="mt-1 text-xs text-white/40">
            ✨ Sorpresas en cola: {data.ai.queued}
            {!data.ai.enabled ? ' (desactivadas)' : data.ai.hasKey ? ' · se generan al liberar' : data.ai.queued ? '' : ' · ¡impórtalas en Claude!'}
          </p>
          <p className="mt-1 text-xs text-white/40">
            📸 {data.images.count} imágenes · {data.images.megabytes} MB (gratis hasta 1 GB)
          </p>
        </Card>
        <Card>
          <p className="text-sm text-white/50">Música cargada</p>
          <p className="text-3xl font-black">
            {data.music.done}/{data.memberCount}
          </p>
          {data.music.missing.length > 0 && <p className="mt-1 text-xs text-amber-300">Faltan: {data.music.missing.join(', ')}</p>}
        </Card>
        <Card>
          <p className="text-sm text-white/50">Categorías activas</p>
          <p className="text-3xl font-black">
            {data.categories.filter((c) => c.phase === 'nominating' || c.phase === 'voting').length}
          </p>
          <Link href="/admin/categorias" className="text-xs text-[#1ed760]">
            Administrar →
          </Link>
        </Card>
      </div>

      <SectionTitle>Participación</SectionTitle>
      <div className="space-y-2">
        {data.categories.map((c) => {
          const count = c.phase === 'nominating' ? c.nominators : c.voters;
          const missing = c.phase === 'nominating' ? c.missingNominators : c.missingVoters;
          return (
            <Card key={c.id} className="flex flex-wrap items-center gap-3">
              <span className="text-2xl">{c.emoji}</span>
              <Link href={`/admin/categorias/${c.id}`} className="min-w-0 flex-1 font-bold hover:underline">
                {c.title}
              </Link>
              <Badge tone={c.phase === 'voting' ? 'green' : c.phase === 'nominating' ? 'blue' : 'default'}>
                {PHASE_INFO[c.phase].label}
              </Badge>
              <Badge>
                {MODE_INFO[c.mode].emoji} {MODE_INFO[c.mode].label}
              </Badge>
              <span className="text-sm text-white/60">{c.optionCount} opciones</span>
              {(c.phase === 'nominating' || c.phase === 'voting') && (
                <span className="text-sm font-bold">
                  {count}/{data.memberCount} {c.phase === 'nominating' ? 'nominaron' : 'votaron'}
                </span>
              )}
              {missing.length > 0 && <p className="w-full text-xs text-amber-300/80">Faltan: {missing.join(', ')}</p>}
            </Card>
          );
        })}
      </div>
    </main>
  );
}
