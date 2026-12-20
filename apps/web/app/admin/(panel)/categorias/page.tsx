'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CATEGORY_PHASES, MODE_INFO, PHASE_INFO, type Category, type CategoryPhase } from '@fw/shared';
import { CategoryForm, EMPTY_CATEGORY } from '@/components/admin/CategoryForm';
import { Button, Card, ErrorBox, Loading, Select } from '@/components/ui';
import { api, useApi } from '@/lib/client';

export default function AdminCategories() {
  const router = useRouter();
  const { data, error, reload } = useApi<Category[]>('/api/admin/categories', { loginPath: '/admin/login' });
  const [creating, setCreating] = useState(false);

  async function setPhase(id: number, phase: CategoryPhase) {
    await api(`/api/admin/categories/${id}`, { method: 'PATCH', body: { phase } }).catch((e) => alert((e as Error).message));
    await reload();
  }

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-black">Categorías</h1>
        <Button onClick={() => setCreating((x) => !x)} variant={creating ? 'secondary' : 'primary'}>
          {creating ? 'Cancelar' : '+ Nueva categoría'}
        </Button>
      </div>

      {creating && (
        <Card>
          <CategoryForm
            initial={{ ...EMPTY_CATEGORY, sortOrder: data.length + 1 }}
            submitLabel="Crear categoría"
            onSubmit={async (v) => {
              const c = await api<Category>('/api/admin/categories', { body: v });
              router.push(`/admin/categorias/${c.id}`);
            }}
          />
        </Card>
      )}

      <p className="text-sm text-white/50">
        Flujo típico: Borrador → Nominaciones → Votación → Cerrada → Revelada (esto último lo hace el control de la fiesta).
      </p>

      <div className="space-y-2">
        {data.map((c) => (
          <Card key={c.id} className="flex flex-wrap items-center gap-3">
            <span className="text-3xl">{c.emoji}</span>
            <div className="min-w-0 flex-1">
              <Link href={`/admin/categorias/${c.id}`} className="font-bold hover:underline">
                {c.title}
              </Link>
              <p className="text-xs text-white/50">
                {MODE_INFO[c.mode].emoji} {MODE_INFO[c.mode].label} · {c.optionKind === 'member' ? 'Integrantes' : 'Texto libre'}
              </p>
            </div>
            <Select value={c.phase} onChange={(e) => setPhase(c.id, e.target.value as CategoryPhase)} className="w-44 py-2 text-sm">
              {CATEGORY_PHASES.map((p) => (
                <option key={p} value={p}>
                  {PHASE_INFO[p].label}
                </option>
              ))}
            </Select>
            <Link href={`/admin/categorias/${c.id}`} className="text-sm font-bold text-[#1ed760]">
              Editar →
            </Link>
          </Card>
        ))}
        {data.length === 0 && <p className="text-white/50">No hay categorías. Crea la primera.</p>}
      </div>
    </main>
  );
}
