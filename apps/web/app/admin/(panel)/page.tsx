'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MODE_INFO, STAGE_INFO, stageOf, type AdminOverview } from '@fw/shared';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, SectionTitle } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { formatDate, toLocalInput } from '@/lib/format';

export default function AdminHome() {
  const { data, error, reload } = useApi<AdminOverview>('/api/admin/overview', { refresh: 10000, loginPath: '/admin/login' });
  const [partyAt, setPartyAt] = useState('');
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

      {/* Atajos, en el orden lógico de preparación */}
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ['/admin/categorias', '1. Preguntas', 'Premios, Yo, Mis números y música'],
          ['/admin/integrantes', '2. Integrantes', 'Fichas, fotos y sesiones'],
          ['/admin/juegos', '3. Juegos', 'Adivina quién es, trofeos y Claude'],
          ['/admin/fiesta', '4. Fiesta', 'Control de la noche y QR'],
          ['/admin/fotos', 'General', 'Fotos de la app y registro de errores'],
        ].map(([href, title, sub]) => (
          <Link key={href} href={href!} className="rounded-[14px] bg-[#121212] p-3 transition hover:bg-white/10">
            <span className="block font-black">{title}</span>
            <span className="block text-xs text-white/50">{sub}</span>
          </Link>
        ))}
      </div>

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
                await patchState({ partyUnlocked: true }, '¡Fiesta liberada! 🎉');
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
            <p className="text-sm text-white/60">
              Al liberar la fiesta todo pasa solo a <b>Post-fiesta</b>: se cierran nominaciones, votos, apuestas y respuestas.
            </p>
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
          <p className="text-sm text-white/50">Categorías · {STAGE_INFO[stageOf(unlocked)].label}</p>
          <p className="text-3xl font-black">
            {unlocked ? `${data.categories.filter((c) => c.phase === 'revealed').length}/${data.categories.length}` : data.categories.length}
          </p>
          {unlocked && <p className="text-xs text-white/40">reveladas en la fiesta</p>}
          <Link href="/admin/categorias" className="text-xs text-[#1ED760]">
            Administrar →
          </Link>
        </Card>
      </div>

      <SectionTitle>Participación</SectionTitle>
      <div className="space-y-2">
        {data.categories.map((c) => {
          return (
            <Card key={c.id} className="flex flex-wrap items-center gap-3">
              <span className="text-2xl">{c.emoji}</span>
              <Link href={`/admin/categorias/${c.id}`} className="min-w-0 flex-1 font-bold hover:underline">
                {c.title}
              </Link>
              <Badge tone={c.phase === 'revealed' ? 'blue' : unlocked ? 'default' : 'green'}>
                {c.phase === 'revealed' ? 'Revelada' : STAGE_INFO[stageOf(unlocked)].label}
              </Badge>
              <Badge>
                {MODE_INFO[c.mode].emoji} {MODE_INFO[c.mode].label}
              </Badge>
              <span className="text-sm text-white/60">{c.optionCount} opciones</span>
              {c.optionKind === 'text' && (
                <span className="text-sm font-bold">
                  {c.nominators}/{data.memberCount} nominaron
                </span>
              )}
              <span className="text-sm font-bold">
                {c.voters}/{data.memberCount} votaron
              </span>
              {c.missingNominators.length > 0 && <p className="w-full text-xs text-amber-300/80">Faltan por nominar: {c.missingNominators.join(', ')}</p>}
              {c.missingVoters.length > 0 && <p className="w-full text-xs text-amber-300/80">Faltan por votar: {c.missingVoters.join(', ')}</p>}
            </Card>
          );
        })}
      </div>
    </main>
  );
}
