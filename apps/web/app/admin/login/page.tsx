'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, Input, Notice } from '@/components/ui';
import { api } from '@/lib/client';

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/admin/login', { body: { password } });
      router.replace('/admin');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <form onSubmit={submit} className="space-y-4">
        <h1 className="text-3xl font-black">🛠️ Admin</h1>
        <Input type="password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Clave de admin" />
        {error && <Notice tone="red">{error}</Notice>}
        <Button type="submit" className="w-full" disabled={busy || !password}>
          Entrar
        </Button>
      </form>
    </main>
  );
}
