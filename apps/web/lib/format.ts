export function timeAgo(date: string | Date) {
  const s = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 1000));
  if (s < 60) return 'recién';
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} día${d === 1 ? '' : 's'}`;
}

export function formatDate(date: string | Date | null) {
  if (!date) return 'Fecha por definir';
  return new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(date));
}

/** Para <input type="datetime-local"> en la hora local del navegador. */
export function toLocalInput(date: string | Date | null) {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatNumber(n: number) {
  return new Intl.NumberFormat('es-CL').format(n);
}

export const MEDALS = ['🥇', '🥈', '🥉'];
export const medal = (rank: number) => MEDALS[rank - 1] ?? `#${rank}`;
