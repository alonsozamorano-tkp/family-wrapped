'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Más lento que esto (ms), el celular lo avisa al registro. */
const SLOW_MS = 4000;

/** Avisa al registro del servidor (/admin/registro) sin esperar respuesta. */
function report(entry: { level: 'error' | 'slow'; method: string; path: string; status?: number | null; ms: number; message: string }) {
  if (typeof window === 'undefined' || entry.path.startsWith('/api/log')) return;
  try {
    const body = JSON.stringify({ ...entry, online: navigator.onLine });
    const blob = new Blob([body], { type: 'application/json' });
    if (!navigator.sendBeacon?.('/api/log', blob)) {
      void fetch('/api/log', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true }).catch(() => {});
    }
  } catch {
    /* el registro nunca debe romper la app */
  }
}

/** fetch a nuestra API: lanza Error con el mensaje del servidor si falla. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  const method = opts.method ?? (opts.body !== undefined ? 'POST' : 'GET');
  const start = Date.now();
  try {
    res = await fetch(url, {
      method,
      headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    const name = (e as Error).name;
    const timeout = name === 'TimeoutError' || name === 'AbortError';
    report({ level: 'error', method, path: url, ms: Date.now() - start, message: timeout ? 'Sin respuesta en 20 s (timeout del celular)' : `Falló la conexión: ${(e as Error).message}` });
    throw new Error(
      name === 'TimeoutError' || name === 'AbortError'
        ? 'El servidor no respondió. Revisa tu conexión o abre /api/health para ver el diagnóstico.'
        : 'No se pudo conectar con el servidor.',
    );
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  const ms = Date.now() - start;
  if (res.status >= 500) report({ level: 'error', method, path: url, status: res.status, ms, message: data.error ?? `Error ${res.status}` });
  else if (ms > SLOW_MS) report({ level: 'slow', method, path: url, status: res.status, ms, message: 'Respuesta lenta vista desde el celular' });
  if (!res.ok) {
    const err = new Error(data.error ?? `Error ${res.status}`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}

/**
 * Carga datos de la API y, si se indica `refresh` (ms), los vuelve a pedir cada cierto tiempo.
 * No consulta mientras la pestaña está oculta. Si la sesión expiró, manda al login.
 */
export function useApi<T>(url: string | null, opts: { refresh?: number; loginPath?: string } = {}) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const urlRef = useRef(url);
  urlRef.current = url;
  const loginPath = opts.loginPath ?? '/entrar';
  // Nunca dos pedidos a la vez del mismo dato, y si el servidor falla, esperamos más entre intentos
  const inFlight = useRef(false);
  const failures = useRef(0);
  const lastTry = useRef(0);

  const load = useCallback(async (fromTimer = false) => {
    const current = urlRef.current;
    if (!current) return;
    if (inFlight.current) return;
    if (fromTimer && failures.current > 0) {
      const wait = Math.min(15000, (opts.refresh ?? 2000) * 2 ** failures.current);
      if (Date.now() - lastTry.current < wait) return;
    }
    inFlight.current = true;
    lastTry.current = Date.now();
    try {
      const d = await api<T>(current);
      failures.current = 0;
      if (urlRef.current === current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      failures.current = Math.min(failures.current + 1, 4);
      const err = e as Error & { status?: number };
      if (err.status === 401 && typeof window !== 'undefined') {
        window.location.href = loginPath;
        return;
      }
      setError(err.message);
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginPath, opts.refresh]);

  useEffect(() => {
    if (!url) return;
    setLoading(true);
    void load();
    if (!opts.refresh) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, opts.refresh);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    // Si el celular pierde y recupera internet, recargamos de inmediato.
    const onOnline = () => void load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onVisible);
    };
  }, [url, opts.refresh, load]);

  const reload = useCallback(() => load(false), [load]);
  return { data, error, loading, reload, setData };
}
