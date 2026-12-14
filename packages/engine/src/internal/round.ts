import { cardValue, deckFaces, type Card } from '../cards';
import { shuffleInPlace } from '../rng';
import type { RoundResult } from '../types';
import { emit, playerAt, type Ctx } from './context';

/** Shuffles, deals and flips the starting card. The round begins in the Look phase. */
export function startRound(ctx: Ctx): void {
  const s = ctx.state;
  s.round++;
  // Shuffle faces first, then number them, so ids carry no information about faces.
  const faces = shuffleInPlace(s, deckFaces(s.rules.deckCount));
  const deck: Card[] = faces.map((face) => ({ ...face, id: s.nextCardId++ }));

  for (const p of s.players) {
    p.hand = [];
    p.known = [];
    p.spied = [];
    p.lookedCount = 0;
    p.ready = false;
  }
  for (let k = 0; k < s.rules.handSize; k++) {
    for (const p of s.players) p.hand.push(deck.pop() as Card);
  }
  // The starting card never triggers its effect: nobody played it.
  const starter = deck.pop() as Card;
  s.discard = [starter];
  s.drawPile = deck;
  s.drawn = null;
  s.effect = null;
  s.lastResult = null;
  s.turn = (s.dealer + 1) % s.players.length;
  s.step = 'draw';
  s.phase = 'look';
  emit(ctx, {
    type: 'roundStarted',
    round: s.round,
    starter,
    firstPlayerId: playerAt(ctx, s.turn).id,
  });
}

/** Ends the round if anyone has no cards left. Returns true if it ended. */
export function checkRoundEnd(ctx: Ctx): boolean {
  const winners = ctx.state.players.filter((p) => p.hand.length === 0);
  if (winners.length === 0) return false;
  endRound(
    ctx,
    winners.map((p) => p.id),
  );
  return true;
}

function endRound(ctx: Ctx, winners: string[]): void {
  const s = ctx.state;
  const result: RoundResult = { round: s.round, winners, entries: [] };
  for (const p of s.players) {
    const points = winners.includes(p.id) ? 0 : p.hand.reduce((sum, c) => sum + cardValue(c), 0);
    p.score += points;
    result.entries.push({ playerId: p.id, hand: p.hand.slice(), points, total: p.score });
  }
  s.lastResult = result;
  s.effect = null;
  // A card drawn but not yet resolved was never part of a hand: it is not scored.
  if (s.drawn) s.drawPile.push(s.drawn);
  s.drawn = null;
  s.dealer = (s.dealer + 1) % s.players.length;
  emit(ctx, { type: 'roundEnded', result });

  const scores = s.players.map((p) => p.score);
  const max = Math.max(...scores);
  if (max >= s.rules.targetScore) {
    const min = Math.min(...scores);
    s.gameOver = {
      winners: s.players.filter((p) => p.score === min).map((p) => p.id),
      losers: s.players.filter((p) => p.score === max).map((p) => p.id),
    };
    s.phase = 'gameOver';
    emit(ctx, { type: 'gameEnded', result: s.gameOver });
  } else {
    s.phase = 'roundOver';
  }
}
