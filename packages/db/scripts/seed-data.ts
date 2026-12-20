import type { CategoryInput } from '@fw/shared';

// ✏️ EDITA ESTA LISTA con los nombres reales antes de correr `pnpm db:seed`.
// Si después cambias un nombre aquí y vuelves a correr el seed, se crea una persona nueva:
// para renombrar a alguien que ya existe, hazlo desde /admin/integrantes.
export const FAMILY: { name: string; emoji: string; color: string }[] = [
  { name: 'Integrante 1', emoji: '🦊', color: '#e8115b' },
  { name: 'Integrante 2', emoji: '🐼', color: '#1db954' },
  { name: 'Integrante 3', emoji: '🦁', color: '#f59b23' },
  { name: 'Integrante 4', emoji: '🐸', color: '#509bf5' },
  { name: 'Integrante 5', emoji: '🐙', color: '#af2896' },
  { name: 'Integrante 6', emoji: '🦄', color: '#ff6437' },
  { name: 'Integrante 7', emoji: '🐧', color: '#148a08' },
  { name: 'Integrante 8', emoji: '🐯', color: '#8d67ab' },
  { name: 'Integrante 9', emoji: '🐨', color: '#e91429' },
  { name: 'Integrante 10', emoji: '🦉', color: '#2d46b9' },
  { name: 'Integrante 11', emoji: '🐬', color: '#0d73ec' },
  { name: 'Integrante 12', emoji: '🦖', color: '#477d95' },
  { name: 'Integrante 13', emoji: '🐝', color: '#d84000' },
  { name: 'Integrante 14', emoji: '🦩', color: '#dc148c' },
  { name: 'Integrante 15', emoji: '🐻', color: '#7d4b32' },
  { name: 'Integrante 16', emoji: '🐳', color: '#1e3264' },
  { name: 'Integrante 17', emoji: '🦜', color: '#27856a' },
];

// Fecha y hora de la fiesta (hora de Chile en diciembre = UTC-3). Se puede cambiar en /admin.
export const PARTY_AT = '2026-12-24T21:00:00-03:00';

const base: Omit<CategoryInput, 'title' | 'description' | 'emoji' | 'mode' | 'optionKind' | 'sortOrder'> = {
  phase: 'draft',
  membersCanNominate: true,
  maxNominations: 3,
  maxVotes: 1,
  allowSelfVote: false,
  allowComments: true,
};

// Categorías de ejemplo. Todas parten en "Borrador": las activas tú desde /admin/categorias.
export const EXAMPLE_CATEGORIES: CategoryInput[] = [
  { ...base, sortOrder: 1, emoji: '😂', title: 'La persona más chistosa del año', description: 'Quién nos hizo reír más en 2026.', mode: 'vote', optionKind: 'member' },
  { ...base, sortOrder: 2, emoji: '⏰', title: 'Quién llegó más tarde a todo', description: 'Sin rencores 😅', mode: 'vote', optionKind: 'member', membersCanNominate: false },
  { ...base, sortOrder: 3, emoji: '🍖', title: 'La mejor comida familiar del año', description: 'Asados, once, almuerzos de domingo…', mode: 'rating', optionKind: 'text' },
  { ...base, sortOrder: 4, emoji: '📸', title: 'Momentos del año', description: 'Desliza a la derecha los momentos que te encantaron.', mode: 'swipe', optionKind: 'text', maxNominations: 5 },
  { ...base, sortOrder: 5, emoji: '🎬', title: 'Lo mejor que vimos (series y películas)', description: 'Ordénalas de mejor a peor.', mode: 'ranking', optionKind: 'text' },
  { ...base, sortOrder: 6, emoji: '🗣️', title: 'La frase del año', description: 'Esa frase que quedó para la historia.', mode: 'vote', optionKind: 'text' },
];
