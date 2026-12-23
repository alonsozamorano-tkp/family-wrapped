'use client';

import { useEffect, useState } from 'react';
import { downloadQrPng, JoinQr } from '@/components/JoinQr';
import { Button, Card } from '@/components/ui';
import { APP_NAME } from '@/lib/config';

/** QR para entrar a la fiesta: para mostrarlo, descargarlo o imprimirlo. */
export default function AdminQr() {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(`${window.location.origin}/entrar`), []);

  return (
    <main className="space-y-6">
      <h1 className="text-3xl font-black">QR de la fiesta</h1>
      <p className="text-sm text-white/60">
        Lleva directo a la pantalla de entrada. También aparece solo en la tele durante la sala de espera.
      </p>
      <Card className="flex flex-col items-center gap-5 py-8 print:bg-white print:text-black">
        <p className="text-2xl font-black text-[#1ED760] print:text-black">{APP_NAME}</p>
        <JoinQr size={320} />
        <p className="font-mono text-sm text-white/70 print:text-black">{url}</p>
        <p className="text-sm text-white/50 print:text-black">Escanea, toca tu foto y confirma que eres tú.</p>
        <div className="flex flex-wrap justify-center gap-2 print:hidden">
          <Button onClick={() => downloadQrPng()}>Descargar PNG</Button>
          <Button variant="secondary" onClick={() => window.print()}>
            Imprimir
          </Button>
          <Button variant="secondary" onClick={() => navigator.clipboard?.writeText(url)}>
            Copiar link
          </Button>
        </div>
      </Card>
    </main>
  );
}
