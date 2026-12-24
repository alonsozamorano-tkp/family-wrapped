'use client';

import { useEffect, useState } from 'react';
import type { AiAdminData, AiSettings, GameRound, SurpriseDetail } from '@fw/shared';

type GuessWhoItem = AiAdminData['guessWho'][number];
import { Avatar } from '@/components/Avatar';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, SectionTitle, Textarea, Toggle } from '@/components/ui';
import { api, useApi } from '@/lib/client';

function GuessWhoItemCard({ p, onDelete }: { p: GuessWhoItem; onDelete: () => void }) {
  return (
    <Card className="space-y-2">
      <div className="flex items-start gap-2">
        <span className="w-6 shrink-0 text-sm font-black text-white/40">{p.order}.</span>
        <span className="flex min-w-0 flex-1 items-center gap-2 font-bold">
          {p.target && <Avatar emoji={p.target.emoji} color={p.target.color} photo={p.target.photoUrl} size={22} />}
          Adivina quién es: {p.target?.name ?? '¿?'}
        </span>
        <Badge tone="amber">🕵️ Adivina quién</Badge>
        <Button size="sm" variant="danger" onClick={onDelete}>
          ✕
        </Button>
      </div>
      <ol className="list-decimal space-y-0.5 pl-10 text-xs text-white/70">
        {p.clues.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ol>
    </Card>
  );
}

function QueuedItem({ r, onDelete }: { r: GameRound; onDelete: () => void }) {
  const d = r.detail as unknown as SurpriseDetail;
  const correct = r.choices.find((c) => c.id === r.correctChoice);
  return (
    <Card className="space-y-2">
      <div className="flex items-start gap-2">
        {r.sortOrder != null && <span className="w-6 shrink-0 text-sm font-black text-white/40">{r.sortOrder}.</span>}
        <span className="min-w-0 flex-1 font-bold">{r.prompt}</span>
        <Badge tone={d.style === 'who_said' ? 'amber' : d.answerType === 'number' ? 'blue' : 'green'}>
          {d.style === 'who_said' ? '🗣️ ¿Quién dijo esto?' : d.style === 'most_likely' ? '🤔 Más probable que…' : d.answerType === 'number' ? '🧠 Conclusión · número' : '🧠 Conclusión'}
        </Badge>
        <Button size="sm" variant="danger" onClick={onDelete}>
          ✕
        </Button>
      </div>
      {d.answerType === 'number' ? (
        <p className="text-sm">
          Respuesta: <b className="text-[#1ED760]">{r.correctChoice}</b> {d.unit}
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {r.choices.map((c) => (
            <span key={c.id} className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs ${c.id === correct?.id ? 'fw-b-selected' : 'fw-b-secondary'}`}>
              <Avatar emoji={c.emoji} color={c.color} photo={c.imageUrl} size={18} /> {c.label}
            </span>
          ))}
        </div>
      )}
      {d.context && <p className="text-xs text-white/50">A la pregunta: “{d.context}”</p>}
      {d.explanation && <p className="text-xs italic text-white/50">💡 {d.explanation}</p>}
    </Card>
  );
}

export default function AdminAi() {
  const { data, error, reload } = useApi<AiAdminData>('/api/admin/ai', { loginPath: '/admin/login' });
  const [v, setV] = useState<AiSettings | null>(null);
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (data && !v) setV(data.settings);
  }, [data, v]);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data || !v) return <Loading />;

  const dirty = JSON.stringify(v) !== JSON.stringify(data.settings);
  const set = <K extends keyof AiSettings>(k: K, value: AiSettings[K]) => setV({ ...v, [k]: value });

  async function act(label: string, fn: () => Promise<string>) {
    setBusy(label);
    setMsg(null);
    try {
      setMsg({ text: await fn(), ok: true });
      await reload();
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(null);
    }
  }

  const save = () =>
    act('save', async () => {
      const s = await api<AiSettings>('/api/admin/ai', { method: 'PUT', body: v });
      setV(s);
      return 'Ajustes guardados';
    });

  const copy = () =>
    act('copy', async () => {
      if (dirty) await api('/api/admin/ai', { method: 'PUT', body: v });
      const { text } = await api<{ text: string }>('/api/admin/ai/copy');
      await navigator.clipboard.writeText(text);
      return `Copiado (${Math.round(text.length / 1000)} mil caracteres). Pégalo en un chat nuevo de claude.ai y luego pega su respuesta abajo.`;
    });

  const importIt = () =>
    act('import', async () => {
      const r = await api<{ count: number; discarded: number; guessWho: number }>('/api/admin/ai/import', { body: { text: paste } });
      setPaste('');
      return `✨ ${r.count} juegos importados (${r.guessWho} de Adivina quién es)${r.discarded ? ` · ${r.discarded} descartados por no cuadrar con los datos` : ''}.`;
    });

  const generate = () =>
    act('generate', async () => {
      if (dirty) await api('/api/admin/ai', { method: 'PUT', body: v });
      const r = await api<{ count: number; discarded: number; model: string }>('/api/admin/ai/generate', { body: {} });
      return `✨ ${r.count} juegos generados con ${r.model}${r.discarded ? ` (${r.discarded} descartados)` : ''}.`;
    });

  const remove = (id: number) =>
    act('del', async () => {
      await api(`/api/admin/rounds/${id}`, { method: 'DELETE' });
      return 'Juego eliminado';
    });

  const removePlan = (order: number) =>
    act('remove', async () => {
      await api(`/api/admin/ai/guess-who/${order}`, { method: 'DELETE' });
      return 'Juego eliminado';
    });

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">✨ Juegos de Claude</h1>
      <p className="text-sm text-white/60">
        Claude lee todo lo que respondió la familia (solo texto, sin fotos) y arma los juegos de la fiesta y su orden: <b>Adivina quién es</b> (él elige a
        quién y qué pistas dar, de la más difícil a la más fácil), <b>Claude concluye</b> (una pregunta nueva que saca cruzando los datos) y{' '}
        <b>¿Quién dijo esto?</b> (una respuesta real y hay que adivinar de quién es) y <b>¿Quién es más probable que…?</b> (Claude decide quién según los
        datos). Conviene pedir harto (18 o más): sobran para tener variedad. En la fiesta salen solos cada 2–3 premios (se ajusta en Fiesta →
        Modo automático).
      </p>
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}

      {/* ── Paso a paso sin API ── */}
      <Card className="space-y-4">
        <h2 className="text-lg font-extrabold">Preparar los juegos {data.hasKey ? '' : '(copiar y pegar en claude.ai)'}</h2>
        {data.hasKey ? (
          <>
            <p className="text-sm text-white/60">
              Hay una clave de API configurada: las preguntas se generan solas al liberar la fiesta (&quot;Preparando fiesta…&quot;). Puedes probar antes con este botón.
            </p>
            <Button onClick={generate} disabled={!!busy}>
              {busy === 'generate' ? 'Generando… (hasta 1 minuto)' : '✨ Generar ahora (prueba)'}
            </Button>
          </>
        ) : (
          <ol className="list-decimal space-y-3 pl-5 text-sm">
            <li>
              <Button size="sm" onClick={copy} disabled={!!busy}>
                {busy === 'copy' ? 'Copiando…' : '📋 Copiar para Claude'}
              </Button>{' '}
              <span className="text-white/50">(copia el prompt de abajo + todos los datos de la familia)</span>
            </li>
            <li>
              Abre un chat nuevo en <b>claude.ai</b>, pega y envía.
            </li>
            <li className="space-y-2">
              <span>Copia la respuesta completa de Claude y pégala aquí:</span>
              <Textarea value={paste} onChange={(e) => setPaste(e.target.value)} placeholder='{"games": [ … ]}' className="min-h-32 font-mono text-xs" />
              <Button size="sm" onClick={importIt} disabled={!!busy || !paste.trim()}>
                {busy === 'import' ? 'Importando…' : '⬆️ Importar juegos'}
              </Button>
            </li>
          </ol>
        )}
        <p className="text-xs text-white/40">
          Hazlo justo antes de la fiesta (con las votaciones cerradas) para que use los datos más recientes. Importar o generar reemplaza los juegos en cola que no se han usado.{' '}
          <a href="/api/admin/export" target="_blank" className="underline">
            Ver los datos que recibe Claude ↗
          </a>
        </p>
      </Card>

      <SectionTitle extra={<span className="text-sm text-white/50">{data.queued.length + data.guessWho.length} en cola</span>}>Juegos listos (en orden)</SectionTitle>
      <div className="space-y-2">
        {[
          ...data.guessWho.map((p) => ({ order: p.order, node: <GuessWhoItemCard key={`g${p.order}`} p={p} onDelete={() => confirm('¿Eliminar este juego?') && removePlan(p.order)} /> })),
          ...data.queued.map((r) => ({ order: r.sortOrder ?? 999, node: <QueuedItem key={r.id} r={r} onDelete={() => confirm('¿Eliminar este juego?') && remove(r.id)} /> })),
        ]
          .sort((a, b) => a.order - b.order)
          .map((x) => x.node)}
        {data.queued.length + data.guessWho.length === 0 && <p className="text-sm text-white/40">Todavía no hay juegos preparados.</p>}
      </div>

      {/* ── Ajustes ── */}
      <SectionTitle>Ajustes</SectionTitle>
      <Card className="space-y-4">
        <Toggle checked={v.enabled} onChange={(x) => set('enabled', x)} label="Juegos de Claude activados" hint="Si los apagas, solo sale el Adivina quién es automático" />
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Nombre en pantalla">
            <Input value={v.aiName} onChange={(e) => set('aiName', e.target.value)} maxLength={40} />
          </Field>
          <Field label="Cuántos juegos">
            <Input type="number" min={1} max={30} value={v.count} onChange={(e) => set('count', Number(e.target.value) || 1)} />
          </Field>
        </div>
        {data.hasKey && (
          <Field label="Modelo (solo con API)">
            <Input value={v.model} onChange={(e) => set('model', e.target.value)} />
          </Field>
        )}
        <Field label="Prompt (instrucciones para Claude)" hint="Si algo sale raro, ajusta aquí las reglas. Los datos y el formato de respuesta se agregan solos al final.">
          <Textarea value={v.prompt} onChange={(e) => set('prompt', e.target.value)} className="min-h-96 font-mono text-xs leading-relaxed" />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!dirty || !!busy}>
            {busy === 'save' ? 'Guardando…' : 'Guardar ajustes'}
          </Button>
          <Button variant="ghost" onClick={() => confirm('¿Volver al prompt original?') && set('prompt', data.defaultPrompt)}>
            Restaurar prompt original
          </Button>
        </div>
      </Card>
    </main>
  );
}
