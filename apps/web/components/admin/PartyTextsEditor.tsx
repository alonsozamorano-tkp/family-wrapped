'use client';

import { useEffect, useState } from 'react';
import { api, useApi } from '@/lib/client';
import { Button, Card, Field, Input, Notice, Textarea } from '../ui';

type Texts = { kittyTitle: string; kittyText: string; backTitle: string; backText: string; yearPhrase: string };

/** Textos de la presentación: dedicatoria a Kitty, vuelta a la fiesta y la frase que define el año. */
export function PartyTextsEditor() {
  const { data } = useApi<{ texts: Texts; defaults: Texts }>('/api/admin/texts', { loginPath: '/admin/login' });
  const [v, setV] = useState<Texts | null>(null);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (data && !v) setV(data.texts);
  }, [data, v]);
  if (!v) return null;
  const set = (k: keyof Texts) => (e: { target: { value: string } }) => {
    setSaved(false);
    setV({ ...v, [k]: e.target.value });
  };
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-xl font-black">Textos de la presentación</h2>
        <p className="text-sm text-white/55">
          Orden: bienvenida → “Fue un año difícil” → dedicatoria a Kitty (si subiste sus fotos en General → Fotos de la app) → “De vuelta a la
          fiesta” → Nuestro 2026 día por día → el año completo con su frase → reglas → premios y juegos.
        </p>
      </div>
      <Field label="Kitty · título">
        <Input value={v.kittyTitle} onChange={set('kittyTitle')} maxLength={80} />
      </Field>
      <Field label="Kitty · mensaje">
        <Textarea rows={4} value={v.kittyText} onChange={set('kittyText')} maxLength={600} />
      </Field>
      <Field label="Vuelta a la fiesta · título">
        <Input value={v.backTitle} onChange={set('backTitle')} maxLength={80} />
      </Field>
      <Field label="Vuelta a la fiesta · mensaje">
        <Textarea rows={3} value={v.backText} onChange={set('backText')} maxLength={400} />
      </Field>
      <Field label="El 2026 en una frase (al final de Nuestro 2026)">
        <Input value={v.yearPhrase} onChange={set('yearPhrase')} maxLength={160} />
      </Field>
      <div className="flex items-center gap-3">
        <Button
          onClick={async () => {
            try {
              setError(null);
              const r = await api<{ texts: Texts }>('/api/admin/texts', { method: 'PUT', body: v });
              setV(r.texts);
              setSaved(true);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          Guardar textos
        </Button>
        {saved && <span className="text-sm font-bold text-[#1ED760]">✓ Guardado</span>}
      </div>
      {error && <Notice tone="red">{error}</Notice>}
    </Card>
  );
}
