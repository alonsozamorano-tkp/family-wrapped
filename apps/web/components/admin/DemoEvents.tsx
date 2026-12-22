'use client';

import { useState } from 'react';
import type { PartyScreen } from '@fw/shared';
import { api, useApi } from '@/lib/client';
import { Badge, Button, Card, Notice } from '../ui';

interface Created {
  kind: 'category' | 'question';
  id: number;
  title: string;
  animation: string;
  trigger: string;
}

/** Eventos de PRUEBA: uno por cada animación de resultados, para ensayar. Se borran con un botón. */
export function DemoEvents({ onShow }: { onShow: (s: PartyScreen) => void }) {
  const { data, reload } = useApi<{ items: { kind: 'category' | 'question'; id: number; title: string; phase: string }[] }>('/api/admin/demo', {
    loginPath: '/admin/login',
    refresh: 5000,
  });
  const [created, setCreated] = useState<Created[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function create() {
    setBusy(true);
    setMsg(null);
    try {
      const r = await api<{ created: Created[] }>('/api/admin/demo', { method: 'POST' });
      setCreated(r.created);
      setMsg({ text: `Se crearon ${r.created.length} eventos de prueba.`, ok: true });
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
      await reload();
    }
  }

  async function remove() {
    if (!confirm('¿Borrar TODOS los eventos de prueba (con sus votos, apuestas y respuestas)?')) return;
    setBusy(true);
    try {
      const r = await api<{ categories: number; questions: number }>('/api/admin/demo', { method: 'DELETE' });
      setCreated(null);
      setMsg({ text: `Borrados: ${r.categories} categorías y ${r.questions} preguntas de prueba.`, ok: true });
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
      await reload();
    }
  }

  const items = data?.items ?? [];
  const info = (kind: string, id: number) => created?.find((c) => c.kind === kind && c.id === id);

  return (
    <Card className="space-y-3 border-2 border-dashed border-[#CDF564]/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-black text-[#CDF564]">🧪 Eventos de PRUEBA</p>
          <p className="text-sm text-white/60">
            Uno por cada animación de resultados, con votos y apuestas inventados. Los integrantes no los ven y no cuentan en su avance.
            En Modo automático → Ajustes → “Solo eventos de PRUEBA” para pasar solo por ellos.
          </p>
        </div>
        {items.length ? (
          <Button variant="danger" disabled={busy} onClick={remove}>
            Borrar eventos de prueba
          </Button>
        ) : (
          <Button disabled={busy} onClick={create}>
            Crear eventos de prueba
          </Button>
        )}
      </div>
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((i) => {
            const x = info(i.kind, i.id);
            return (
              <li key={`${i.kind}-${i.id}`} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-black/40 p-2.5 text-sm">
                <Badge tone="amber">PRUEBA</Badge>
                <span className="min-w-0 flex-1">
                  <b>{i.title}</b>
                  {x && <span className="block text-xs text-white/55">{x.animation}</span>}
                </span>
                {i.phase === 'revealed' && <Badge tone="blue">Revelada</Badge>}
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onShow(i.kind === 'category' ? { type: 'category', categoryId: i.id, step: 'intro' } : { type: 'question', questionId: i.id, step: 'intro' })
                  }
                >
                  Presentar
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
