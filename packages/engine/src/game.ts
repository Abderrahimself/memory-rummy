import * as act from './internal/actions';
import { clone } from './internal/clone';
import { RuleViolation, type Ctx } from './internal/context';
import * as fx from './internal/effects';
import { startRound } from './internal/round';
import { DEFAULT_RULES, validateSetup, type Rules } from './rules';
import type { Action, ActionResult, GameEvent, GameState, PlayerId } from './types';

export interface NewGameOptions {
  /** Players in seating order. Ids must be unique. */
  players: { id: PlayerId; name: string }[];
  rules?: Partial<Rules>;
  /** Seed for shuffling. The same seed and actions always give the same game. */
  seed: number;
}

/** Thrown by createGame when the options are invalid. */
export class SetupError extends Error {}

/** Creates a game and deals the first round, which starts in the Look phase. */
export function createGame(options: NewGameOptions): { state: GameState; events: GameEvent[] } {
  const rules: Rules = { ...DEFAULT_RULES, ...options.rules };
  const problem = validateSetup(rules, options.players.length);
  if (problem) throw new SetupError(problem);
  const ids = options.players.map((p) => p.id);
  if (new Set(ids).size !== ids.length) throw new SetupError('Player ids must be unique.');

  const state: GameState = {
    rules,
    players: options.players.map(({ id, name }) => ({
      id,
      name,
      hand: [],
      known: [],
      spied: [],
      lookedCount: 0,
      ready: false,
      score: 0,
    })),
    round: 0,
    // The player after the dealer starts, so the first player in the list starts round 1.
    dealer: options.players.length - 1,
    phase: 'look',
    turn: 0,
    step: 'draw',
    drawn: null,
    drawPile: [],
    discard: [],
    effect: null,
    lastResult: null,
    gameOver: null,
    rng: options.seed | 0,
    nextCardId: 1,
  };
  const ctx: Ctx = { state, events: [] };
  startRound(ctx);
  return { state, events: clone(ctx.events) };
}

/**
 * Applies one player's action. Never mutates `state`: on success it returns the
 * new state and the events that happened; on failure it returns why the action
 * is not allowed.
 */
export function applyAction(state: GameState, playerId: PlayerId, action: Action): ActionResult {
  const ctx: Ctx = { state: clone(state), events: [] };
  const me = ctx.state.players.find((p) => p.id === playerId);
  if (!me) return { ok: false, error: { code: 'UNKNOWN_PLAYER', message: 'Unknown player.' } };

  try {
    switch (action.type) {
      case 'lookAt':
        act.lookAt(ctx, me, action.cardId);
        break;
      case 'ready':
        act.ready(ctx, me);
        break;
      case 'draw':
        act.draw(ctx, me);
        break;
      case 'swapDrawn':
        act.swapDrawn(ctx, me, action.cardId);
        break;
      case 'matchDrawn':
        act.matchDrawn(ctx, me, action.cardIds);
        break;
      case 'discardDrawn':
        act.discardDrawn(ctx, me);
        break;
      case 'slap':
        act.slap(ctx, me, action.cardIds);
        break;
      case 'peek':
        fx.peek(ctx, me, action.cardId);
        break;
      case 'spy':
        fx.spy(ctx, me, action.cardId);
        break;
      case 'swapCards':
        fx.swapCards(ctx, me, action.cardIds);
        break;
      case 'moveCard':
        fx.moveCard(ctx, me, action.cardId, action.toPlayerId);
        break;
      case 'endEffect':
        fx.endEffect(ctx, me);
        break;
      case 'nextRound':
        act.nextRound(ctx);
        break;
      default: {
        const unknown: never = action;
        throw new Error(`Unknown action ${JSON.stringify(unknown)}`);
      }
    }
  } catch (e) {
    if (e instanceof RuleViolation)
      return { ok: false, error: { code: e.code, message: e.message } };
    throw e;
  }
  // Events are copied so they never share objects with the returned state.
  return { ok: true, state: ctx.state, events: clone(ctx.events) };
}
