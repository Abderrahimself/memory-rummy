import { effectOf, type Card } from '../cards';
import type { PlayerState } from '../types';
import { drawFromPile, removeId, takeOutOfPlay, type Ctx } from './context';
import { startEffect } from './effects';
import { afterPlay } from './flow';

/**
 * Puts cards on the discard pile for `player`. If they are special cards of one
 * rank, their stacked effect starts; otherwise the play is resolved right away.
 */
export function playToPile(ctx: Ctx, player: PlayerState, cards: Card[], endsTurn: boolean): void {
  for (const card of cards) takeOutOfPlay(ctx.state, card);
  ctx.state.discard.push(...cards);

  const rank = cards[cards.length - 1]?.rank;
  const effect = rank && cards.every((c) => c.rank === rank) ? effectOf(rank) : null;
  if (effect) startEffect(ctx, player, effect, cards.length, endsTurn);
  else afterPlay(ctx, endsTurn);
}

/**
 * False slap / failed match: the cards stay in the hand but become unknown,
 * and the player draws one unknown penalty card. Returns the penalty card id.
 */
export function applyPenalty(ctx: Ctx, player: PlayerState, cards: Card[]): number | null {
  for (const card of cards) removeId(player.known, card.id);
  const penalty = drawFromPile(ctx);
  if (!penalty) return null;
  player.hand.push(penalty);
  return penalty.id;
}
