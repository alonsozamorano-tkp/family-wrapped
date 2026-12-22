import type { ReactNode } from 'react';
import type { Category, OptionItem, VoteRow } from '@fw/shared';

export interface ModeProps {
  category: Category;
  options: OptionItem[];
  myVotes: VoteRow[];
  meId: number;
  onSaved: () => void;
  /** Botón de apuesta para un candidato (lo pone la página; null si las apuestas están cerradas). */
  renderBet?: (option: OptionItem, small?: boolean) => ReactNode;
}
