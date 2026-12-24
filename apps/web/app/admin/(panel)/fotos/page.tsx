'use client';

import { PhotoGallery } from '@/components/PhotoGallery';
import { Card, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Data = { photos: { id: number; url: string }[] };

/** Una galería de fotos predeterminadas para un uso (family o numbers). */
function Gallery({ kind, title, help }: { kind: 'family' | 'numbers' | 'timeline' | 'kitty' | 'claude'; title: string; help: string }) {
  const url = `/api/admin/default-photos?kind=${kind}`;
  const { data, error, reload, setData } = useApi<Data>(url, { loginPath: '/admin/login' });
  return (
    <Card className="space-y-3">
      <h2 className="text-xl font-black">{title}</h2>
      <p className="text-sm text-white/60">{help}</p>
      {error && !data ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <PhotoGallery
          photos={data.photos}
          max={60}
          hint="Cada vez que alguien abre el inicio se elige una al azar."
          onAdd={async (u) => setData(await api<Data>(url, { body: { url: u } }))}
          onRemove={async (id) => setData(await api<Data>(`${url}&id=${id}`, { method: 'DELETE' }))}
        />
      )}
    </Card>
  );
}

export default function AdminPhotos() {
  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Fotos predeterminadas</h1>
      <p className="text-sm text-white/60">Fotos de la familia que van rotando en las tarjetas del inicio. Puedes subir varias a la vez.</p>
      <Gallery
        kind="family"
        title="Familia"
        help="Se van mostrando en las tarjetas Premios, Mis números del 2026 y Nuestro 2026, y en las categorías cuyos candidatos no tienen foto."
      />
      <Gallery
        kind="kitty"
        title="Kitty 🐾"
        help="Fotos de Kitty para su dedicatoria en la fiesta: se muestran en un collage (hasta 8). Si no hay fotos, la dedicatoria no aparece."
      />
      <Gallery
        kind="claude"
        title="Claude foto 🤖"
        help="Sale en el anuncio JUEGO CLAUDITO antes de cada juego. Si subes varias, se va turnando una distinta cada vez."
      />
    </main>
  );
}
