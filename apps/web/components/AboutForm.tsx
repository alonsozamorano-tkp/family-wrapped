'use client';

import { useEffect, useState } from 'react';
import type { AboutItem } from '@fw/shared';
import { Button, Field, Input, Notice } from './ui';

/** Formulario de datos "sobre mí". Sirven de pistas para "Adivina quién es". */
export function AboutForm({ items, onSave }: { items: AboutItem[]; onSave: (answers: { fieldId: number; value: string }[]) => Promise<void> }) {
  const initial = () => Object.fromEntries(items.map((i) => [i.id, i.value]));
  const [values, setValues] = useState<Record<number, string>>(initial);
  const [saved, setSaved] = useState<Record<number, string>>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    setValues(initial());
    setSaved(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  const changed = items.filter((i) => (values[i.id] ?? '') !== (saved[i.id] ?? ''));
  const done = items.filter((i) => (saved[i.id] ?? '').trim() !== '').length;

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await onSave(changed.map((i) => ({ fieldId: i.id, value: values[i.id] ?? '' })));
      setSaved(values);
      setMsg({ text: '¡Guardado!', ok: true });
    } catch (e) {
      setMsg({ text: (e as Error).message, ok: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-xs font-bold text-white/50">
        {done} de {items.length} completados
      </p>
      {items.map((i) => (
        <Field key={i.id} label={i.prompt}>
          <Input value={values[i.id] ?? ''} maxLength={120} onChange={(e) => setValues((v) => ({ ...v, [i.id]: e.target.value }))} placeholder="Tu respuesta" />
        </Field>
      ))}
      {msg && <Notice tone={msg.ok ? 'green' : 'red'}>{msg.text}</Notice>}
      <Button className="w-full" disabled={busy || changed.length === 0} onClick={save}>
        {busy ? 'Guardando…' : changed.length ? `Guardar (${changed.length})` : 'Guardado'}
      </Button>
    </div>
  );
}
