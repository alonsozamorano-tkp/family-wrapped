'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CATEGORY_SECTIONS, MODE_INFO, SECTION_INFO, type Category, type CategorySection } from '@fw/shared';
import { CategoryForm, EMPTY_CATEGORY } from '@/components/admin/CategoryForm';
import { Badge, Button, Card, ErrorBox, Field, Loading, Notice, SectionTitle, Textarea } from '@/components/ui';
import { api, useApi } from '@/lib/client';

const FAMILY_EXAMPLES = `Se quedaría dormido en su propio matrimonio
Llegaría tarde a su propio funeral
Ganaría un reality
Se perdería con GPS
Se haría famoso en TikTok
Lloraría con un comercial`;

export default function AdminCategories() {
  const router = useRouter();
  const { data, error, reload } = useApi<Category[]>('/api/admin/categories', { loginPath: '/admin/login' });
  const [creating, setCreating] = useState<CategorySection | null>(null);
  const [bulk, setBulk] = useState('');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function createBulk() {
    const titles = bulk.split('\n').map((t) => t.trim()).filter(Boolean);
    try {
      const r = await api<{ created: number }>('/api/admin/categories/bulk', { body: { section: 'family', titles } });
      setBulk('');
      setMsg({ text: `Se crearon ${r.created} preguntas`, ok: true });
      await reload();
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    }
  }

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Categorías</h1>
      <p className="text-sm text-white/50">
        Todas las categorías están en <b>Pre-fiesta</b> hasta que liberes la fiesta: se vota y se apuesta en todas, y en las
        de cosas además se nomina. En las de integrantes toda la familia es candidata. Al liberar la fiesta pasan solas a{' '}
        <b>Post-fiesta</b> (cerradas) y se marcan como reveladas cuando muestras sus resultados en la tele.
      </p>
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}

      {CATEGORY_SECTIONS.map((section) => {
        const list = data.filter((c) => c.section === section);
        const info = SECTION_INFO[section];
        return (
          <section key={section} className="space-y-3">
            <SectionTitle
              extra={
                <Button size="sm" variant={creating === section ? 'secondary' : 'primary'} onClick={() => setCreating(creating === section ? null : section)}>
                  {creating === section ? 'Cancelar' : '+ Nueva'}
                </Button>
              }
            >
              {info.emoji} {info.label} ({list.length})
            </SectionTitle>

            {creating === section && (
              <Card>
                <CategoryForm
                  initial={{
                    ...EMPTY_CATEGORY,
                    section,
                    sortOrder: data.length + 1,
                    ...(section === 'family'
                      ? { emoji: '🤔', optionKind: 'member' as const, membersCanNominate: false, allowSelfVote: true }
                      : {}),
                  }}
                  submitLabel="Crear"
                  onSubmit={async (v) => {
                    const c = await api<Category>('/api/admin/categories', { body: v });
                    router.push(`/admin/categorias/${c.id}`);
                  }}
                />
              </Card>
            )}

            {section === 'family' && (
              <Card className="space-y-3">
                <Field label="Agregar varias preguntas de una vez (una por línea)" hint='Escribe solo el final: "…se quedaría dormido en su propio matrimonio"'>
                  <Textarea value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={FAMILY_EXAMPLES} className="min-h-32" />
                </Field>
                <div className="flex flex-wrap items-end gap-2">
                  <Button disabled={!bulk.trim()} onClick={createBulk}>
                    Crear preguntas
                  </Button>
                  <Button variant="ghost" onClick={() => setBulk(FAMILY_EXAMPLES)}>
                    Usar ejemplos
                  </Button>
                </div>
              </Card>
            )}

            <div className="space-y-2">
              {list.map((c) => (
                <Card key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="text-2xl">{c.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/categorias/${c.id}`} className="font-bold hover:underline">
                      {c.title}
                    </Link>
                    {section === 'awards' && (
                      <p className="text-xs text-white/50">
                        {MODE_INFO[c.mode].emoji} {MODE_INFO[c.mode].label} · {c.optionKind === 'member' ? 'Toda la familia es candidata' : 'Se nominan cosas'}
                      </p>
                    )}
                  </div>
                  {c.phase === 'revealed' && <Badge tone="blue">Revelada</Badge>}
                  <Link href={`/admin/categorias/${c.id}`} className="text-sm font-bold text-[#1ED760]">
                    Editar →
                  </Link>
                </Card>
              ))}
              {list.length === 0 && <p className="text-sm text-white/40">Todavía no hay.</p>}
            </div>
          </section>
        );
      })}
    </main>
  );
}
