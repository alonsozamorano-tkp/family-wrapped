'use client';

import { PhotoGallery } from '@/components/PhotoGallery';
import { Card, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Data = { photos: { id: number; url: string }[] };

/** Una galería de fotos predeterminadas para un uso (family o numbers). */
function Gallery({ kind, title, help }: { kind: 'family' | 'numbers' | 'timeline'; title: string; help: string }) {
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
      <p className="text-sm text-white/60">Fotos que se eligen al azar para las tarjetas del inicio. Puedes subir varias a la vez.</p>
      <Gallery
        kind="family"
        title="Familia (tarjeta Premios)"
        help="Portada de “Premios” y de las categorías cuyos candidatos no tienen foto."
      />
      <Gallery kind="numbers" title="Mis números del 2026" help="Portada de la tarjeta “Mis números del 2026” del inicio." />
      <Gallery kind="timeline" title="Nuestro 2026" help="Portada de la tarjeta “Nuestro 2026” (la línea del tiempo) del inicio." />
    </main>
  );
}
