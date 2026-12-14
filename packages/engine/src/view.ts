import type { Card, CardId } from './cards';
import { clone } from './internal/clone';
import { hasTargets } from './internal/effects';
import type { Rules } from './rules';
import type {
  GameOver,
  GameState,
  PendingEffect,
  Phase,
  PlayerId,
  RoundResult,
  TurnStep,
} from './types';

/** A card slot as one player is allowed to see it. */
export interface CardView {
  id: CardId;
  /** The face, if this viewer has seen it; otherwise null (face down). */
  card: Card | null;
}

export interface PlayerSummary {
  id: PlayerId;
  name: string;
  score: number;
  hand: CardView[];
  lookedCount: number;
  ready: boolean;
}

/**
 * Everything one player is allowed to know. A server sends each client only its
 * own view, so hidden cards never leave the server.
 */
export interface PlayerView {
  viewerId: PlayerId;
  rules: Rules;
  phase: Phase;
  round: number;
  players: PlayerSummary[];
  turnPlayerId: PlayerId;
  step: TurnStep;
  /** Who is holding a drawn card; `card` is only set for the player who drew it. */
  drawn: { playerId: PlayerId; card: Card | null } | null;
  /** Up to the top 3 cards of the discard pile, bottom to top. */
  discardTop: Card[];
  discardCount: number;
  drawPileCount: number;
  effect: (PendingEffect & { hasTargets: boolean }) | null;
  lastResult: RoundResult | null;
  gameOver: GameOver | null;
}

export function getPlayerView(state: GameState, viewerId: PlayerId): PlayerView {
  const viewer = state.players.find((p) => p.id === viewerId);
  if (!viewer) throw new Error(`Unknown player ${viewerId}`);
  const revealAll = state.phase === 'roundOver' || state.phase === 'gameOver';
  const canSee = (holder: PlayerId, id: CardId) =>
    revealAll || (holder === viewerId ? viewer.known.includes(id) : viewer.spied.includes(id));

  const current = state.players[state.turn];
  return {
    viewerId,
    rules: { ...state.rules },
    phase: state.phase,
    round: state.round,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      hand: p.hand.map((c) => ({ id: c.id, card: canSee(p.id, c.id) ? { ...c } : null })),
      lookedCount: p.lookedCount,
      ready: p.ready,
    })),
    turnPlayerId: current?.id ?? '',
    step: state.step,
    drawn:
      state.drawn && current
        ? {
            playerId: current.id,
            card: current.id === viewerId ? { ...state.drawn } : null,
          }
        : null,
    discardTop: state.discard.slice(-3).map((c) => ({ ...c })),
    discardCount: state.discard.length,
    drawPileCount: state.drawPile.length,
    effect: state.effect
      ? {
          ...state.effect,
          hasTargets: hasTargets(state, state.effect.playerId, state.effect.type),
        }
      : null,
    lastResult: state.lastResult ? clone(state.lastResult) : null,
    gameOver: state.gameOver ? clone(state.gameOver) : null,
  };
}
