'use client';

import { PhotoGallery } from '@/components/PhotoGallery';
import { Card, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Data = { photos: { id: number; url: string }[] };

export default function AdminPhotos() {
  const { data, error, reload, setData } = useApi<Data>('/api/admin/default-photos', { loginPath: '/admin/login' });
  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">Fotos de la familia</h1>
      <p className="text-sm text-white/60">
        Fotos generales de la familia. Se usan como portada de la tarjeta <b>Premios</b> del inicio: cada vez que alguien entra se
        elige una al azar. Sube varias (puedes elegir muchas a la vez).
      </p>
      <Card>
        <PhotoGallery
          photos={data.photos}
          max={60}
          hint="Cada vez que alguien abre el inicio se elige una al azar."
          onAdd={async (url) => setData(await api<Data>('/api/admin/default-photos', { body: { url } }))}
          onRemove={async (id) => setData(await api<Data>(`/api/admin/default-photos?id=${id}`, { method: 'DELETE' }))}
        />
      </Card>
    </main>
  );
}
