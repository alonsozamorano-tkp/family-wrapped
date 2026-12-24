'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client';

/**
 * Control de la fiesta desde la misma tele (como un PowerPoint):
 * → / Espacio / Enter / Página siguiente = Siguiente.  ← / Retroceso / Página anterior = Atrás.  F = pantalla completa.
 * También hay botones en la esquina (se esconden solos si no mueves el mouse).
 * Si algo falla, se muestra el error en la tele para saber qué pasó.
 */
export function TvControls({ screenKey, onChanged }: { screenKey: string; onChanged: () => void }) {
  const [label, setLabel] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [canFinish, setCanFinish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [visible, setVisible] = useState(true);
  const busyRef = useRef(false);
  const screenRef = useRef(screenKey);
  screenRef.current = screenKey;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const d = await api<{ label: string; unlocked: boolean; test: { active: boolean }; canFinish?: boolean }>('/api/admin/auto');
      setLabel(d.label);
      setRunning(d.unlocked || d.test.active);
      setCanFinish(!!d.canFinish);
    } catch {
      /* se reintenta con el próximo cambio */
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [screenKey, refresh]);

  const step = useCallback(async (action: 'next' | 'back' | 'finish') => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const before = screenRef.current;
    try {
      let r: { label: string };
      try {
        r = await api<{ label: string }>('/api/admin/auto', { body: { action } });
      } catch (e) {
        // Si falló por el servidor (conexión colgada), revisamos si el paso alcanzó a hacerse:
        // si la pantalla sigue igual, lo reintentamos una vez (no hay riesgo de saltarse una diapositiva).
        if (((e as Error & { status?: number }).status ?? 0) < 500) throw e;
        const now = await api<{ screen: unknown }>('/api/admin/auto').catch(() => null);
        if (!now || JSON.stringify(now.screen) !== before) throw e;
        r = await api<{ label: string }>('/api/admin/auto', { body: { action } });
      }
      setLabel(r.label);
      setToast(null);
    } catch (e) {
      setToast({ text: (e as Error).message, ok: false });
    } finally {
      busyRef.current = false;
      setBusy(false);
      onChanged();
    }
  }, [onChanged]);
  const next = useCallback(() => step('next'), [step]);
  const finish = useCallback(() => {
    if (confirm('¿Terminar la fiesta ahora? Se salta lo que queda y se pasa directo al anuncio de resultados.')) void step('finish');
  }, [step]);
  const back = useCallback(() => step('back'), [step]);

  // Teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', ' ', 'Enter', 'PageDown'].includes(e.key)) {
        e.preventDefault();
        void next();
      } else if (['ArrowLeft', 'Backspace', 'PageUp'].includes(e.key)) {
        e.preventDefault();
        void back();
      } else if (e.key === 'f' || e.key === 'F') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, back]);

  // Los botones se esconden si no se mueve el mouse
  useEffect(() => {
    const show = () => {
      setVisible(true);
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setVisible(false), 4000);
    };
    show();
    window.addEventListener('mousemove', show);
    window.addEventListener('touchstart', show);
    return () => {
      window.removeEventListener('mousemove', show);
      window.removeEventListener('touchstart', show);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <>
      {toast && (
        <div className="anim-rise fixed inset-x-0 top-6 z-[60] mx-auto w-fit max-w-[80vw] rounded-[16px] bg-[#E22134] px-6 py-3 text-xl font-bold text-white shadow-2xl">
          {toast.text}
        </div>
      )}
      <div
        className={`fixed right-4 top-4 z-50 flex items-center gap-2 transition-opacity duration-500 ${visible ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      >
        {canFinish && running && (
          <button
            type="button"
            disabled={busy}
            onClick={finish}
            className="rounded-[14px] bg-[#E22134] px-4 py-3 text-lg font-extrabold text-white disabled:opacity-40"
            title="Saltar directo al anuncio de resultados"
          >
            🏁 Terminar fiesta
          </button>
        )}
        <button
          type="button"
          disabled={busy || !running}
          onClick={() => void back()}
          className="fw-b-secondary rounded-[14px] px-4 py-3 text-lg font-extrabold disabled:opacity-40"
          title="Volver a la anterior (flecha ←)"
        >
          ◀ Atrás
        </button>
        <button
          type="button"
          disabled={busy || !running}
          onClick={() => void next()}
          className="fw-b-primary rounded-[14px] px-5 py-3 text-lg font-extrabold disabled:opacity-40"
          title="También: flecha →, espacio o Enter"
        >
          {busy ? 'Avanzando…' : running ? `Siguiente ▶  ${label}` : 'Abre la fiesta o una prueba desde el admin'}
        </button>
        <button
          type="button"
          onClick={() => (document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen())}
          className="fw-b-secondary rounded-[14px] px-3 py-3 text-lg font-extrabold"
          title="Pantalla completa (F)"
        >
          ⛶
        </button>
      </div>
    </>
  );
}
