import type { GameGuess, PartyGame } from '@fw/db';
import type { GameControl, GameKind, GameTvView, GuessWhoPlan, Member, PhoneGame } from '@fw/shared';

/** Lo que cualquier juego necesita saber de la fiesta en este momento. */
export interface GameContext {
  members: Member[];
  byId: Map<number, Member>;
  /** integrantes con el celular conectado a la sala */
  onlineIds: Set<number>;
}

/**
 * Cómo se define un juego de la fiesta. Para agregar uno nuevo:
 *  1. Suma su `kind` a GAME_KINDS y sus vistas (tele y celular) en packages/shared/src/types.ts.
 *  2. Crea un archivo en esta carpeta que exporte un GameDefinition.
 *  3. Regístralo en ./index.ts (GAMES).
 *  4. Dibuja sus pantallas en components/fiesta/games y app/(app)/jugar (GameView).
 */
export interface GameDefinition<S = Record<string, unknown>> {
  kind: GameKind;
  name: string;
  description: string;
  /** puntos para quien gana */
  points: number;
  /** ¿Se cumplen las condiciones para jugarlo? */
  availability(): Promise<{ available: boolean; reason: string }>;
  /** Prepara una partida nueva (el estado inicial). `plan`: lo que preparó Claude (si hay). */
  start(ctx: GameContext, opts?: { plan?: GuessWhoPlan }): Promise<S>;
  /** Título corto (para listas y el celular). */
  title(game: PartyGame<S>, ctx: GameContext): string;
  /** Botones y datos del admin (puede incluir la respuesta). */
  control(game: PartyGame<S>, guesses: GameGuess[], ctx: GameContext): Omit<GameControl, 'id' | 'kind' | 'status'>;
  /** Ejecuta un botón del admin (ej. "siguiente pista", "revelar"). */
  action(game: PartyGame<S>, key: string, guesses: GameGuess[], ctx: GameContext): Promise<void>;
  /** Un integrante responde desde su celular. */
  guess(game: PartyGame<S>, memberId: number, choice: number, guesses: GameGuess[]): Promise<{ correct: boolean }>;
  /** Lo que se ve en la tele. */
  tv(game: PartyGame<S>, guesses: GameGuess[], ctx: GameContext): GameTvView;
  /** Lo que ve cada celular (nunca la respuesta mientras se juega). */
  phone(game: PartyGame<S>, guesses: GameGuess[], memberId: number, ctx: GameContext): PhoneGame;
}
