import type { MediaItem, MediaKind } from './media';

// ───────────────────────── Catálogos ─────────────────────────

export const CATEGORY_MODES = ['vote', 'ranking', 'swipe', 'rating'] as const;
export type CategoryMode = (typeof CATEGORY_MODES)[number];

export const CATEGORY_PHASES = ['draft', 'nominating', 'voting', 'closed', 'revealed'] as const;
export type CategoryPhase = (typeof CATEGORY_PHASES)[number];

export const CATEGORY_SECTIONS = ['awards', 'family'] as const;
export type CategorySection = (typeof CATEGORY_SECTIONS)[number];

export const SECTION_INFO: Record<CategorySection, { label: string; emoji: string; help: string }> = {
  awards: { label: 'Premios', emoji: '🏆', help: 'Se nominan personas o cosas (canciones, series, momentos…) y luego se vota.' },
  family: { label: '¿Quién es más probable que…?', emoji: '🤔', help: 'Toda la familia es candidata: cada uno elige a una persona.' },
};

export const QUESTION_KINDS = ['number', 'text', 'choice', 'photo', 'date', 'song'] as const;
export type QuestionKind = (typeof QUESTION_KINDS)[number];
export const QUESTION_PHASES = ['draft', 'open', 'closed', 'revealed'] as const;
export type QuestionPhase = (typeof QUESTION_PHASES)[number];

export const QUESTION_KIND_INFO: Record<QuestionKind, { label: string; help: string }> = {
  number: { label: 'Número', help: 'Ej: ¿cuántas fiestas? Permite apostar quién tiene el número más alto.' },
  text: { label: 'Texto', help: 'Respuesta libre. En la fiesta: "¿de quién es esta respuesta?"' },
  choice: { label: 'Opciones', help: 'Elegir entre opciones que defines tú.' },
  photo: { label: 'Foto', help: 'Cada uno sube una foto. En la fiesta: muro de fotos y "¿de quién es?"' },
  date: { label: 'Fecha', help: 'Ej: cumpleaños. Se muestra como "14 de marzo".' },
  song: { label: 'Canción', help: 'Se busca en Deezer: queda con carátula y en la fiesta suena un pedacito.' },
};

/** Secciones de "Yo del 2026". */
export const QUESTION_SECTIONS = ['basic', 'year', 'fun'] as const;
export type QuestionSection = (typeof QUESTION_SECTIONS)[number];
export const QUESTION_SECTION_INFO: Record<QuestionSection, { label: string; help: string }> = {
  basic: { label: 'Yo', help: 'Datos tuyos (dónde naciste, cumpleaños…). Sirven de pistas para “Adivina quién es”.' },
  year: { label: 'Mis números · mi año', help: 'Lo que marcó tu 2026. Se muestra en “Mis números del 2026”.' },
  fun: { label: 'Mis números · entretenido', help: 'Cuántas fiestas, éxitos y cosas no tan lindas. Se muestra en “Mis números del 2026”.' },
};

export const QUESTION_PHASE_INFO: Record<QuestionPhase, { label: string }> = {
  draft: { label: 'Borrador' },
  open: { label: 'Abierta' },
  closed: { label: 'Cerrada' },
  revealed: { label: 'Revelada' },
};

export const OPTION_KINDS = ['member', 'text'] as const;
export type OptionKind = (typeof OPTION_KINDS)[number];

export const ROUND_STATUSES = ['queued', 'open', 'closed', 'revealed'] as const;
export type RoundStatus = (typeof ROUND_STATUSES)[number];

export const ROUND_KINDS = ['music', 'predict', 'custom', 'ai'] as const;
export type RoundKind = (typeof ROUND_KINDS)[number];

export const MODE_INFO: Record<CategoryMode, { label: string; emoji: string; help: string }> = {
  vote: { label: 'Votación', emoji: '🗳️', help: 'Elige tu favorito (o tus favoritos).' },
  ranking: { label: 'Ranking', emoji: '📊', help: 'Ordena las opciones de mejor a peor.' },
  swipe: { label: 'Tinder', emoji: '🔥', help: 'Derecha si te gustó, izquierda si no.' },
  rating: { label: 'Estrellas', emoji: '⭐', help: 'Ponle de 1 a 5 estrellas a cada opción.' },
};

/**
 * Solo hay dos etapas y cambian solas al liberar la fiesta:
 * - Pre-fiesta: se nomina (en categorías de cosas), se vota y se apuesta en todo.
 * - Post-fiesta: todo cerrado; los resultados se van revelando en la pantalla de la fiesta.
 * (En la BD, phase = 'revealed' marca lo que ya se mostró en la fiesta.)
 */
export type Stage = 'pre' | 'post';
export const stageOf = (partyUnlocked: boolean): Stage => (partyUnlocked ? 'post' : 'pre');
export const STAGE_INFO: Record<Stage, { label: string; help: string }> = {
  pre: { label: 'Pre-fiesta', help: 'Abierta: se puede nominar, votar y apostar.' },
  post: { label: 'Post-fiesta', help: 'Cerrada: los resultados se revelan en la fiesta.' },
};
/** En las categorías de integrantes toda la familia es candidata; solo se nomina en las de cosas. */
export const canNominate = (c: { optionKind: OptionKind }) => c.optionKind === 'text';

// ───────────────────────── Entidades ─────────────────────────

export interface Member {
  id: number;
  name: string;
  emoji: string;
  color: string;
  /** Foto de perfil (/api/images/…). Si no hay, se muestra el emoji. */
  photoUrl: string | null;
}

export interface MemberPublic extends Member {
  hasPin: boolean;
}

export interface MemberAdmin extends MemberPublic {
  sortOrder: number;
  photoCount: number;
}

export interface MemberPhotoItem {
  id: number;
  memberId: number;
  url: string;
  createdAt: string;
}

/** Ficha completa de un integrante para editarla desde el admin. */
export interface AdminMemberDetail {
  member: MemberAdmin;
  photos: MemberPhotoItem[];
  maxPhotos: number;
  questions: (ProfileQuestion & { answer: ProfileAnswer | null })[];
  music: {
    minutes: number | null;
    topArtists: string[];
    topSongs: string[];
    topGenre: string;
    note: string;
  } | null;
}

export interface Category {
  id: number;
  title: string;
  description: string;
  emoji: string;
  section: CategorySection;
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
  /** evento de PRUEBA (se borra después; los integrantes no lo ven) */
  isDemo?: boolean;
  /** cuándo se reveló en la fiesta */
  revealedAt?: string | null;
  /** nominaciones desde una búsqueda (películas, series, juegos…); null = nombre y foto */
  mediaKind?: MediaKind | null;
}

export type CategoryInput = Omit<Category, 'id' | 'createdAt'>;

export interface CategoryWithStatus extends Category {
  myVotes: number;
  myNominations: number;
  optionCount: number;
  eligibleCount: number;
  myBet: number | null;
  /** Foto de un candidato para la portada de la tarjeta (null si nadie tiene foto). */
  coverUrl: string | null;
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
  memberPhoto: string | null;
  createdBy: number | null;
  nominationCount: number;
  reasons: string[];
  /** ficha de la API (película, serie, juego…) */
  media?: MediaItem | null;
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
  memberPhoto: string | null;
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
  artistsMedia?: (MediaItem | null)[];
  songsMedia?: (MediaItem | null)[];
}

export interface MusicEntryWithMember extends MusicEntry {
  name: string;
  emoji: string;
  color: string;
  photoUrl: string | null;
}

// ───────────────────────── Fiesta y juegos ─────────────────────────

export type CategoryStep = 'intro' | 'nominees' | 'results';

export type PartyScreen =
  | { type: 'welcome' }
  | { type: 'category'; categoryId: number; step: CategoryStep }
  | { type: 'round'; roundId: number }
  | { type: 'music'; memberId: number }
  | { type: 'family' }
  | { type: 'leaderboard' }
  | { type: 'lobby' }
  | { type: 'question'; questionId: number; step: 'intro' | 'results' }
  | { type: 'picker'; style: PickerStyle; items: PickItem[]; chosen: number; startedAt: string }
  | { type: 'final'; step?: FinalStep }
  | { type: 'preparing' }
  | { type: 'game'; gameId: number }
  /** "Trofeo completado": muestra trofeos recién ganados. then = qué viene después en el modo automático */
  | { type: 'trophy'; keys: string[]; then: 'next' | 'leaderboard' }
  /** Presentación inicial de la fiesta (diapositivas) */
  | { type: 'intro'; slide: number }
  /** Dedicatoria a Kitty (collage de fotos) */
  | { type: 'kitty' }
  /** De vuelta a la fiesta tras el momento emotivo */
  | { type: 'back' }
  | { type: 'progress' }
  /** Anuncio antes de cada juego: "JUEGO CLAUDITO" (al dar Siguiente empieza el juego) */
  | { type: 'claudito'; game: ClauditoGame; n?: number }
  /** Nuestro 2026 como diapositivas: step -1 = portada, 0..n-1 = cada día, n = el año completo */
  | { type: 'timeline'; step?: number; startedAt?: string };

export type PickerStyle = 'wheel' | 'slot';

export interface PickItem {
  kind: 'category' | 'question';
  id: number;
  title: string;
  emoji: string;
}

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
  /** orden en la cola (los juegos que armó Claude) */
  sortOrder?: number;
}

export interface GameRoundWithCount extends GameRound {
  answerCount: number;
}

export interface LeaderboardRow {
  id: number;
  name: string;
  emoji: string;
  color: string;
  photoUrl: string | null;
  points: number;
  correct: number;
}

export interface FamilyStats {
  /** comments = total de apuestas (el nombre quedó por compatibilidad) */
  totals: { votes: number; nominations: number; comments: number; minutes: number; musicCount: number };
  topListeners: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; minutes: number }[];
  topCommenters: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; n: number }[];
  topVoters: { id: number; name: string; emoji: string; color: string; photoUrl: string | null; n: number }[];
  topArtists: { label: string; n: number }[];
  topGenres: { label: string; n: number }[];
}

// ───────────────────────── Respuestas de la API ─────────────────────────

export interface HomeData {
  me: Member;
  party: { unlocked: boolean; partyAt: string | null };
  /** % de cosas hechas (votos, perfil, música, foto). Lo mantiene al día la base. */
  completion: number;
  betsLocked: boolean;
  /** fotos para las portadas del inicio (se elige una al azar en el celular) */
  covers: { family: string[]; numbers: string[]; mine: string[]; timeline: string[] };
}

/** Una cosa pendiente, elegida al azar, para el inicio. */
export interface Recommendation {
  kind: 'vote' | 'question' | 'music' | 'photo' | 'bet';
  title: string;
  subtitle: string;
  href: string;
  /** para votar/apostar: la categoría (se muestra con su tarjeta) */
  categoryId?: number;
  coverUrl?: string | null;
  /** lo que falta en esa categoría (votar, apostar o ambas): una sola tarjeta con sus etiquetas */
  actions?: ('vote' | 'bet')[];
}

export interface CategoryDetail {
  me: Member;
  category: Category;
  options: OptionItem[];
  myVotes: VoteRow[];
  myNominations: number[];
  results: ResultRow[] | null;
  voters: number | null;
  myBet: number | null;
  betsLocked: boolean;
  /** opciones que otros agregaron desde la última vez que el integrante abrió este premio */
  newOptionIds?: number[];
  reactions?: OptionReactions;
}

/** Super like (2 por persona) y caca (ilimitadas) en las nominaciones. */
export type OptionReactionKind = 'super' | 'poop';
export interface OptionReactions {
  counts: Record<number, { super: number; poop: number }>;
  mine: Record<number, OptionReactionKind>;
  superLeft: number;
}

/** Panel "Novedades" del inicio. */
export interface NewsData {
  categories: { categoryId: number; title: string; cover: string | null; isNew: boolean; newOptions: number; voted: boolean }[];
  /** momentos nuevos de otros en Nuestro 2026 */
  timeline: number;
}

export interface PhoneRound {
  id: number;
  kind: RoundKind;
  /** 'number': se responde escribiendo un número; 'choice': eligiendo una opción */
  answerType: 'choice' | 'number';
  explanation: string | null;
  aiName: string | null;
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
      final: FinalRow | null;
      game: PhoneGame | null;
      /** logro que conseguí justo ahora (con lo que está en pantalla) */
      achievement: AchievementView | null;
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
      reveal: RevealInfo | null;
      /** logros que se consiguieron justo con esta revelación */
      achievements: AchievementView[];
    }
  | {
      type: 'question';
      step: 'intro' | 'results';
      question: ProfileQuestion;
      rows: QuestionRow[];
      reveal: RevealInfo | null;
      achievements: AchievementView[];
    }
  | { type: 'lobby'; participants: Participant[] }
  | { type: 'final'; rows: FinalRow[]; awards: FinalAward[]; step: FinalStep }
  | { type: 'preparing'; aiName: string }
  | { type: 'picker'; screen: Extract<PartyScreen, { type: 'picker' }> }
  | {
      type: 'round';
      round: GameRound;
      answeredMemberIds: number[];
      counts: Record<string, number>;
      eligible: number;
      /** solo en sorpresas de Claude */
      surprise: SurpriseResult | null;
    }
  | { type: 'music'; entry: MusicEntryWithMember | null }
  | { type: 'family'; stats: FamilyStats }
  | { type: 'leaderboard'; rows: ScoreRow[] }
  | { type: 'game'; game: GameTvView }
  | { type: 'trophy'; list: AchievementView[] }
  | { type: 'intro'; slide: number; photos: string[] }
  | { type: 'timeline'; step: number; events: TimelineTvEvent[]; yearPhrase: string }
  | { type: 'kitty'; photos: string[]; title: string; text: string }
  | { type: 'back'; title: string; text: string }
  | { type: 'progress'; rows: ProgressRow[]; tie: boolean }
  | { type: 'claudito'; game: ClauditoGame; photo: string | null }
  | { type: 'missing'; message: string };

export interface ScreenData {
  state: AppState;
  members: MemberPublic[];
  view: ScreenView;
  /** celulares conectados ahora (vistos en los últimos ~75 s) */
  participants: number;
  /** categorías + preguntas que faltan por revelar (0 = se puede terminar la fiesta) */
  pendingCount: number;
}

export interface Participant {
  memberId: number;
  online: boolean;
}

/** Fila de la tabla final (estilo Mario Party). */
export interface FinalRow {
  id: number;
  name: string;
  emoji: string;
  color: string;
  photoUrl: string | null;
  /** categorías que ganó */
  wins: number;
  betsWon: number;
  betsLost: number;
  /** nominaciones suyas que terminaron ganando */
  nominationsWon: number;
  /** veces que votó por el ganador */
  votesWithWinner: number;
  /** puntos de rondas de juego */
  games: number;
  /** sorpresas de Claude acertadas */
  surprises: number;
  /** cosas que nominó (en categorías de cosas) */
  nominations: number;
  /** votos que recibió como candidato (en lo revelado) */
  votesReceived: number;
  /** trofeos conseguidos */
  trophies: number;
  /** super likes / cacas que recibieron las cosas que nominó */
  superLikes: number;
  poops: number;
  total: number;
  rank: number;
}

/** Qué juego se viene (para el anuncio JUEGO CLAUDITO). */
export type ClauditoGame = 'guess_who' | 'conclusion' | 'who_said' | 'most_likely' | 'number';

/** Pantalla "¿Quién usó más la app?": ordenado de menor a mayor progreso. */
export interface ProgressRow {
  member: Member;
  /** % de acciones completadas (votar, apostar, datos personales) */
  completion: number;
  comments: number;
  nominations: number;
  /** ganó (o empató) el progreso */
  winner: boolean;
  /** estaba empatado en el primer lugar de progreso (se desempata con comentarios + nominaciones) */
  tied: boolean;
}

/** Final: show (carrera → Oscars → ganador) → logros (2 filas de 4) → tabla completa. */
export type FinalStep = 'show' | 'awards' | 'table';

export interface FinalAward {
  key: string;
  emoji: string;
  title: string;
  description: string;
  memberIds: number[];
  value: number;
  /** "apuestas ganadas", "puntos"… */
  unit: string;
}

/** Ganadores y apostadores que acertaron, para mostrar después de revelar un resultado. */
export interface RevealInfo {
  winners: Member[];
  correctBettors: Member[];
  betCount: number;
  points: { win: number; bet: number };
}

export interface ScoreRow {
  id: number;
  name: string;
  emoji: string;
  color: string;
  photoUrl: string | null;
  total: number;
  bets: number;
  wins: number;
  games: number;
  surprises: number;
}

export interface ProfileQuestion {
  id: number;
  prompt: string;
  kind: QuestionKind;
  unit: string;
  choices: string[];
  phase: QuestionPhase;
  sortOrder: number;
  section: QuestionSection;
  /** cómo se muestra como pista en "Adivina quién es" ({} = respuesta); vacío = no es pista */
  clue: string;
  /** si se revela como ronda en la fiesta */
  inParty: boolean;
  /** pregunta de PRUEBA (se borra después; los integrantes no la ven) */
  isDemo?: boolean;
  revealedAt?: string | null;
  createdAt: string;
}

export type ProfileQuestionInput = Omit<ProfileQuestion, 'id' | 'createdAt'>;

export interface ProfileAnswer {
  questionId: number;
  memberId: number;
  valueNum: number | null;
  valueText: string;
  valueMedia?: MediaItem | null;
}

export interface QuestionRow {
  member: Member;
  valueNum: number | null;
  valueText: string;
  valueMedia?: MediaItem | null;
  rank: number;
}

export interface ProfileItem extends ProfileQuestion {
  myAnswer: ProfileAnswer | null;
  myBet: number | null;
}

export interface ProfileData {
  me: Member;
  questions: ProfileItem[];
  members: MemberPublic[];
  musicDone: boolean;
  betsLocked: boolean;
}

export interface AdminQuestion extends ProfileQuestion {
  answerCount: number;
  betCount: number;
}

export interface FamilyDeckItem {
  category: Category;
  /** id de la opción de cada integrante en esta categoría */
  optionByMember: Record<string, number>;
  myVote: number | null;
  myBet: number | null;
}

export interface FamilyDeckData {
  me: Member;
  items: FamilyDeckItem[];
  members: MemberPublic[];
  betsLocked: boolean;
}

export interface AdminCategorySummary {
  id: number;
  title: string;
  emoji: string;
  mode: CategoryMode;
  phase: CategoryPhase;
  optionKind: OptionKind;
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
  images: { count: number; megabytes: number };
  ai: { enabled: boolean; hasKey: boolean; queued: number };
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

/** URL pública de una imagen subida por la app a Supabase Storage (bucket "images"). */
export const isOwnImageUrl = (url: string | null | undefined) =>
  !!url && /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/images\/[A-Za-z0-9_\/-]+\.(webp|jpg|png)$/.test(url);

// ───────────────────────── Sorpresas de Claude ─────────────────────────

/** Datos extra de una ronda de tipo 'ai' (guardados en detail). */
export interface SurpriseDetail {
  answerType: 'choice' | 'number';
  /** respuesta correcta si es numérica */
  correctNumber?: number;
  /** cómo se llegó a la respuesta (se muestra al revelar) */
  explanation: string;
  unit?: string;
  /** tipo de juego: conclusión de Claude o "¿Quién dijo esto?" */
  style?: SurpriseStyle;
  /** "¿Quién dijo esto?": a qué pregunta respondió */
  context?: string;
}

export type SurpriseStyle = 'conclusion' | 'who_said' | 'most_likely';

/** "Adivina quién es" preparado por Claude: a quién y qué pistas (de la más difícil a la más fácil). */
export interface GuessWhoPlan {
  /** posición en el orden de juegos que armó Claude */
  order: number;
  targetId: number;
  clues: string[];
}

export interface SurpriseResult {
  aiName: string;
  answerType: 'choice' | 'number';
  style: SurpriseStyle | null;
  context: string;
  correctNumber: number | null;
  explanation: string;
  unit: string;
  /** quienes ganan el punto (en números: los más cercanos) */
  winners: Member[];
  guesses: { member: Member; value: number; diff: number }[];
}

export interface AiSettings {
  enabled: boolean;
  aiName: string;
  prompt: string;
  count: number;
  everyMin: number;
  everyMax: number;
  model: string;
}

export interface AiAdminData {
  settings: AiSettings;
  defaultPrompt: string;
  hasKey: boolean;
  queued: GameRound[];
  /** "Adivina quién es" preparados por Claude (en cola) */
  guessWho: (GuessWhoPlan & { target: Member | null })[];
  revealedCount: number;
  nextAt: number | null;
}

// ───────────────────────── Juegos de la fiesta ─────────────────────────

/** Tipos de juego. Para agregar uno: súmalo aquí, define su vista y créalo en apps/web/lib/games. */
export const GAME_KINDS = ['guess_who'] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export interface GameInfo {
  kind: GameKind;
  name: string;
  description: string;
  /** ¿Se cumplen las condiciones para jugarlo? */
  available: boolean;
  /** Por qué sí o por qué no (ej: "Faltan 2 personas con 6 datos") */
  reason: string;
}

export interface GameSummary {
  id: number;
  kind: GameKind;
  status: 'playing' | 'finished';
  title: string;
  winner: Member | null;
  createdAt: string;
}

/** Datos para el admin mientras se juega (incluye la respuesta). */
export interface GameControl {
  id: number;
  kind: GameKind;
  status: 'playing' | 'finished';
  /** Acciones disponibles ahora mismo (botones del admin) */
  actions: { key: string; label: string; primary?: boolean }[];
  info: string;
  answer: string | null;
}

// Adivina quién es
export interface GuessWhoTv {
  kind: 'guess_who';
  gameId: number;
  status: 'playing' | 'finished';
  /** solo las pistas ya mostradas */
  clues: string[];
  totalClues: number;
  /** quienes ya usaron su intento (todos fallaron mientras se juega) */
  failed: Member[];
  /** cuántos pueden intentar (conectados, sin contar a la persona de las pistas) */
  eligible: number;
  target: Member | null;
  winner: Member | null;
  /** en qué pista adivinó */
  winnerClue: number | null;
}

export interface GuessWhoPhone {
  kind: 'guess_who';
  gameId: number;
  status: 'playing' | 'finished';
  clues: string[];
  totalClues: number;
  /** las pistas son sobre mí */
  isTarget: boolean;
  myGuess: number | null;
  myGuessCorrect: boolean | null;
  candidates: Member[];
  target: Member | null;
  winner: Member | null;
}

export type GameTvView = GuessWhoTv;
export type PhoneGame = GuessWhoPhone;


// ───────────────────────── Logros ─────────────────────────

export interface AchievementView {
  key: string;
  icon: string;
  title: string;
  description: string;
  members: Member[];
}

// ───────────────────────── Línea del año ─────────────────────────

export interface TimelineEvent {
  id: number;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  photoUrl: string;
  likes: number;
  likedByMe: boolean;
  comments: number;
  author: Member | null;
  /** lo creé yo (puedo editarlo o borrarlo) */
  mine: boolean;
}

export interface TimelineCommentItem {
  id: number;
  text: string;
  createdAt: string;
  author: Member | null;
  mine: boolean;
}

export interface TimelineTvEvent {
  id: number;
  title: string;
  date: string;
  photoUrl: string;
  author: Member | null;
  likes: number;
  likers: Member[];
  comments: { author: Member | null; text: string }[];
}

/** Idea de momento para Nuestro 2026 (fechas típicas de Chile y el cumpleaños). */
export interface TimelineIdea {
  key: string;
  emoji: string;
  /** "¿Qué hiciste este 18?" */
  prompt: string;
  /** fecha sugerida (YYYY-MM-DD, del 2026) */
  date: string;
  /** título preliminar del momento ("Halloween de Alonso") */
  example: string;
}

/** Progreso de un integrante (lista del admin). */
export interface MemberProgress {
  memberId: number;
  completion: number;
  voted: number;
  votable: number;
  bets: number;
  bettable: number;
  answered: number;
  questions: number;
}
