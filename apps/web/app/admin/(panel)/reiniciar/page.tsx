'use client';

import { useState } from 'react';
import { Button, Card, Input, Notice } from '@/components/ui';
import { api } from '@/lib/client';

type Result = { categories: number; options: number; votes: number; nominations: number; bets: number; events: number; answers: number; photos: number; files: number; filesRemoved: number };

const DELETES = [
  'Premios que venían de ejemplo (quedan Película, Serie, Juego y Artista del año, vacíos)',
  'Nominaciones, votos y apuestas de todos los premios',
  'Momentos de Nuestro 2026, con sus likes y comentarios',
  'Respuestas de Yo y Mis números, y la música de todos',
  'Todas las fotos: de perfil, de los momentos, de las nominaciones y las portadas de la app',
  'Trofeos ganados, eventos de prueba y quiénes entraron a la fiesta',
];
const KEEPS = ['Los 16 integrantes', 'Las preguntas de Yo y Mis números', 'Los juegos', 'Los ajustes y los nombres de los trofeos'];

export default function ResetPage() {
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Result | null>(null);

  async function run() {
    if (!window.confirm('¿Seguro? Esto borra los datos para todos y no se puede deshacer.')) return;
    setBusy(true);
    setError(null);
    try {
      setDone(await api<Result>('/api/admin/reset', { body: { confirm: word } }));
      setWord('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <header>
        <h1 className="text-3xl font-black">Reiniciar datos</h1>
        <p className="mt-1 text-white/60">Deja la app como nueva para la familia. Úsalo cuando quieras partir de cero; los despliegues nunca borran nada.</p>
      </header>
      <Card className="space-y-4">
        <div>
          <p className="mb-2 font-extrabold text-[#FF6B6B]">Se borra</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-white/80">
            {DELETES.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 font-extrabold text-[#1ED760]">Se mantiene</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-white/80">
            {KEEPS.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </div>
      </Card>
      <Card className="space-y-3">
        <p className="text-sm text-white/70">
          Para confirmar escribe <b>BORRAR</b>:
        </p>
        <Input value={word} onChange={(e) => setWord(e.target.value.toUpperCase())} placeholder="BORRAR" className="max-w-48" />
        <Button variant="danger" disabled={busy || word !== 'BORRAR'} onClick={run}>
          {busy ? 'Borrando…' : 'Borrar los datos'}
        </Button>
        {error && <Notice tone="red">{error}</Notice>}
        {done && (
          <Notice>
            Listo. Se borraron {done.categories} premios, {done.options} nominaciones ({done.votes} votos, {done.bets} apuestas), {done.events} momentos, {done.answers} respuestas y{' '}
            {done.photos} fotos. Archivos de imagen borrados: {done.filesRemoved} de {done.files}.
          </Notice>
        )}
      </Card>
    </div>
  );
}
