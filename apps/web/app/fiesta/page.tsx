'use client';

import type { ScreenData } from '@fw/shared';
import { ReactionLayer, ScreenRenderer } from '@/components/fiesta/Screens';
import { useApi } from '@/lib/client';

export default function BigScreen() {
  const { data, error } = useApi<ScreenData>('/api/admin/screen', { refresh: 1500, loginPath: '/admin/login' });

  return (
    <div className="relative min-h-dvh overflow-hidden bg-[#0b0b0b]">
      {data ? (
        <>
          {/* La key reinicia las animaciones cada vez que cambia lo que hay en pantalla. */}
          <ScreenRenderer key={JSON.stringify(data.state.screen)} data={data} />
          <ReactionLayer reactions={data.reactions} members={data.members} />
          {data.state.partyUnlocked && data.state.screen.type !== 'lobby' && (
            <span className="fixed left-4 top-4 rounded-full bg-white/5 px-3 py-1 text-sm text-white/40">📱 {data.participants} conectados</span>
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
  );
}
