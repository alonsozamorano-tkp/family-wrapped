'use client';

import { useRouter } from 'next/navigation';
import type { AboutItem, HomeData, MemberPhotoItem } from '@fw/shared';
import { AboutForm } from '@/components/AboutForm';
import { Avatar } from '@/components/Avatar';
import { PhotoGallery } from '@/components/PhotoGallery';
import { BackLink, Button, ErrorBox, Loading } from '@/components/ui';
import { api, useApi } from '@/lib/client';

type Photos = { photos: MemberPhotoItem[]; max: number };

export default function ProfilePage() {
  const router = useRouter();
  const { data, error, reload } = useApi<HomeData>('/api/home');
  const gallery = useApi<Photos>('/api/me/photos');
  const aboutMe = useApi<{ items: AboutItem[] }>('/api/me/about');

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const me = data.me;

  async function add(url: string) {
    gallery.setData(await api<Photos>('/api/me/photos', { body: { url } }));
    router.refresh();
  }
  async function remove(id: number) {
    gallery.setData(await api<Photos>(`/api/me/photos?id=${id}`, { method: 'DELETE' }));
    router.refresh();
  }

  async function logout() {
    if (!confirm('¿Cerrar sesión en este celular?')) return;
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/entrar');
    router.refresh();
  }

  const first = gallery.data?.photos[0]?.url ?? me.photoUrl;
  return (
    <main className="space-y-6">
      <BackLink href="/inicio" />
      <div className="flex flex-col items-center gap-3 pt-4">
        <Avatar emoji={me.emoji} color={me.color} photo={first} name={me.name} size={120} />
        <h1 className="text-2xl font-black">{me.name}</h1>
      </div>

      <section className="space-y-3 rounded-3xl bg-[#121212] p-4">
        <h2 className="font-extrabold">Tus fotos</h2>
        <p className="text-sm text-white/60">
          Sube todas las que quieras mostrar: en la app y en la pantalla de la fiesta aparece una distinta cada vez.
        </p>
        {gallery.error && !gallery.data ? (
          <ErrorBox message={gallery.error} onRetry={gallery.reload} />
        ) : !gallery.data ? (
          <Loading />
        ) : (
          <PhotoGallery photos={gallery.data.photos} max={gallery.data.max} onAdd={add} onRemove={remove} />
        )}
      </section>

      <section id="pistas" className="scroll-mt-4 space-y-3 rounded-3xl bg-[#121212] p-4">
        <h2 className="font-extrabold">Pistas sobre ti</h2>
        <p className="text-sm text-white/60">
          Se usan en el juego <b>Adivina quién es</b> de la fiesta: aparecen como pistas (“Nació en…”) y la familia tiene que adivinar
          que eres tú. Completa al menos 6 para poder salir en el juego.
        </p>
        {aboutMe.error && !aboutMe.data ? (
          <ErrorBox message={aboutMe.error} onRetry={aboutMe.reload} />
        ) : !aboutMe.data ? (
          <Loading />
        ) : (
          <AboutForm
            items={aboutMe.data.items}
            onSave={async (answers) => {
              await api('/api/me/about', { method: 'PUT', body: { answers } });
            }}
          />
        )}
      </section>

      <Button variant="secondary" className="w-full" onClick={logout}>
        Cerrar sesión
      </Button>
    </main>
  );
}
