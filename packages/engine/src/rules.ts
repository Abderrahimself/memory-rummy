import { DECK_SIZE } from './cards';

/** Table settings that can vary between games. Defaults match the v1.1 rules. */
export interface Rules {
  /** Cards dealt to each player at the start of a round. */
  handSize: number;
  /** How many of their dealt cards each player looks at before play starts. */
  peekCount: number;
  /** The game ends when a player's total reaches this score. */
  targetScore: number;
  /** Number of 54-card decks shuffled together. */
  deckCount: number;
}

export const DEFAULT_RULES: Rules = {
  handSize: 4,
  peekCount: 2,
  targetScore: 100,
  deckCount: 1,
};

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

/** Returns a description of what is wrong with this setup, or null if it is valid. */
export function validateSetup(rules: Rules, playerCount: number): string | null {
  const ints: (keyof Rules)[] = ['handSize', 'peekCount', 'targetScore', 'deckCount'];
  for (const key of ints) {
    if (!Number.isInteger(rules[key])) return `${key} must be a whole number.`;
  }
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) {
    return `A game needs ${MIN_PLAYERS} to ${MAX_PLAYERS} players.`;
  }
  if (rules.handSize < 1) return 'handSize must be at least 1.';
  if (rules.peekCount < 0 || rules.peekCount > rules.handSize) {
    return 'peekCount must be between 0 and handSize.';
  }
  if (rules.targetScore < 1) return 'targetScore must be at least 1.';
  if (rules.deckCount < 1) return 'deckCount must be at least 1.';
  // Deal every hand, flip the starting card, and leave at least one card to draw.
  const needed = playerCount * rules.handSize + 2;
  if (needed > rules.deckCount * DECK_SIZE) {
    return `${playerCount} players with ${rules.handSize} cards each need more than ${rules.deckCount} deck(s).`;
  }
  return null;
}
