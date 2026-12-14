/**
 * Test helpers: build exact table situations with readable card codes
 * ("7H" = 7 of hearts, "10S", "KH", "JK" = Joker). Not exported from the package.
 */
import { expect } from 'vitest';
import type { Card, CardFace, Rank, Suit } from './cards';
import { applyAction, createGame } from './game';
import type { Rules } from './rules';
import type { Action, ErrorCode, GameEvent, GameState } from './types';

export function face(code: string): CardFace {
  if (code === 'JK') return { rank: 'JK', suit: null };
  return { rank: code.slice(0, -1) as Rank, suit: code.slice(-1) as Suit };
}

export interface TableSpec {
  /** One list of card codes per player, in slot order. Players are "p0", "p1", ... */
  hands: string[][];
  /** Top card of the discard pile. */
  top?: string;
  /** Draw pile in drawing order: the first code is drawn first. */
  draw?: string[];
  /** Which hand slots each player knows. Default: every card. */
  known?: number[][];
  /** Whose turn it is (index). Default 0. */
  turn?: number;
  rules?: Partial<Rules>;
}

/** A game in the play phase, at the draw step, with exactly the given cards. */
export function table(spec: TableSpec): GameState {
  const players = spec.hands.map((_, i) => ({ id: `p${i}`, name: `P${i}` }));
  const { state } = createGame({ players, rules: spec.rules, seed: 1 });
  let nextId = 1000;
  const make = (code: string): Card => ({ ...face(code), id: nextId++ });

  state.players.forEach((p, i) => {
    p.hand = (spec.hands[i] ?? []).map(make);
    const knownSlots = spec.known?.[i] ?? p.hand.map((_, k) => k);
    p.known = knownSlots.map((k) => p.hand[k]!.id);
    p.spied = [];
    p.ready = true;
    p.lookedCount = state.rules.peekCount;
  });
  state.discard = [make(spec.top ?? '9C')];
  state.drawPile = (spec.draw ?? ['2C', '3C', '4C', '5C', '6C']).map(make).reverse();
  state.phase = 'play';
  state.turn = spec.turn ?? 0;
  state.step = 'draw';
  state.drawn = null;
  state.effect = null;
  state.nextCardId = nextId;
  return state;
}

export function id(state: GameState, player: number, slot: number): number {
  const card = state.players[player]?.hand[slot];
  if (!card) throw new Error(`No card at p${player} slot ${slot}`);
  return card.id;
}

export function handCodes(state: GameState, player: number): string[] {
  return state.players[player]!.hand.map(code);
}

export function code(card: CardFace): string {
  return card.rank === 'JK' ? 'JK' : `${card.rank}${card.suit}`;
}

export function topCode(state: GameState): string {
  return code(state.discard[state.discard.length - 1]!);
}

/** Applies an action that must succeed. */
export function play(
  state: GameState,
  player: number,
  action: Action,
): { state: GameState; events: GameEvent[] } {
  const result = applyAction(state, `p${player}`, action);
  if (!result.ok)
    throw new Error(`Expected success, got ${result.error.code}: ${result.error.message}`);
  return result;
}

/** Applies an action that must be rejected with `code`. */
export function rejects(state: GameState, player: number, action: Action, errorCode: ErrorCode) {
  const result = applyAction(state, `p${player}`, action);
  expect(result.ok ? 'ok' : result.error.code).toBe(errorCode);
}

export function eventTypes(events: GameEvent[]): string[] {
  return events.map((e) => e.type);
}

/** Total number of cards anywhere in the game. */
export function cardCount(state: GameState): number {
  return (
    state.players.reduce((n, p) => n + p.hand.length, 0) +
    state.drawPile.length +
    state.discard.length +
    (state.drawn ? 1 : 0)
  );
}
