'use client';

import { useEffect, useState } from 'react';

/**
 * Código QR para entrar a la app (apunta a /entrar del sitio actual).
 * Se dibuja en el navegador con la librería "qrcode".
 */
export function JoinQr({ size = 240, className, path = '/entrar' }: { size?: number; className?: string; path?: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const url = `${window.location.origin}${path}`;
    void import('qrcode').then((QR) =>
      QR.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#FFFFFF' } }).then((s) => {
        if (alive) setSvg(s);
      }),
    );
    return () => {
      alive = false;
    };
  }, [path]);
  return (
    <div className={className} style={{ width: size, height: size }}>
      {svg ? (
        // eslint-disable-next-line react/no-danger
        <div className="h-full w-full overflow-hidden rounded-[18px] bg-white p-2 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <div className="h-full w-full animate-pulse rounded-[18px] bg-white/10" />
      )}
    </div>
  );
}

/** Descarga el QR como imagen PNG (para imprimirlo o mandarlo por WhatsApp). */
export async function downloadQrPng(path = '/entrar', filename = 'qr-fiesta.png') {
  const QR = await import('qrcode');
  const url = await QR.toDataURL(`${window.location.origin}${path}`, { width: 1200, margin: 2, errorCorrectionLevel: 'M' });
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
}
