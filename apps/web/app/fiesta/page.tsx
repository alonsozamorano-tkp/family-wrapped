'use client';

import { useEffect, useState } from 'react';
import type { ScreenData } from '@fw/shared';
import { JoinQr } from '@/components/JoinQr';
import { PartyBackground } from '@/components/PartyBackground';
import { ScreenRenderer } from '@/components/fiesta/Screens';
import { api, useApi } from '@/lib/client';

const AUTO_FINAL_SECONDS = 25;

export default function BigScreen() {
  const { data, error, reload } = useApi<ScreenData>('/api/admin/screen', { refresh: 1500, loginPath: '/admin/login' });
  const screen = data?.state.screen;
  const screenKey = screen ? JSON.stringify(screen) : '';

  // Si ya se revelaron todas las categorías, tras el último resultado pasamos solos a la tabla final.
  const isLastResult =
    !!data && data.pendingCount === 0 && data.state.partyUnlocked && !!screen && (screen.type === 'category' || screen.type === 'question') && screen.step === 'results';
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!isLastResult) {
      setLeft(null);
      return;
    }
    const end = Date.now() + AUTO_FINAL_SECONDS * 1000;
    setLeft(AUTO_FINAL_SECONDS);
    const i = setInterval(() => {
      const s = Math.ceil((end - Date.now()) / 1000);
      setLeft(s);
      if (s <= 0) {
        clearInterval(i);
        void api('/api/admin/screen', { method: 'PUT', body: { type: 'final' } }).then(reload, () => {});
      }
    }, 500);
    return () => clearInterval(i);
    // Se reinicia solo si cambia la pantalla.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLastResult, screenKey]);

  return (
    <div className="fw-tv relative min-h-dvh overflow-hidden bg-black">
      <PartyBackground />
      <div className="relative z-10">
      {data ? (
        <>
          {/* La key reinicia las animaciones cada vez que cambia lo que hay en pantalla. */}
          <ScreenRenderer key={screenKey} data={data} />
          {data.state.partyUnlocked && screen?.type !== 'lobby' && screen?.type !== 'final' && (
            <span className="fixed left-4 top-4 rounded-full bg-white/5 px-3 py-1 text-sm text-white/40">📱 {data.participants} conectados</span>
          )}
          {/* QR chiquito para los que llegan tarde (no tapa el show final ni los trofeos) */}
          {screen && !['welcome', 'lobby', 'final', 'trophy', 'intro'].includes(screen.type) && (
            <div className="fixed bottom-4 left-4 z-30 flex items-center gap-3 rounded-[16px] bg-black/60 p-2 pr-4 backdrop-blur">
              <JoinQr size={96} />
              <span className="text-left text-sm font-bold leading-tight text-white/70">
                ¿Llegaste tarde?
                <br />
                <span className="text-[#1ED760]">Escanea y entra</span>
              </span>
            </div>
          )}
          {left !== null && left > 0 && left <= 15 && (
            <div className="anim-rise fixed inset-x-0 bottom-6 z-40 mx-auto w-fit rounded-full bg-party px-8 py-3 text-2xl font-black text-black">
              🏁 ¡Se acabaron las categorías! Tabla final en {left}…
            </div>
          )}
        </>
      ) : (
        <div className="flex min-h-dvh items-center justify-center text-white/40">{error ?? 'Cargando…'}</div>
      )}
      <button
        onClick={() => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else void document.documentElement.requestFullscreen();
        }}
        className="fixed bottom-3 right-3 z-50 rounded-full bg-white/5 px-3 py-1 text-xs text-white/30 hover:text-white"
      >
        ⛶ Pantalla completa
      </button>
      </div>
    </div>
  );
}
