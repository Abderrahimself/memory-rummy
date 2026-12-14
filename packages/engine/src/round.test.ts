import { describe, expect, it } from 'vitest';
import { getPlayerView } from './view';
import { cardCount, eventTypes, id, play, rejects, table } from './test-helpers';

describe('end of round', () => {
  it('the player with no cards wins; others add their card values', () => {
    const s = table({ hands: [['9H'], ['KH', 'JK', '5S'], ['QD']], top: '9C' });
    const { state, events } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] });
    expect(eventTypes(events)).toEqual(['slapped', 'roundEnded']);
    expect(state.phase).toBe('roundOver');
    expect(state.lastResult?.winners).toEqual(['p0']);
    expect(state.lastResult?.entries.map((e) => e.points)).toEqual([0, 25, 10]);
    expect(state.players.map((p) => p.score)).toEqual([0, 25, 10]);
  });

  it('a special card played as the last card still resolves before scoring', () => {
    let s = table({ hands: [['JK'], ['2C', '3C'], ['4C']], top: 'JK' });
    ({ state: s } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] }));
    expect(s.phase).toBe('play');
    ({ state: s } = play(s, 0, { type: 'moveCard', cardId: id(s, 1, 0), toPlayerId: 'p2' }));
    expect(s.phase).toBe('roundOver');
    expect(s.players.map((p) => p.score)).toEqual([0, 3, 6]);
  });

  it('only the next round can be started between rounds', () => {
    const s = table({ hands: [['9H'], ['2C']], top: '9C' });
    const { state } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] });
    rejects(state, 1, { type: 'draw' }, 'WRONG_PHASE');
    const next = play(state, 1, { type: 'nextRound' }).state;
    expect(next.round).toBe(state.round + 1);
    expect(next.phase).toBe('look');
    expect(next.players.map((p) => p.hand.length)).toEqual([4, 4]);
    // The dealer moves on, so the next player starts.
    expect(next.turn).toBe((state.dealer + 1) % 2);
    expect(next.players.map((p) => p.score)).toEqual([0, 2]);
  });

  it('the game ends when someone reaches the target score; lowest total wins', () => {
    const s = table({
      hands: [['9H'], ['JK', 'JK'], ['QD']],
      top: '9C',
      rules: { targetScore: 40 },
    });
    const { state, events } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] });
    expect(eventTypes(events)).toEqual(['slapped', 'roundEnded', 'gameEnded']);
    expect(state.phase).toBe('gameOver');
    expect(state.gameOver).toEqual({ winners: ['p0'], losers: ['p1'] });
    rejects(state, 0, { type: 'nextRound' }, 'WRONG_PHASE');
  });

  it('ties for the lowest total share the win', () => {
    const s = table({ hands: [['9H'], ['JK'], ['AD']], top: '9C', rules: { targetScore: 20 } });
    s.players[2]!.score = -1; // after this round: p0 0, p1 20, p2 0
    const { state } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] });
    expect(state.gameOver?.winners).toEqual(['p0', 'p2']);
  });
});

describe('player views', () => {
  it('show only what the viewer is allowed to see', () => {
    const s = table({
      hands: [
        ['2H', '3H'],
        ['4S', '5S'],
      ],
      known: [[0], [0, 1]],
      draw: ['QC'],
    });
    s.players[0]!.spied = [id(s, 1, 1)];
    const { state } = play(s, 0, { type: 'draw' });

    const mine = getPlayerView(state, 'p0');
    expect(mine.players[0]!.hand.map((c) => c.card?.rank ?? null)).toEqual(['2', null]);
    expect(mine.players[1]!.hand.map((c) => c.card?.rank ?? null)).toEqual([null, '5']);
    expect(mine.drawn).toEqual({ playerId: 'p0', card: expect.objectContaining({ rank: 'Q' }) });

    const theirs = getPlayerView(state, 'p1');
    expect(theirs.players[0]!.hand.every((c) => c.card === null)).toBe(true);
    expect(theirs.drawn).toEqual({ playerId: 'p0', card: null });
    expect(JSON.stringify(theirs)).not.toContain('"rank":"Q"');
  });

  it('reveal every hand when the round is over', () => {
    const s = table({ hands: [['9H'], ['4S', '5S']], known: [[0], []], top: '9C' });
    const { state } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] });
    const view = getPlayerView(state, 'p0');
    expect(view.players[1]!.hand.every((c) => c.card !== null)).toBe(true);
  });
});

describe('round end while a card is drawn', () => {
  it('returns the unresolved drawn card to the draw pile, unscored', () => {
    const s = table({ hands: [['5H'], ['9S']], top: '9C', draw: ['QC'] });
    let { state } = play(s, 0, { type: 'draw' });
    ({ state } = play(state, 1, { type: 'slap', cardIds: [id(state, 1, 0)] }));
    expect(state.phase).toBe('roundOver');
    expect(state.drawn).toBeNull();
    expect(state.drawPile.at(-1)?.rank).toBe('Q');
    expect(cardCount(state)).toBe(cardCount(s));
    expect(state.players[0]!.score).toBe(5);
  });
});
