import type { CategoryMode, OptionItem, ResultRow, VoteRow } from './types';

/** Puntos de la tabla de la fiesta. */
export const POINTS = {
  /** por acertar la apuesta del ganador de una categoría o pregunta */
  bet: 1,
  /** por ganar una categoría (Premios o "Más probable que") */
  win: 1,
  /** por acertar una sorpresa de Claude (en números: la respuesta más cercana) */
  surprise: 1,
} as const;

export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

export function countVoters(votes: VoteRow[]) {
  return new Set(votes.map((v) => v.memberId)).size;
}

/**
 * Calcula el resultado de una categoría según su modo.
 *  - vote:    1 punto por cada voto.
 *  - ranking: sistema Borda. Con N opciones, el 1° recibe N puntos, el 2° N-1, etc.
 *  - swipe:   cantidad de likes (desempata el % de likes).
 *  - rating:  promedio de estrellas (desempata la cantidad de votos).
 * Los empates comparten el mismo puesto.
 */
export function computeResults(mode: CategoryMode, options: OptionItem[], votes: VoteRow[]): ResultRow[] {
  const byOption = new Map<number, VoteRow[]>(options.map((o) => [o.id, []]));
  for (const v of votes) byOption.get(v.optionId)?.push(v);

  const rankedCount = new Map<number, number>();
  if (mode === 'ranking') {
    for (const v of votes) rankedCount.set(v.memberId, (rankedCount.get(v.memberId) ?? 0) + 1);
  }

  const rows: ResultRow[] = options.map((option) => {
    const list = byOption.get(option.id) ?? [];
    const voters = list.length;
    let score = 0;
    let display = '';

    switch (mode) {
      case 'vote': {
        score = voters;
        display = plural(voters, 'voto', 'votos');
        break;
      }
      case 'ranking': {
        score = list.reduce((s, v) => s + Math.max(0, (rankedCount.get(v.memberId) ?? 0) - v.value + 1), 0);
        const firsts = list.filter((v) => v.value === 1).length;
        display = plural(score, 'punto', 'puntos') + (firsts ? ` · ${firsts}× #1` : '');
        break;
      }
      case 'swipe': {
        const likes = list.filter((v) => v.value > 0).length;
        const pct = voters ? Math.round((likes * 100) / voters) : 0;
        score = likes + pct / 1000;
        display = `${likes} ❤️ · ${pct}%`;
        break;
      }
      case 'rating': {
        const avg = voters ? list.reduce((s, v) => s + v.value, 0) / voters : 0;
        score = avg + voters / 10000;
        display = voters ? `${avg.toFixed(1)} ⭐ · ${plural(voters, 'voto', 'votos')}` : 'Sin votos';
        break;
      }
    }
    return { option, score, display, voters, rank: 0 };
  });

  rows.sort((a, b) => b.score - a.score || a.option.label.localeCompare(b.option.label, 'es'));
  rows.forEach((r, i) => {
    const prev = rows[i - 1];
    r.rank = prev && prev.score === r.score ? prev.rank : i + 1;
  });
  return rows;
}
