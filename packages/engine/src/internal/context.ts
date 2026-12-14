import type { Card, CardId } from '../cards';
import { shuffleInPlace } from '../rng';
import type { ErrorCode, GameEvent, GameState, PlayerState } from '../types';

/** Thrown by rule handlers when an action is not allowed; turned into an error result. */
export class RuleViolation extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export function fail(code: ErrorCode, message: string): never {
  throw new RuleViolation(code, message);
}

/** A mutable working copy of the state plus the events produced while changing it. */
export interface Ctx {
  state: GameState;
  events: GameEvent[];
}

export function emit(ctx: Ctx, event: GameEvent): void {
  ctx.events.push(event);
}

export function playerAt(ctx: Ctx, index: number): PlayerState {
  const p = ctx.state.players[index];
  if (!p) throw new Error(`No player at seat ${index}`);
  return p;
}

export function currentPlayer(ctx: Ctx): PlayerState {
  return playerAt(ctx, ctx.state.turn);
}

export function topCard(state: GameState): Card | undefined {
  return state.discard[state.discard.length - 1];
}

/** Finds who holds a card and where. */
export function locateCard(
  state: GameState,
  cardId: CardId,
): { player: PlayerState; index: number; card: Card } | null {
  for (const player of state.players) {
    const index = player.hand.findIndex((c) => c.id === cardId);
    const card = player.hand[index];
    if (card) return { player, index, card };
  }
  return null;
}

/** Resolves card ids to cards in one player's hand; rejects duplicates and foreign cards. */
export function ownCards(player: PlayerState, cardIds: readonly CardId[]): Card[] {
  if (cardIds.length === 0) fail('INVALID_CARD', 'Choose at least one card.');
  if (new Set(cardIds).size !== cardIds.length) fail('INVALID_CARD', 'A card was chosen twice.');
  return cardIds.map((id) => {
    const card = player.hand.find((c) => c.id === id);
    if (!card) fail('INVALID_CARD', 'That card is not in your hand.');
    return card;
  });
}

export function addId(list: CardId[], id: CardId): void {
  if (!list.includes(id)) list.push(id);
}

export function removeId(list: CardId[], id: CardId): void {
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1);
}

/** Removes a card from its holder's hand (if any) and from everyone's knowledge. */
export function takeOutOfPlay(state: GameState, card: Card): void {
  for (const p of state.players) {
    const i = p.hand.indexOf(card);
    if (i >= 0) p.hand.splice(i, 1);
    removeId(p.known, card.id);
    removeId(p.spied, card.id);
  }
}

/**
 * Draws the top card of the draw pile. If it is empty, the discard pile (except
 * its top card) is shuffled into a new draw pile with fresh card ids, so nobody
 * can track the reshuffled cards. Returns null if there is nothing to draw.
 */
export function drawFromPile(ctx: Ctx): Card | null {
  const s = ctx.state;
  if (s.drawPile.length === 0) {
    if (s.discard.length <= 1) return null;
    const top = s.discard.pop() as Card;
    const rest = shuffleInPlace(s, s.discard);
    for (const card of rest) card.id = s.nextCardId++;
    s.drawPile = rest;
    s.discard = [top];
    emit(ctx, { type: 'drawPileReshuffled', count: rest.length });
  }
  return s.drawPile.pop() ?? null;
}
