// ───────────────────────── Catálogos ─────────────────────────

export const CATEGORY_MODES = ['vote', 'ranking', 'swipe', 'rating'] as const;
export type CategoryMode = (typeof CATEGORY_MODES)[number];

export const CATEGORY_PHASES = ['draft', 'nominating', 'voting', 'closed', 'revealed'] as const;
export type CategoryPhase = (typeof CATEGORY_PHASES)[number];

export const OPTION_KINDS = ['member', 'text'] as const;
export type OptionKind = (typeof OPTION_KINDS)[number];

export const ROUND_STATUSES = ['open', 'closed', 'revealed'] as const;
export type RoundStatus = (typeof ROUND_STATUSES)[number];

export const ROUND_KINDS = ['music', 'predict', 'custom'] as const;
export type RoundKind = (typeof ROUND_KINDS)[number];

export const MODE_INFO: Record<CategoryMode, { label: string; emoji: string; help: string }> = {
  vote: { label: 'Votación', emoji: '🗳️', help: 'Elige tu favorito (o tus favoritos).' },
  ranking: { label: 'Ranking', emoji: '📊', help: 'Ordena las opciones de mejor a peor.' },
  swipe: { label: 'Tinder', emoji: '🔥', help: 'Derecha si te gustó, izquierda si no.' },
  rating: { label: 'Estrellas', emoji: '⭐', help: 'Ponle de 1 a 5 estrellas a cada opción.' },
};

export const PHASE_INFO: Record<CategoryPhase, { label: string; help: string }> = {
  draft: { label: 'Borrador', help: 'Solo la ve el admin.' },
  nominating: { label: 'Nominaciones', help: 'La familia propone candidatos.' },
  voting: { label: 'Votación', help: 'La familia vota.' },
  closed: { label: 'Cerrada', help: 'Votos guardados; resultados en la fiesta.' },
  revealed: { label: 'Revelada', help: 'Resultados visibles para todos.' },
};

// ───────────────────────── Entidades ─────────────────────────

export interface Member {
  id: number;
  name: string;
  emoji: string;
  color: string;
}

export interface MemberPublic extends Member {
  hasPin: boolean;
}

export interface MemberAdmin extends MemberPublic {
  sortOrder: number;
}

export interface Category {
  id: number;
  title: string;
  description: string;
  emoji: string;
  mode: CategoryMode;
  phase: CategoryPhase;
  optionKind: OptionKind;
  membersCanNominate: boolean;
  maxNominations: number;
  maxVotes: number;
  allowSelfVote: boolean;
  allowComments: boolean;
  sortOrder: number;
  createdAt: string;
}

export type CategoryInput = Omit<Category, 'id' | 'createdAt'>;

export interface CategoryWithStatus extends Category {
  myVotes: number;
  myNominations: number;
  optionCount: number;
  eligibleCount: number;
}

export interface OptionItem {
  id: number;
  categoryId: number;
  label: string;
  description: string;
  imageUrl: string | null;
  memberId: number | null;
  memberEmoji: string | null;
  memberColor: string | null;
  createdBy: number | null;
  nominationCount: number;
  reasons: string[];
}

export interface VoteRow {
  optionId: number;
  memberId: number;
  value: number;
}

export interface ResultRow {
  option: OptionItem;
  score: number;
  display: string;
  voters: number;
  rank: number;
}

export interface CommentItem {
  id: number;
  categoryId: number;
  optionId: number | null;
  memberId: number;
  memberName: string;
  memberEmoji: string;
  memberColor: string;
  body: string;
  createdAt: string;
}

export interface MusicEntry {
  memberId: number;
  minutes: number | null;
  topArtists: string[];
  topSongs: string[];
  topGenre: string;
  note: string;
  updatedAt: string;
}

export interface MusicEntryWithMember extends MusicEntry {
  name: string;
  emoji: string;
  color: string;
}

// ───────────────────────── Fiesta y juegos ─────────────────────────

export type CategoryStep = 'intro' | 'nominees' | 'results';

export type PartyScreen =
  | { type: 'welcome' }
  | { type: 'category'; categoryId: number; step: CategoryStep }
  | { type: 'round'; roundId: number }
  | { type: 'music'; memberId: number }
  | { type: 'family' }
  | { type: 'leaderboard' };

export interface AppState {
  partyUnlocked: boolean;
  partyAt: string | null;
  screen: PartyScreen;
  updatedAt: string;
}

export interface RoundChoice {
  id: number;
  label: string;
  emoji?: string | null;
  color?: string | null;
  imageUrl?: string | null;
}

export interface GameRound {
  id: number;
  kind: RoundKind;
  prompt: string;
  /** Datos extra para la pantalla grande (nunca se envían a los celulares). */
  detail: Record<string, unknown>;
  choices: RoundChoice[];
  correctChoice: number | null;
  excludedMemberId: number | null;
  status: RoundStatus;
  points: number;
  createdAt: string;
}

export interface GameRoundWithCount extends GameRound {
  answerCount: number;
}

export interface LeaderboardRow {
  id: number;
  name: string;
  emoji: string;
  color: string;
  points: number;
  correct: number;
}

export interface FamilyStats {
  totals: { votes: number; nominations: number; comments: number; minutes: number; musicCount: number };
  topListeners: { id: number; name: string; emoji: string; color: string; minutes: number }[];
  topCommenters: { id: number; name: string; emoji: string; color: string; n: number }[];
  topVoters: { id: number; name: string; emoji: string; color: string; n: number }[];
  topArtists: { label: string; n: number }[];
  topGenres: { label: string; n: number }[];
}

// ───────────────────────── Respuestas de la API ─────────────────────────

export interface HomeData {
  me: Member;
  party: { unlocked: boolean; partyAt: string | null };
  categories: CategoryWithStatus[];
  musicDone: boolean;
}

export interface CategoryDetail {
  me: Member;
  category: Category;
  options: OptionItem[];
  myVotes: VoteRow[];
  myNominations: number[];
  results: ResultRow[] | null;
  voters: number | null;
}

export interface PhoneRound {
  id: number;
  prompt: string;
  choices: RoundChoice[];
  status: RoundStatus;
  points: number;
  myChoice: number | null;
  correctChoice: number | null;
  excluded: boolean;
}

export type PartyPhoneData =
  | { unlocked: false; partyAt: string | null }
  | {
      unlocked: true;
      partyAt: string | null;
      screen: PartyScreen;
      title: string | null;
      round: PhoneRound | null;
      topResults: { rank: number; label: string; display: string }[] | null;
      me: { points: number; position: number; total: number };
      revealed: { id: number; title: string; emoji: string }[];
    };

export type ScreenView =
  | { type: 'welcome' }
  | {
      type: 'category';
      step: CategoryStep;
      category: Category;
      options: OptionItem[];
      results: ResultRow[];
      voters: number;
      comments: CommentItem[];
    }
  | { type: 'round'; round: GameRound; answeredMemberIds: number[]; counts: Record<string, number>; eligible: number }
  | { type: 'music'; entry: MusicEntryWithMember | null }
  | { type: 'family'; stats: FamilyStats }
  | { type: 'leaderboard'; rows: LeaderboardRow[] }
  | { type: 'missing'; message: string };

export interface ScreenData {
  state: AppState;
  members: MemberPublic[];
  view: ScreenView;
}

export interface AdminCategorySummary {
  id: number;
  title: string;
  emoji: string;
  mode: CategoryMode;
  phase: CategoryPhase;
  optionCount: number;
  voters: number;
  nominators: number;
  missingVoters: string[];
  missingNominators: string[];
}

export interface AdminOverview {
  state: AppState;
  memberCount: number;
  categories: AdminCategorySummary[];
  music: { done: number; missing: string[] };
  noPin: string[];
}

export interface AdminCategoryDetail {
  category: Category;
  options: OptionItem[];
  results: ResultRow[];
  voters: number;
  comments: CommentItem[];
}

// ───────────────────────── Reglas compartidas ─────────────────────────

/** ¿Puede este integrante votar por esta opción? (regla de "no votar por uno mismo") */
export function canVoteFor(category: Pick<Category, 'allowSelfVote'>, option: Pick<OptionItem, 'memberId'>, meId: number) {
  return category.allowSelfVote || option.memberId !== meId;
}
