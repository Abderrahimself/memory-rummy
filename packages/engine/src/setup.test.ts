import { describe, expect, it } from 'vitest';
import { cardLabel, cardValue, deckFaces, DECK_SIZE } from './cards';
import { applyAction, createGame, SetupError } from './game';
import { validateSetup, DEFAULT_RULES } from './rules';
import { cardCount, face } from './test-helpers';

const players = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));

describe('cards', () => {
  it('scores cards as in the rules', () => {
    expect(cardValue(face('AS'))).toBe(1);
    expect(cardValue(face('7D'))).toBe(7);
    expect(cardValue(face('10C'))).toBe(10);
    expect(cardValue(face('JS'))).toBe(10);
    expect(cardValue(face('QH'))).toBe(10);
    expect(cardValue(face('KS'))).toBe(10);
    expect(cardValue(face('KH'))).toBe(0);
    expect(cardValue(face('JK'))).toBe(20);
  });

  it('labels cards', () => {
    expect(cardLabel(face('10H'))).toBe('10♥');
    expect(cardLabel(face('JK'))).toBe('Joker');
  });

  it('builds 54 cards per deck', () => {
    expect(deckFaces(1)).toHaveLength(DECK_SIZE);
    expect(deckFaces(2)).toHaveLength(2 * DECK_SIZE);
    expect(deckFaces(1).filter((c) => c.rank === 'JK')).toHaveLength(2);
  });
});

describe('setup', () => {
  it('deals the hand size to everyone and flips a starting card', () => {
    const { state, events } = createGame({ players: players(3), seed: 42 });
    expect(state.phase).toBe('look');
    expect(state.players.map((p) => p.hand.length)).toEqual([4, 4, 4]);
    expect(state.discard).toHaveLength(1);
    expect(state.drawPile).toHaveLength(54 - 12 - 1);
    expect(events[0]?.type).toBe('roundStarted');
    // Nobody knows any card before the Look phase.
    expect(state.players.every((p) => p.known.length === 0)).toBe(true);
  });

  it('is deterministic for a seed', () => {
    const a = createGame({ players: players(2), seed: 7 }).state;
    const b = createGame({ players: players(2), seed: 7 }).state;
    const c = createGame({ players: players(2), seed: 8 }).state;
    expect(a).toEqual(b);
    expect(a.players[0]!.hand).not.toEqual(c.players[0]!.hand);
  });

  it('gives every card a unique id', () => {
    const { state } = createGame({ players: players(2), seed: 3 });
    const ids = [...state.players.flatMap((p) => p.hand), ...state.drawPile, ...state.discard].map(
      (c) => c.id,
    );
    expect(new Set(ids).size).toBe(54);
  });

  it('supports larger variants: 6 players with 8 cards', () => {
    const { state } = createGame({ players: players(6), rules: { handSize: 8 }, seed: 1 });
    expect(state.players.every((p) => p.hand.length === 8)).toBe(true);
    expect(cardCount(state)).toBe(54);
  });

  it('supports several decks', () => {
    const { state } = createGame({
      players: players(6),
      rules: { handSize: 12, deckCount: 2 },
      seed: 1,
    });
    expect(cardCount(state)).toBe(108);
  });

  it('rejects invalid setups', () => {
    expect(() => createGame({ players: players(1), seed: 1 })).toThrow(SetupError);
    expect(() => createGame({ players: players(7), seed: 1 })).toThrow(SetupError);
    expect(() => createGame({ players: players(6), rules: { handSize: 9 }, seed: 1 })).toThrow(
      /more than 1 deck/,
    );
    expect(() => createGame({ players: [players(2)[0]!, players(2)[0]!], seed: 1 })).toThrow(
      /unique/,
    );
    expect(validateSetup({ ...DEFAULT_RULES, peekCount: 5 }, 2)).toMatch(/peekCount/);
    expect(validateSetup(DEFAULT_RULES, 2)).toBeNull();
  });

  it('rejects actions from unknown players', () => {
    const { state } = createGame({ players: players(2), seed: 1 });
    const result = applyAction(state, 'nobody', { type: 'ready' });
    expect(result.ok || result.error.code).toBe('UNKNOWN_PLAYER');
  });

  it('never mutates the state it is given', () => {
    const { state } = createGame({ players: players(2), seed: 1 });
    const before = JSON.stringify(state);
    applyAction(state, 'p0', { type: 'lookAt', cardId: state.players[0]!.hand[0]!.id });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('look phase', () => {
  const start = () => createGame({ players: players(2), seed: 5 }).state;

  it('lets each player look at exactly peekCount of their own cards', () => {
    let s = start();
    const [a, b, c] = s.players[0]!.hand.map((x) => x.id);
    s = (applyAction(s, 'p0', { type: 'lookAt', cardId: a! }) as { state: typeof s }).state;
    const again = applyAction(s, 'p0', { type: 'lookAt', cardId: a! });
    expect(again.ok || again.error.code).toBe('INVALID_CARD');
    s = (applyAction(s, 'p0', { type: 'lookAt', cardId: b! }) as { state: typeof s }).state;
    expect(s.players[0]!.known).toEqual([a, b]);
    const third = applyAction(s, 'p0', { type: 'lookAt', cardId: c! });
    expect(third.ok || third.error.code).toBe('LIMIT_REACHED');
  });

  it('does not let you look at an opponent’s card', () => {
    const s = start();
    const r = applyAction(s, 'p0', { type: 'lookAt', cardId: s.players[1]!.hand[0]!.id });
    expect(r.ok || r.error.code).toBe('INVALID_CARD');
  });

  it('starts play once everyone has looked and is ready', () => {
    let s = start();
    const tooEarly = applyAction(s, 'p0', { type: 'ready' });
    expect(tooEarly.ok || tooEarly.error.code).toBe('WRONG_STEP');
    const drawEarly = applyAction(s, 'p0', { type: 'draw' });
    expect(drawEarly.ok || drawEarly.error.code).toBe('WRONG_PHASE');

    for (const pid of ['p0', 'p1']) {
      const p = s.players.find((x) => x.id === pid)!;
      for (const card of p.hand.slice(0, 2)) {
        s = (applyAction(s, pid, { type: 'lookAt', cardId: card.id }) as { state: typeof s }).state;
      }
    }
    const r1 = applyAction(s, 'p0', { type: 'ready' });
    if (!r1.ok) throw new Error();
    expect(r1.state.phase).toBe('look');
    const r2 = applyAction(r1.state, 'p1', { type: 'ready' });
    if (!r2.ok) throw new Error();
    expect(r2.state.phase).toBe('play');
    expect(r2.events.map((e) => e.type)).toEqual(['playerReady', 'playStarted', 'turnStarted']);
  });

  it('allows peekCount 0', () => {
    const s = createGame({ players: players(2), rules: { peekCount: 0 }, seed: 1 }).state;
    expect(applyAction(s, 'p0', { type: 'ready' }).ok).toBe(true);
  });
});
