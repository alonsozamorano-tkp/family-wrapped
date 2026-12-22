import type { CategoryInput } from '@fw/shared';

// ✏️ EDITA ESTA LISTA con los nombres reales antes de correr `pnpm db:seed`.
// Si después cambias un nombre aquí y vuelves a correr el seed, se crea una persona nueva:
// para renombrar a alguien que ya existe, hazlo desde /admin/integrantes.
export const FAMILY: { name: string; emoji: string; color: string }[] = [
  { name: 'Alonso Zamorano', emoji: '🦊', color: '#e8115b' },
  { name: 'Martín Zamorano', emoji: '🐼', color: '#1db954' },
  { name: 'Daniela Lara', emoji: '🦁', color: '#f59b23' },
  { name: 'Rodrigo Zamorano', emoji: '🐸', color: '#509bf5' },
  { name: 'Andres Lopez', emoji: '🐙', color: '#af2896' },
  { name: 'Antonia Lopez', emoji: '🦄', color: '#ff6437' },
  { name: 'Ignacio Lopez', emoji: '🐧', color: '#148a08' },
  { name: 'Carolina Lara', emoji: '🐯', color: '#8d67ab' },
  { name: 'Leandro Lopez', emoji: '🐨', color: '#e91429' },
  { name: 'Bastian Saez', emoji: '🦉', color: '#2d46b9' },
  { name: 'Bruno Saez', emoji: '🐬', color: '#0d73ec' },
  { name: 'Paola Zamorano', emoji: '🦖', color: '#477d95' },
  { name: 'Mauricio Saez', emoji: '🐝', color: '#d84000' },
  { name: 'Raquel Moreno', emoji: '🦩', color: '#dc148c' },
  { name: 'Alejandro Lara', emoji: '🐻', color: '#7d4b32' },
  { name: 'José Zamorano', emoji: '🐳', color: '#1e3264' },
];

// Fecha y hora de la fiesta (hora de Chile en diciembre = UTC-3). Se puede cambiar en /admin.
export const PARTY_AT = '2026-12-24T21:00:00-03:00';

const base: Omit<CategoryInput, 'title' | 'description' | 'emoji' | 'mode' | 'optionKind' | 'sortOrder'> = {
  section: 'awards',
  phase: 'voting',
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
