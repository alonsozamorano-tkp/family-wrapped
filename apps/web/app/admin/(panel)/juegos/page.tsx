'use client';

import { useState } from 'react';
import type { GameInfo } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { Badge, Button, Card, ErrorBox, Field, Input, Loading, Notice, SectionTitle } from '@/components/ui';
import { api, useApi } from '@/lib/client';

interface Field_ {
  id: number;
  prompt: string;
  clue: string;
  sortOrder: number;
}
interface AboutAdmin {
  fields: Field_[];
  members: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; done: number }[];
}

const opts = { loginPath: '/admin/login' };

function FieldRow({ f, onChange }: { f: Field_; onChange: () => void }) {
  const [prompt, setPrompt] = useState(f.prompt);
  const [clue, setClue] = useState(f.clue);
  const [sortOrder, setSortOrder] = useState(f.sortOrder);
  const dirty = prompt !== f.prompt || clue !== f.clue || sortOrder !== f.sortOrder;
  async function save() {
    try {
      await api(`/api/admin/about/${f.id}`, { method: 'PUT', body: { prompt, clue, sortOrder } });
      onChange();
    } catch (e) {
      alert((e as Error).message);
    }
  }
  async function remove() {
    if (!confirm(`¿Borrar "${f.prompt}"? Se borran también las respuestas.`)) return;
    await api(`/api/admin/about/${f.id}`, { method: 'DELETE' });
    onChange();
  }
  return (
    <Card className="grid gap-2 md:grid-cols-[1fr_1fr_80px_auto_auto] md:items-end">
      <Field label="Pregunta al integrante">
        <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={120} />
      </Field>
      <Field label="Pista ({} = respuesta)">
        <Input value={clue} onChange={(e) => setClue(e.target.value)} maxLength={120} />
      </Field>
      <Field label="Orden">
        <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value) || 0)} />
      </Field>
      <Button size="sm" disabled={!dirty} onClick={save}>
        Guardar
      </Button>
      <Button size="sm" variant="danger" onClick={remove}>
        Borrar
      </Button>
    </Card>
  );
}

export default function AdminGames() {
  const games = useApi<{ games: GameInfo[] }>('/api/admin/games', opts);
  const data = useApi<AboutAdmin>('/api/admin/about', opts);
  const [prompt, setPrompt] = useState('');
  const [clue, setClue] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  if (data.error && !data.data) return <ErrorBox message={data.error} onRetry={data.reload} />;
  if (!data.data) return <Loading />;
  const d = data.data;

  async function add() {
    try {
      await api('/api/admin/about', { body: { prompt, clue, sortOrder: d.fields.length + 1 } });
      setPrompt('');
      setClue('');
      setMsg(null);
      await Promise.all([data.reload(), games.reload()]);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Juegos</h1>
      <p className="text-sm text-white/60">
        Los juegos se lanzan desde <b>Control fiesta</b> cuando se cumplen sus condiciones. Aquí defines los datos que usan.
      </p>

      <div className="grid gap-3 md:grid-cols-2">
        {games.data?.games.map((g) => (
          <Card key={g.kind} className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-black">{g.name}</h2>
              <Badge tone={g.available ? 'green' : 'amber'}>{g.available ? 'Disponible' : 'Aún no'}</Badge>
            </div>
            <p className="text-sm text-white/70">{g.description}</p>
            <p className="text-xs text-white/50">{g.reason}</p>
          </Card>
        ))}
      </div>

      <SectionTitle>Quién completó sus pistas</SectionTitle>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {d.members.map((m) => (
          <div key={m.id} className="flex items-center gap-2 rounded-[14px] bg-[#121212] p-2">
            <Avatar emoji={m.emoji} color={m.color} photo={m.photoUrl} size={32} />
            <span className="min-w-0 flex-1 truncate text-sm font-bold">{m.name}</span>
            <Badge tone={m.done >= 6 ? 'green' : 'default'}>
              {m.done}/{d.fields.length}
            </Badge>
          </div>
        ))}
      </div>

      <SectionTitle>Preguntas "sobre mí" ({d.fields.length})</SectionTitle>
      <p className="text-sm text-white/60">
        Cada integrante las responde en su Perfil. En el juego se muestran como pista: la respuesta reemplaza las llaves {'{}'}.
      </p>
      <Card className="grid gap-2 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <Field label="Pregunta nueva">
          <Input value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="¿Cuál es tu postre favorito?" maxLength={120} />
        </Field>
        <Field label="Pista">
          <Input value={clue} onChange={(e) => setClue(e.target.value)} placeholder="Su postre favorito es {}" maxLength={120} />
        </Field>
        <Button onClick={add} disabled={!prompt.trim() || !clue.includes('{}')}>
          + Agregar
        </Button>
      </Card>
      {msg && <Notice tone="red">{msg}</Notice>}
      <div className="space-y-2">
        {d.fields.map((f) => (
          <FieldRow key={`${f.id}-${f.prompt}-${f.clue}-${f.sortOrder}`} f={f} onChange={data.reload} />
        ))}
      </div>
    </main>
  );
}
