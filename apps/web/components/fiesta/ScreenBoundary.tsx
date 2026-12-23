'use client';

import { Component, type ReactNode } from 'react';

/**
 * Si una pantalla de la tele se cae por un error, mostramos un aviso en vez de dejar la tele en negro.
 * Se recupera sola cuando cambia la pantalla (resetKey).
 */
export class ScreenBoundary extends Component<{ resetKey: string; children: ReactNode }, { error: Error | null; key: string }> {
  state = { error: null as Error | null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  static getDerivedStateFromProps(props: { resetKey: string }, state: { error: Error | null; key: string }) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error: Error) {
    console.error('[tele] error en la pantalla', error);
    try {
      const body = JSON.stringify({ level: 'error', method: 'TV', path: '/fiesta', ms: 0, message: `La tele falló al dibujar: ${error.message}` });
      navigator.sendBeacon?.('/api/log', new Blob([body], { type: 'application/json' }));
    } catch {
      /* nada */
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-10 text-center">
          <p className="text-3xl font-black">Ups, esta pantalla tuvo un problema</p>
          <p className="text-xl text-white/60">{this.state.error.message}</p>
          <p className="text-lg text-white/40">Toca “Siguiente” para continuar.</p>
        </div>
      );
    }
    return this.props.children;
  }
}
