import { describe, expect, it } from 'vitest';
import {
  cardCount,
  eventTypes,
  handCodes,
  id,
  play,
  rejects,
  table,
  topCode,
} from './test-helpers';

describe('draw', () => {
  it('only the current player can draw, once per turn', () => {
    const s = table({ hands: [['5H'], ['6H']], draw: ['8S'] });
    rejects(s, 1, { type: 'draw' }, 'NOT_YOUR_TURN');
    const { state } = play(s, 0, { type: 'draw' });
    expect(state.drawn?.rank).toBe('8');
    expect(state.step).toBe('resolve');
    rejects(state, 0, { type: 'draw' }, 'WRONG_STEP');
  });

  it('must draw before resolving', () => {
    const s = table({ hands: [['5H'], ['6H']] });
    rejects(s, 0, { type: 'discardDrawn' }, 'WRONG_STEP');
  });

  it('reshuffles the discard pile (except its top) when the draw pile is empty', () => {
    const s = table({ hands: [['5H'], ['6H']], draw: [], top: '9C' });
    s.discard.unshift({ id: 1, rank: '2', suit: 'S' }, { id: 2, rank: '3', suit: 'S' });
    const { state, events } = play(s, 0, { type: 'draw' });
    expect(eventTypes(events)).toEqual(['drawPileReshuffled', 'cardDrawn']);
    expect(topCode(state)).toBe('9C');
    expect(state.discard).toHaveLength(1);
    expect(state.drawPile).toHaveLength(1);
    // Reshuffled cards get fresh ids so they cannot be tracked.
    expect([state.drawn!.id, state.drawPile[0]!.id]).not.toContain(1);
    expect([state.drawn!.id, state.drawPile[0]!.id]).not.toContain(2);
  });

  it('passes the turn when there is nothing at all to draw', () => {
    const s = table({ hands: [['5H'], ['6H']], draw: [] });
    const { state, events } = play(s, 0, { type: 'draw' });
    expect(eventTypes(events)).toEqual(['drawPileEmpty', 'turnStarted']);
    expect(state.turn).toBe(1);
  });
});

describe('option A — swap & learn', () => {
  it('replaces any card, learns the drawn card and ends the turn', () => {
    const s = table({ hands: [['QS', '4H'], ['6H']], draw: ['2D'], known: [[1], [0]] });
    let { state } = play(s, 0, { type: 'draw' });
    const drawnId = state.drawn!.id;
    ({ state } = play(state, 0, { type: 'swapDrawn', cardId: id(state, 0, 0) }));
    expect(handCodes(state, 0)).toEqual(['2D', '4H']);
    expect(state.players[0]!.known).toContain(drawnId);
    expect(topCode(state)).toBe('QS');
    expect(state.turn).toBe(1);
  });

  it('triggers the thrown-away special card for the player, even if unknown', () => {
    const s = table({ hands: [['7S', '4H'], ['6H']], draw: ['2D'], known: [[], []] });
    let { state } = play(s, 0, { type: 'draw' });
    const r = play(state, 0, { type: 'swapDrawn', cardId: id(state, 0, 0) });
    state = r.state;
    expect(state.effect).toMatchObject({ playerId: 'p0', type: 'peek', remaining: 1 });
    expect(state.turn).toBe(0); // turn ends after the effect
    ({ state } = play(state, 0, { type: 'peek', cardId: id(state, 0, 1) }));
    expect(state.effect).toBeNull();
    expect(state.turn).toBe(1);
  });
});

describe('option B — match & discard', () => {
  it('puts the drawn card and all matching cards on the pile', () => {
    const s = table({ hands: [['5H', '5S', 'KD'], ['6H']], draw: ['5C'] });
    let { state } = play(s, 0, { type: 'draw' });
    const r = play(state, 0, { type: 'matchDrawn', cardIds: [id(state, 0, 0), id(state, 0, 1)] });
    state = r.state;
    expect(handCodes(state, 0)).toEqual(['KD']);
    expect(state.discard.slice(-3).map((c) => c.rank)).toEqual(['5', '5', '5']);
    expect(state.turn).toBe(1);
  });

  it('a wrong card is a false slap: cards go back unknown, plus a penalty', () => {
    const s = table({ hands: [['5H', '8S'], ['6H']], draw: ['5C', 'QD'] });
    let { state } = play(s, 0, { type: 'draw' });
    const r = play(state, 0, { type: 'matchDrawn', cardIds: [id(state, 0, 0), id(state, 0, 1)] });
    state = r.state;
    expect(eventTypes(r.events)).toEqual(['matchFailed', 'turnStarted']);
    expect(handCodes(state, 0)).toEqual(['5H', '8S', 'QD']);
    expect(state.players[0]!.known).toEqual([]);
    expect(topCode(state)).toBe('5C'); // the drawn card stays on the pile
    expect(state.turn).toBe(1);
    expect(cardCount(state)).toBe(cardCount(s));
  });

  it('stacks effects of special cards matched together', () => {
    const s = table({
      hands: [
        ['10H', '10S', 'AD'],
        ['6H', '7H', '8H'],
      ],
      draw: ['10C'],
    });
    let { state } = play(s, 0, { type: 'draw' });
    ({ state } = play(state, 0, {
      type: 'matchDrawn',
      cardIds: [id(state, 0, 0), id(state, 0, 1)],
    }));
    expect(state.effect).toMatchObject({ type: 'spy', total: 3, remaining: 3 });
  });
});

describe('option C — blind discard', () => {
  it('discards the drawn card and ends the turn', () => {
    const s = table({ hands: [['5H'], ['6H']], draw: ['QC'] });
    let { state } = play(s, 0, { type: 'draw' });
    ({ state } = play(state, 0, { type: 'discardDrawn' }));
    expect(topCode(state)).toBe('QC');
    expect(handCodes(state, 0)).toEqual(['5H']);
    expect(state.turn).toBe(1);
  });

  it('uses a discarded special card', () => {
    const s = table({ hands: [['5H'], ['6H']], draw: ['10C'] });
    let { state } = play(s, 0, { type: 'draw' });
    ({ state } = play(state, 0, { type: 'discardDrawn' }));
    expect(state.effect).toMatchObject({ playerId: 'p0', type: 'spy' });
  });

  it('turns go round the table', () => {
    let state = table({ hands: [['5H'], ['6H'], ['7C']], draw: ['QC', 'QD', 'QH', 'QS'] });
    for (const expected of [1, 2, 0]) {
      ({ state } = play(state, state.turn, { type: 'draw' }));
      ({ state } = play(state, state.turn, { type: 'discardDrawn' }));
      expect(state.turn).toBe(expected);
    }
  });
});
