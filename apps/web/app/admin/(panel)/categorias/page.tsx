'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MODE_INFO, SECTION_INFO, type Category, type CategorySection } from '@fw/shared';
import { CategoryForm, EMPTY_CATEGORY } from '@/components/admin/CategoryForm';
import { Badge, Button, Card, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { api, useApi } from '@/lib/client';

export default function AdminCategories() {
  const router = useRouter();
  const { data, error, reload } = useApi<Category[]>('/api/admin/categories', { loginPath: '/admin/login' });
  const [creating, setCreating] = useState<CategorySection | null>(null);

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

      {(['awards'] as const).map((section) => {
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
                  }}
                  submitLabel="Crear"
                  onSubmit={async (v) => {
                    const c = await api<Category>('/api/admin/categories', { body: v });
                    router.push(`/admin/categorias/${c.id}`);
                  }}
                />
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
