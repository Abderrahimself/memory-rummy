import type { CardId } from '../cards';
import type { PlayerState } from '../types';
import {
  addId,
  currentPlayer,
  drawFromPile,
  emit,
  fail,
  ownCards,
  topCard,
  type Ctx,
} from './context';
import { endTurn, startTurn } from './flow';
import { applyPenalty, playToPile } from './pile';
import { startRound } from './round';

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

function requirePhase(ctx: Ctx, phase: typeof ctx.state.phase): void {
  if (ctx.state.phase !== phase)
    fail('WRONG_PHASE', `This can only be done in the ${phase} phase.`);
}

/** Normal play: in the play phase, with no effect waiting to be used. */
function requireOpenPlay(ctx: Ctx): void {
  requirePhase(ctx, 'play');
  if (ctx.state.effect) fail('EFFECT_PENDING', 'Wait for the special card to resolve.');
}

function requireTurnStep(ctx: Ctx, me: PlayerState, step: 'draw' | 'resolve'): void {
  requireOpenPlay(ctx);
  if (currentPlayer(ctx) !== me) fail('NOT_YOUR_TURN', 'It is not your turn.');
  if (ctx.state.step !== step) {
    fail('WRONG_STEP', step === 'draw' ? 'You already drew a card.' : 'Draw a card first.');
  }
}

// ---------------------------------------------------------------------------
// Look phase
// ---------------------------------------------------------------------------

export function lookAt(ctx: Ctx, me: PlayerState, cardId: CardId): void {
  requirePhase(ctx, 'look');
  if (me.ready) fail('WRONG_STEP', 'You are already ready.');
  if (me.lookedCount >= ctx.state.rules.peekCount) {
    fail('LIMIT_REACHED', `You may only look at ${ctx.state.rules.peekCount} cards.`);
  }
  const [card] = ownCards(me, [cardId]);
  if (me.known.includes(cardId)) fail('INVALID_CARD', 'You already looked at that card.');
  addId(me.known, card!.id);
  me.lookedCount++;
  emit(ctx, { type: 'playerLooked', playerId: me.id, cardId });
}

export function ready(ctx: Ctx, me: PlayerState): void {
  requirePhase(ctx, 'look');
  if (me.ready) fail('WRONG_STEP', 'You are already ready.');
  const required = Math.min(ctx.state.rules.peekCount, me.hand.length);
  if (me.lookedCount < required) fail('WRONG_STEP', `Look at ${required} cards first.`);
  me.ready = true;
  emit(ctx, { type: 'playerReady', playerId: me.id });

  if (ctx.state.players.every((p) => p.ready)) {
    ctx.state.phase = 'play';
    emit(ctx, { type: 'playStarted', firstPlayerId: currentPlayer(ctx).id });
    startTurn(ctx);
  }
}

// ---------------------------------------------------------------------------
// Turn: draw, then resolve with option A, B or C
// ---------------------------------------------------------------------------

export function draw(ctx: Ctx, me: PlayerState): void {
  requireTurnStep(ctx, me, 'draw');
  const card = drawFromPile(ctx);
  if (!card) {
    // Every card is in someone's hand: nothing to draw, the turn passes.
    emit(ctx, { type: 'drawPileEmpty', playerId: me.id });
    endTurn(ctx);
    return;
  }
  ctx.state.drawn = card;
  ctx.state.step = 'resolve';
  emit(ctx, { type: 'cardDrawn', playerId: me.id });
}

/** Option A — Swap & Learn. */
export function swapDrawn(ctx: Ctx, me: PlayerState, cardId: CardId): void {
  requireTurnStep(ctx, me, 'resolve');
  const drawn = ctx.state.drawn!;
  const [old] = ownCards(me, [cardId]);
  const index = me.hand.indexOf(old!);
  me.hand[index] = drawn;
  addId(me.known, drawn.id);
  ctx.state.drawn = null;
  emit(ctx, { type: 'drawnSwapped', playerId: me.id, index, discarded: old! });
  // The thrown-away card triggers its effect for this player, even if it was unknown.
  playToPile(ctx, me, [old!], true);
}

/** Option B — Match & Discard. */
export function matchDrawn(ctx: Ctx, me: PlayerState, cardIds: readonly CardId[]): void {
  requireTurnStep(ctx, me, 'resolve');
  const drawn = ctx.state.drawn!;
  const cards = ownCards(me, cardIds);
  ctx.state.drawn = null;

  if (cards.every((c) => c.rank === drawn.rank)) {
    emit(ctx, { type: 'drawnMatched', playerId: me.id, drawn, cards });
    playToPile(ctx, me, [drawn, ...cards], true);
    return;
  }
  // Misremembered: treated as a false slap. The drawn card stays on the pile.
  ctx.state.discard.push(drawn);
  const penaltyCardId = applyPenalty(ctx, me, cards);
  emit(ctx, { type: 'matchFailed', playerId: me.id, drawn, cards, penaltyCardId });
  endTurn(ctx);
}

/** Option C — Blind Discard. */
export function discardDrawn(ctx: Ctx, me: PlayerState): void {
  requireTurnStep(ctx, me, 'resolve');
  const drawn = ctx.state.drawn!;
  ctx.state.drawn = null;
  emit(ctx, { type: 'drawnDiscarded', playerId: me.id, card: drawn });
  playToPile(ctx, me, [drawn], true);
}

// ---------------------------------------------------------------------------
// Slap: any player, any time during play
// ---------------------------------------------------------------------------

export function slap(ctx: Ctx, me: PlayerState, cardIds: readonly CardId[]): void {
  requireOpenPlay(ctx);
  const onto = topCard(ctx.state);
  if (!onto) fail('WRONG_STEP', 'There is no card to slap on.');
  const cards = ownCards(me, cardIds);

  if (cards.every((c) => c.rank === onto.rank)) {
    emit(ctx, { type: 'slapped', playerId: me.id, cards, onto });
    playToPile(ctx, me, cards, false);
    return;
  }
  const penaltyCardId = applyPenalty(ctx, me, cards);
  emit(ctx, { type: 'falseSlap', playerId: me.id, cards, onto, penaltyCardId });
}

// ---------------------------------------------------------------------------
// Between rounds
// ---------------------------------------------------------------------------

export function nextRound(ctx: Ctx): void {
  requirePhase(ctx, 'roundOver');
  startRound(ctx);
}
