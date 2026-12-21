'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { HomeData } from '@fw/shared';
import { Avatar } from '@/components/Avatar';
import { ImageUpload } from '@/components/ImageUpload';
import { BackLink, Button, ErrorBox, Loading, Notice } from '@/components/ui';
import { api, useApi } from '@/lib/client';

export default function ProfilePage() {
  const router = useRouter();
  const { data, error, reload } = useApi<HomeData>('/api/home');
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  if (error && !data) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const me = data.me;
  const current = photo === undefined ? me.photoUrl : photo;

  async function save(url: string | null) {
    setMessage(null);
    try {
      await api('/api/me/photo', { method: 'PUT', body: { photoUrl: url } });
      setPhoto(url);
      setMessage({ text: url ? '¡Foto guardada! Se verá en toda la app y en la fiesta 📸' : 'Foto quitada', ok: true });
      router.refresh();
    } catch (e) {
      setMessage({ text: (e as Error).message, ok: false });
    }
  }

  async function logout() {
    if (!confirm('¿Cerrar sesión en este celular?')) return;
    await api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/entrar');
    router.refresh();
  }

  return (
    <main className="space-y-6">
      <BackLink href="/inicio" />
      <div className="flex flex-col items-center gap-3 pt-4">
        <Avatar emoji={me.emoji} color={me.color} photo={current} name={me.name} size={120} />
        <h1 className="text-2xl font-black">{me.name}</h1>
      </div>

      <section className="space-y-3 rounded-2xl bg-white/[0.06] p-4">
        <h2 className="font-extrabold">📸 Tu foto de perfil</h2>
        <p className="text-sm text-white/60">Reemplaza a tu emoji en la app y en la pantalla de la fiesta.</p>
        <ImageUpload value={current ?? null} onChange={save} shape="circle" size={88} max={512} />
      </section>

      {message && <Notice tone={message.ok ? 'green' : 'red'}>{message.text}</Notice>}

      <Button variant="secondary" className="w-full" onClick={logout}>
        Cerrar sesión
      </Button>
    </main>
  );
}
