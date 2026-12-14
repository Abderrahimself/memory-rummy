export const SUITS = ['S', 'H', 'D', 'C'] as const;
export type Suit = (typeof SUITS)[number];

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
/** A standard rank, or 'JK' for a Joker. */
export type Rank = (typeof RANKS)[number] | 'JK';

/**
 * Opaque card identity. Ids are assigned after shuffling (and re-assigned when the
 * discard pile is reshuffled), so an id never reveals which face the card has.
 */
export type CardId = number;

export interface CardFace {
  rank: Rank;
  /** null for Jokers. */
  suit: Suit | null;
}

export interface Card extends CardFace {
  id: CardId;
}

/** Number of cards in one deck: 52 + 2 Jokers. */
export const DECK_SIZE = 54;

export const SUIT_SYMBOLS: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

export type EffectType = 'peek' | 'spy' | 'swap' | 'gift';

/** Ranks that trigger an effect when played to the discard pile. */
export const EFFECT_BY_RANK: Partial<Record<Rank, EffectType>> = {
  '7': 'peek',
  '10': 'spy',
  J: 'swap',
  JK: 'gift',
};

export function effectOf(rank: Rank): EffectType | null {
  return EFFECT_BY_RANK[rank] ?? null;
}

/** Point value of a card at the end of a round. */
export function cardValue(card: CardFace): number {
  switch (card.rank) {
    case 'JK':
      return 20;
    case 'K':
      return card.suit === 'H' ? 0 : 10;
    case 'A':
      return 1;
    case 'J':
    case 'Q':
      return 10;
    default:
      return Number(card.rank);
  }
}

/** Short human-readable label, e.g. "10♥" or "Joker". */
export function cardLabel(card: CardFace): string {
  return card.rank === 'JK' || card.suit === null ? 'Joker' : card.rank + SUIT_SYMBOLS[card.suit];
}

export function isRed(card: CardFace): boolean {
  return card.suit === 'H' || card.suit === 'D';
}

/** All faces of `deckCount` full decks, in a fixed (unshuffled) order. */
export function deckFaces(deckCount: number): CardFace[] {
  const faces: CardFace[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const suit of SUITS) for (const rank of RANKS) faces.push({ rank, suit });
    faces.push({ rank: 'JK', suit: null }, { rank: 'JK', suit: null });
  }
  return faces;
}
