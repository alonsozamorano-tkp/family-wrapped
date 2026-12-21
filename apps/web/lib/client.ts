'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** fetch a nuestra API: lanza Error con el mensaje del servidor si falla. */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers: opts.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    });
  } catch (e) {
    const name = (e as Error).name;
    throw new Error(
      name === 'TimeoutError' || name === 'AbortError'
        ? 'El servidor no respondió. Revisa tu conexión o abre /api/health para ver el diagnóstico.'
        : 'No se pudo conectar con el servidor.',
    );
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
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

  const load = useCallback(async () => {
    const current = urlRef.current;
    if (!current) return;
    try {
      const d = await api<T>(current);
      if (urlRef.current === current) {
        setData(d);
        setError(null);
      }
    } catch (e) {
      const err = e as Error & { status?: number };
      if (err.status === 401 && typeof window !== 'undefined') {
        window.location.href = loginPath;
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [loginPath]);

  useEffect(() => {
    if (!url) return;
    setLoading(true);
    void load();
    if (!opts.refresh) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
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

  return { data, error, loading, reload: load, setData };
}
