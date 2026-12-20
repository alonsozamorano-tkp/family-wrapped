import type { Category, OptionItem, VoteRow } from '@fw/shared';

export interface ModeProps {
  category: Category;
  options: OptionItem[];
  myVotes: VoteRow[];
  meId: number;
  onSaved: () => void;
}
