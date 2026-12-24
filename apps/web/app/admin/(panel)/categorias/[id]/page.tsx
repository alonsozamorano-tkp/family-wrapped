'use client';

import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AdminCategoryDetail, CategoryInput, MemberPublic } from '@fw/shared';
import { CategoryForm } from '@/components/admin/CategoryForm';
import { OptionVisual } from '@/components/Avatar';
import { ImageUpload } from '@/components/ImageUpload';
import { ResultsList } from '@/components/ResultsList';
import { BackLink, Button, Card, ErrorBox, Field, Input, Loading, Notice, SectionTitle, Select } from '@/components/ui';
import { api, useApi } from '@/lib/client';
import { timeAgo } from '@/lib/format';

export default function AdminCategoryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, reload } = useApi<AdminCategoryDetail>(`/api/admin/categories/${id}`, {
    refresh: 15000,
    loginPath: '/admin/login',
  });
  const { data: people } = useApi<MemberPublic[]>('/api/members');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [memberId, setMemberId] = useState('');
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [formKey, setFormKey] = useState(0);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const { category } = data;

  async function addOption(body: Record<string, unknown>) {
    try {
      await api(`/api/admin/categories/${category.id}/options`, { body });
      setLabel('');
      setDescription('');
      setImageUrl('');
      setMemberId('');
      setMsg({ text: 'Opción agregada', ok: true });
      await reload();
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    }
  }

  async function removeOption(optionId: number, name: string) {
    if (!confirm(`¿Borrar "${name}" con sus nominaciones y votos?`)) return;
    await api(`/api/admin/options/${optionId}`, { method: 'DELETE' });
    await reload();
  }

  async function removeComment(commentId: number) {
    if (!confirm('¿Borrar este comentario?')) return;
    await api(`/api/comments/${commentId}`, { method: 'DELETE' });
    await reload();
  }

  async function removeCategory() {
    if (!confirm(`¿Borrar la categoría "${category.title}" con todo lo que tiene? No se puede deshacer.`)) return;
    await api(`/api/admin/categories/${category.id}`, { method: 'DELETE' });
    router.replace('/admin/categorias');
  }

  const { id: _id, createdAt: _c, ...initial } = category;

  return (
    <main className="space-y-6">
      <BackLink href="/admin/categorias" label="Categorías" />
      <h1 className="text-3xl font-black">
        {category.emoji} {category.title}
      </h1>

      <Card>
        <CategoryForm
          key={formKey}
          initial={initial as CategoryInput}
          hasVotes={data.voters > 0}
          submitLabel="Guardar cambios"
          onSubmit={async (v) => {
            await api(`/api/admin/categories/${category.id}`, { method: 'PATCH', body: v });
            // Volvemos a la lista para que quede claro que se guardó
            router.push('/admin/categorias?ok=guardado');
          }}
        />
      </Card>
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}

      <SectionTitle>Opciones ({data.options.length})</SectionTitle>
      <Card className="space-y-4">
        {category.optionKind === 'member' ? (
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Agregar integrante">
              <Select value={memberId} onChange={(e) => setMemberId(e.target.value)} className="w-56">
                <option value="">Elegir…</option>
                {people?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.emoji} {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Button variant="secondary" disabled={!memberId} onClick={() => addOption({ memberId: Number(memberId) })}>
              Agregar
            </Button>
            <Button variant="secondary" onClick={() => addOption({ allMembers: true })}>
              Agregar a toda la familia
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-[auto_1fr_1fr_auto] md:items-end">
            <ImageUpload value={imageUrl || null} onChange={(url) => setImageUrl(url ?? '')} size={64} label="Foto" />
            <Field label="Opción">
              <Input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={80} />
            </Field>
            <Field label="Detalle">
              <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
            </Field>
            <Button variant="secondary" disabled={!label.trim()} onClick={() => addOption({ label, description, imageUrl })}>
              Agregar
            </Button>
          </div>
        )}

        <ul className="divide-y divide-white/5">
          {data.options.map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-2">
              <OptionVisual option={o} size={40} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{o.label}</p>
                <p className="truncate text-xs text-white/50">
                  {o.nominationCount} nominaciones{o.reasons.length ? ` · “${o.reasons.join('” · “')}”` : ''}
                </p>
              </div>
              <Button size="sm" variant="danger" onClick={() => removeOption(o.id, o.label)}>
                Borrar
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      <SectionTitle extra={<span className="text-xs text-white/40">Solo tú ves esto antes de la fiesta</span>}>
        Resultados en vivo
      </SectionTitle>
      <ResultsList results={data.results} voters={data.voters} />

      {data.comments.length > 0 && (
        <>
          <SectionTitle>Comentarios ({data.comments.length})</SectionTitle>
          <ul className="space-y-2">
            {data.comments.map((c) => (
              <li key={c.id} className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3 text-sm">
                <span className="text-lg">{c.memberEmoji}</span>
                <div className="flex-1">
                  <p className="text-xs text-white/50">
                    {c.memberName} · {timeAgo(c.createdAt)}
                  </p>
                  <p>{c.body}</p>
                </div>
                <button onClick={() => removeComment(c.id)} className="text-xs text-red-300">
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="border-t border-white/10 pt-6">
        <Button variant="danger" onClick={removeCategory}>
          Borrar categoría
        </Button>
      </div>
    </main>
  );
}
