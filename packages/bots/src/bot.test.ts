import {
  applyAction,
  createGame,
  getPlayerView,
  type Action,
  type GameState,
  type PlayerId,
  type Rules,
} from '@memory-rummy/engine';
import { describe, expect, it } from 'vitest';
import { Bot, type Rng, type SlapPlan } from './bot';

/** Small seeded generator so simulations are reproducible. */
function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function totalCards(s: GameState): number {
  return (
    s.players.reduce((n, p) => n + p.hand.length, 0) +
    s.drawPile.length +
    s.discard.length +
    (s.drawn ? 1 : 0)
  );
}

/**
 * Plays a whole game between bots, synchronously. Every action a bot chooses
 * must be legal, and no card may ever appear or disappear.
 */
function simulate(
  playerCount: number,
  seed: number,
  rules: Partial<Rules> = {},
  maxSteps = 50_000,
) {
  const rng = seeded(seed);
  const players = Array.from({ length: playerCount }, (_, i) => ({
    id: `b${i}`,
    name: `Bot ${i}`,
  }));
  const bots = new Map(players.map((p) => [p.id, new Bot(p.id, rng)]));
  let state = createGame({ players, rules, seed }).state;
  const deckSize = totalCards(state);
  let steps = 0;
  let lastTop = -1;
  const plans = new Map<PlayerId, SlapPlan>();

  const act = (id: PlayerId, action: Action) => {
    const result = applyAction(state, id, action);
    if (!result.ok) {
      throw new Error(`${id} chose an illegal ${action.type}: ${result.error.message}`);
    }
    state = result.state;
    expect(totalCards(state)).toBe(deckSize);
    for (const e of result.events)
      if (e.type === 'turnStarted') bots.get(e.playerId)!.onTurnStart(view(e.playerId));
  };
  const view = (id: PlayerId) => getPlayerView(state, id);

  while (state.phase !== 'gameOver') {
    if (++steps > maxSteps) return { state, finished: false };
    if (state.phase === 'roundOver') {
      act('b0', { type: 'nextRound' });
    } else if (state.phase === 'look') {
      for (const [id, bot] of bots) {
        for (const cardId of bot.chooseLookCards(view(id))) act(id, { type: 'lookAt', cardId });
        act(id, { type: 'ready' });
      }
    } else if (state.effect) {
      const owner = state.effect.playerId;
      act(owner, bots.get(owner)!.decideEffect(view(owner)));
    } else {
      // Give every bot a chance to slap, then let the current player act.
      // Bots react once to each new top card, like at a real table.
      const top = state.discard[state.discard.length - 1]!.id;
      if (top !== lastTop) {
        lastTop = top;
        plans.clear();
        for (const [id, bot] of bots) {
          const plan = bot.planSlap(view(id));
          if (plan) plans.set(id, plan);
        }
      }
      const reacting = [...plans].find(() => rng() < 0.3);
      if (reacting) {
        const [id, plan] = reacting;
        plans.delete(id);
        const cardIds = bots.get(id)!.slapCards(view(id), plan);
        if (cardIds.length) act(id, { type: 'slap', cardIds });
        continue;
      }
      const current = state.players[state.turn]!.id;
      if (state.step === 'draw') act(current, { type: 'draw' });
      else act(current, bots.get(current)!.decideResolve(view(current)));
    }
  }
  return { state, finished: true };
}

describe('bots playing full games', () => {
  for (const players of [2, 3, 4]) {
    it(`${players} players finish games with legal moves only`, () => {
      for (let seed = 1; seed <= 5; seed++) {
        const { state, finished } = simulate(players, seed * 97 + players);
        expect(finished).toBe(true);
        expect(state.gameOver?.losers.length).toBeGreaterThan(0);
        expect(Math.max(...state.players.map((p) => p.score))).toBeGreaterThanOrEqual(100);
      }
    });
  }

  // Larger tables can stall (see docs/playtest-notes.md), so these only check that
  // the engine stays consistent and the bots stay legal for many moves.
  const variants: [string, number, Partial<Rules>][] = [
    ['5 players', 5, {}],
    ['6 players', 6, {}],
    ['6 players with 8 cards', 6, { handSize: 8 }],
    ['4 players with 10 cards and 2 decks', 4, { handSize: 10, deckCount: 2 }],
  ];
  for (const [name, players, rules] of variants) {
    it(`${name}: legal moves and no lost cards`, () => {
      for (let seed = 1; seed <= 3; seed++) simulate(players, seed * 31 + players, rules, 5_000);
    });
  }
});

describe('bot decisions', () => {
  function botTable(hand: string[], drawn: string) {
    const parse = (code: string) =>
      code === 'JK'
        ? ({ rank: 'JK', suit: null } as const)
        : ({ rank: code.slice(0, -1), suit: code.slice(-1) } as never);
    const { state } = createGame({
      players: [
        { id: 'b0', name: 'Bot' },
        { id: 'p1', name: 'Other' },
      ],
      seed: 1,
    });
    state.players[0]!.hand = hand.map((c, i) => ({ ...parse(c), id: 500 + i }));
    state.players[0]!.known = state.players[0]!.hand.map((c) => c.id);
    state.phase = 'play';
    state.step = 'resolve';
    state.drawn = { ...parse(drawn), id: 999 };
    return getPlayerView(state, 'b0');
  }

  it('matches a drawn card with remembered cards of the same rank', () => {
    const bot = new Bot('b0', () => 0.99);
    expect(bot.decideResolve(botTable(['5H', '5S', 'KD'], '5C'))).toEqual({
      type: 'matchDrawn',
      cardIds: [500, 501],
    });
  });

  it('discards special cards to use their power', () => {
    const bot = new Bot('b0', () => 0.99);
    expect(bot.decideResolve(botTable(['5H'], 'JK'))).toEqual({ type: 'discardDrawn' });
  });

  it('swaps out a known high card for a much lower drawn card', () => {
    const bot = new Bot('b0', () => 0.99);
    expect(bot.decideResolve(botTable(['2H', 'QS'], '3C'))).toEqual({
      type: 'swapDrawn',
      cardId: 501,
    });
  });
});
