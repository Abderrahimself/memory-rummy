import type { Card, CardId, EffectType } from './cards';
import type { Rules } from './rules';

export type PlayerId = string;

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Face-down cards in front of the player, in slot order. */
  hand: Card[];
  /** Ids of cards in this player's own hand that they have legitimately seen. */
  known: CardId[];
  /** Ids of opponents' cards this player has seen (Spy). */
  spied: CardId[];
  /** Cards looked at during the Look phase of this round. */
  lookedCount: number;
  /** Finished the Look phase. */
  ready: boolean;
  /** Running total across rounds. */
  score: number;
}

export type Phase = 'look' | 'play' | 'roundOver' | 'gameOver';
export type TurnStep = 'draw' | 'resolve';

export interface PendingEffect {
  playerId: PlayerId;
  type: EffectType;
  /** Stacked count: how many special cards were played together. */
  total: number;
  remaining: number;
  /** True when the effect came from the turn's Resolve step, so the turn ends afterwards. */
  endsTurn: boolean;
}

export interface RoundResultEntry {
  playerId: PlayerId;
  hand: Card[];
  points: number;
  total: number;
}

export interface RoundResult {
  round: number;
  winners: PlayerId[];
  entries: RoundResultEntry[];
}

export interface GameOver {
  /** Lowest total. Several players share the win on a tie. */
  winners: PlayerId[];
  /** Highest total. */
  losers: PlayerId[];
}

/**
 * The complete, authoritative game state. It is plain JSON (no classes, Sets or
 * Maps) so it can be cloned, stored and sent over the network.
 */
export interface GameState {
  rules: Rules;
  /** Seating order. Turns go up through this list. */
  players: PlayerState[];
  round: number;
  dealer: number;
  phase: Phase;
  /** Index into `players` of the player whose turn it is. */
  turn: number;
  step: TurnStep;
  /** The card the current player drew and has not resolved yet. */
  drawn: Card | null;
  /** Face-down draw pile; the last element is the top card. */
  drawPile: Card[];
  /** Face-up discard pile; the last element is the top card. */
  discard: Card[];
  effect: PendingEffect | null;
  lastResult: RoundResult | null;
  gameOver: GameOver | null;
  /** Seeded random generator state. */
  rng: number;
  nextCardId: CardId;
}

// ---------------------------------------------------------------------------
// Actions: what a player asks to do
// ---------------------------------------------------------------------------

export type Action =
  /** Look phase: look at one of your own dealt cards. */
  | { type: 'lookAt'; cardId: CardId }
  /** Look phase: done looking. Play starts when everyone is ready. */
  | { type: 'ready' }
  /** Turn step 1: draw from the draw pile. */
  | { type: 'draw' }
  /** Option A: keep the drawn card in place of a hand card, which goes to the pile. */
  | { type: 'swapDrawn'; cardId: CardId }
  /** Option B: put the drawn card and hand cards of the same rank on the pile. */
  | { type: 'matchDrawn'; cardIds: CardId[] }
  /** Option C: put the drawn card on the pile. */
  | { type: 'discardDrawn' }
  /** Any time: play cards matching the top card's rank. */
  | { type: 'slap'; cardIds: CardId[] }
  /** 7: look at one of your own cards. */
  | { type: 'peek'; cardId: CardId }
  /** 10: look at an opponent's card. */
  | { type: 'spy'; cardId: CardId }
  /** J: swap two cards held by different players. */
  | { type: 'swapCards'; cardIds: [CardId, CardId] }
  /** Joker: move a card to another player. */
  | { type: 'moveCard'; cardId: CardId; toPlayerId: PlayerId }
  /** Stop using the current effect (the rest is wasted). */
  | { type: 'endEffect' }
  /** Deal the next round after a round is over. */
  | { type: 'nextRound' };

export type ActionType = Action['type'];

// ---------------------------------------------------------------------------
// Events: what happened. Events only contain public information; private
// information (your own known cards, a drawn card) is only available through
// player views.
// ---------------------------------------------------------------------------

/** Where a card sat when an event happened. `index` is the 0-based hand slot. */
export interface CardPosition {
  playerId: PlayerId;
  cardId: CardId;
  index: number;
}

export type GameEvent =
  | { type: 'roundStarted'; round: number; starter: Card; firstPlayerId: PlayerId }
  | { type: 'playerLooked'; playerId: PlayerId; cardId: CardId }
  | { type: 'playerReady'; playerId: PlayerId }
  | { type: 'playStarted'; firstPlayerId: PlayerId }
  | { type: 'turnStarted'; playerId: PlayerId }
  | { type: 'cardDrawn'; playerId: PlayerId }
  | { type: 'drawPileEmpty'; playerId: PlayerId }
  | { type: 'drawPileReshuffled'; count: number }
  | { type: 'drawnSwapped'; playerId: PlayerId; index: number; discarded: Card }
  | { type: 'drawnMatched'; playerId: PlayerId; drawn: Card; cards: Card[] }
  | {
      type: 'matchFailed';
      playerId: PlayerId;
      drawn: Card;
      cards: Card[];
      penaltyCardId: CardId | null;
    }
  | { type: 'drawnDiscarded'; playerId: PlayerId; card: Card }
  | { type: 'slapped'; playerId: PlayerId; cards: Card[]; onto: Card }
  | {
      type: 'falseSlap';
      playerId: PlayerId;
      cards: Card[];
      onto: Card;
      penaltyCardId: CardId | null;
    }
  | { type: 'effectStarted'; playerId: PlayerId; effect: EffectType; count: number }
  | { type: 'peeked'; playerId: PlayerId; target: CardPosition }
  | { type: 'spied'; playerId: PlayerId; target: CardPosition }
  | { type: 'cardsSwapped'; playerId: PlayerId; a: CardPosition; b: CardPosition }
  | { type: 'cardMoved'; playerId: PlayerId; from: CardPosition; toPlayerId: PlayerId }
  | { type: 'effectEnded'; playerId: PlayerId; effect: EffectType }
  | { type: 'playerOut'; playerId: PlayerId }
  | { type: 'roundEnded'; result: RoundResult }
  | { type: 'gameEnded'; result: GameOver };

export type EventType = GameEvent['type'];

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export type ErrorCode =
  | 'UNKNOWN_PLAYER'
  | 'WRONG_PHASE'
  | 'NOT_YOUR_TURN'
  | 'WRONG_STEP'
  | 'EFFECT_PENDING'
  | 'NO_EFFECT'
  | 'INVALID_CARD'
  | 'INVALID_TARGET'
  | 'LIMIT_REACHED';

export interface RuleError {
  code: ErrorCode;
  message: string;
}

export type ActionResult =
  { ok: true; state: GameState; events: GameEvent[] } | { ok: false; error: RuleError };
