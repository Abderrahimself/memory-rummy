import { emit, currentPlayer, type Ctx } from './context';
import { checkRoundEnd } from './round';

export function startTurn(ctx: Ctx): void {
  ctx.state.step = 'draw';
  ctx.state.drawn = null;
  emit(ctx, { type: 'turnStarted', playerId: currentPlayer(ctx).id });
}

export function endTurn(ctx: Ctx): void {
  const s = ctx.state;
  s.drawn = null;
  s.turn = (s.turn + 1) % s.players.length;
  startTurn(ctx);
}

/** Runs after a play (and its effect) is fully resolved. */
export function afterPlay(ctx: Ctx, endsTurn: boolean): void {
  if (checkRoundEnd(ctx)) return;
  if (endsTurn) endTurn(ctx);
}
