import { describe, expect, it } from 'vitest';
import { eventTypes, handCodes, id, play, rejects, table } from './test-helpers';

/** Player 0 slaps the given special card(s) onto a matching top card. */
function withEffect(hands: string[][], top: string, slapSlots: number[], known?: number[][]) {
  const s = table({ hands, top, known });
  return play(s, 0, { type: 'slap', cardIds: slapSlots.map((k) => id(s, 0, k)) }).state;
}

describe('7 — peek', () => {
  it('stacks: two 7s peek at two cards', () => {
    let s = withEffect([['7H', '7S', 'QD', 'KD'], ['2C']], '7C', [0, 1], [[0, 1], []]);
    expect(s.effect).toMatchObject({ type: 'peek', total: 2 });
    ({ state: s } = play(s, 0, { type: 'peek', cardId: id(s, 0, 0) }));
    expect(s.effect?.remaining).toBe(1);
    ({ state: s } = play(s, 0, { type: 'peek', cardId: id(s, 0, 1) }));
    expect(s.effect).toBeNull();
    expect(s.players[0]!.known).toEqual([id(s, 0, 0), id(s, 0, 1)]);
  });

  it('only your own cards, only by the player who played the 7', () => {
    const s = withEffect([['7H', 'QD'], ['2C']], '7C', [0]);
    rejects(s, 0, { type: 'peek', cardId: id(s, 1, 0) }, 'INVALID_TARGET');
    rejects(s, 1, { type: 'peek', cardId: id(s, 1, 0) }, 'NO_EFFECT');
    rejects(s, 0, { type: 'spy', cardId: id(s, 1, 0) }, 'NO_EFFECT');
  });
});

describe('10 — spy', () => {
  it('looks at opponents’ cards', () => {
    let s = withEffect(
      [
        ['10H', 'QD'],
        ['2C', '3C'],
      ],
      '10C',
      [0],
    );
    rejects(s, 0, { type: 'spy', cardId: id(s, 0, 0) }, 'INVALID_TARGET');
    ({ state: s } = play(s, 0, { type: 'spy', cardId: id(s, 1, 1) }));
    expect(s.players[0]!.spied).toEqual([id(s, 1, 1)]);
    expect(s.effect).toBeNull();
  });
});

describe('J — swap', () => {
  it('swaps cards between two players; both become unknown to their holders', () => {
    let s = withEffect([['JH', 'QD'], ['2C', '3C'], ['4C']], 'JC', [0]);
    ({ state: s } = play(s, 0, { type: 'swapCards', cardIds: [id(s, 0, 0), id(s, 1, 1)] }));
    expect(handCodes(s, 0)).toEqual(['3C']);
    expect(handCodes(s, 1)).toEqual(['2C', 'QD']);
    expect(s.players[0]!.known).toEqual([]);
    expect(s.players[1]!.known).toEqual([id(s, 1, 0)]);
  });

  it('can swap between two opponents', () => {
    let s = withEffect([['JH', 'QD'], ['2C'], ['4C']], 'JC', [0]);
    ({ state: s } = play(s, 0, { type: 'swapCards', cardIds: [id(s, 1, 0), id(s, 2, 0)] }));
    expect(handCodes(s, 1)).toEqual(['4C']);
    expect(handCodes(s, 2)).toEqual(['2C']);
  });

  it('rejects two cards from the same player', () => {
    const s = withEffect([['JH', 'QD', 'KD'], ['2C']], 'JC', [0]);
    rejects(s, 0, { type: 'swapCards', cardIds: [id(s, 0, 0), id(s, 0, 1)] }, 'INVALID_TARGET');
  });

  it('a spied card swapped into your hand becomes unknown to you', () => {
    let s = table({ hands: [['JH', 'QD'], ['2C']], top: 'JC' });
    s.players[0]!.spied = [id(s, 1, 0)];
    ({ state: s } = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] }));
    ({ state: s } = play(s, 0, { type: 'swapCards', cardIds: [id(s, 0, 0), id(s, 1, 0)] }));
    expect(s.players[0]!.spied).toEqual([]);
    expect(s.players[0]!.known).toEqual([]);
  });
});

describe('Joker — gift / curse', () => {
  it('gives one of your cards to an opponent, unknown to them', () => {
    let s = withEffect([['JK', 'QD', 'KD'], ['2C']], 'JK', [0]);
    ({ state: s } = play(s, 0, { type: 'moveCard', cardId: id(s, 0, 0), toPlayerId: 'p1' }));
    expect(handCodes(s, 0)).toEqual(['KD']);
    expect(handCodes(s, 1)).toEqual(['2C', 'QD']);
    expect(s.players[1]!.known).toEqual([id(s, 1, 0)]);
  });

  it('moves a card from one opponent to another', () => {
    let s = withEffect([['JK', 'QD'], ['2C', '3C'], ['4C']], 'JK', [0]);
    ({ state: s } = play(s, 0, { type: 'moveCard', cardId: id(s, 1, 0), toPlayerId: 'p2' }));
    expect(handCodes(s, 1)).toEqual(['3C']);
    expect(handCodes(s, 2)).toEqual(['4C', '2C']);
  });

  it('cannot give to yourself or back to the same player', () => {
    const s = withEffect([['JK', 'QD'], ['2C'], ['4C']], 'JK', [0]);
    rejects(s, 0, { type: 'moveCard', cardId: id(s, 1, 0), toPlayerId: 'p0' }, 'INVALID_TARGET');
    rejects(s, 0, { type: 'moveCard', cardId: id(s, 1, 0), toPlayerId: 'p1' }, 'INVALID_TARGET');
  });

  it('taking an opponent’s last card makes them win the round', () => {
    let s = withEffect([['JK', 'QD'], ['2C'], ['4C', '5C']], 'JK', [0]);
    const r = play(s, 0, { type: 'moveCard', cardId: id(s, 1, 0), toPlayerId: 'p2' });
    s = r.state;
    expect(eventTypes(r.events)).toContain('playerOut');
    expect(s.phase).toBe('roundOver');
    expect(s.lastResult?.winners).toEqual(['p1']);
  });
});

describe('effect lifecycle', () => {
  it('can be stopped early; the rest is wasted', () => {
    let s = withEffect([['7H', '7S', 'QD'], ['2C']], '7C', [0, 1]);
    ({ state: s } = play(s, 0, { type: 'endEffect' }));
    expect(s.effect).toBeNull();
    rejects(s, 0, { type: 'endEffect' }, 'NO_EFFECT');
  });

  it('ends by itself when there is nothing left to target', () => {
    // Two stacked 10s but the only opponent has a single card.
    let s = withEffect([['10H', '10S', 'QD'], ['2C']], '10C', [0, 1]);
    ({ state: s } = play(s, 0, { type: 'spy', cardId: id(s, 1, 0) }));
    expect(s.effect).not.toBeNull(); // the same card may be spied again
    ({ state: s } = play(s, 0, { type: 'endEffect' }));
    expect(s.effect).toBeNull();
  });

  it('is skipped entirely when it has no possible target', () => {
    // Peek with an empty hand: the slapped 7 was the last card.
    const s = table({ hands: [['7H'], ['2C']], top: '7C' });
    const r = play(s, 0, { type: 'slap', cardIds: [id(s, 0, 0)] });
    expect(eventTypes(r.events)).toEqual(['slapped', 'effectStarted', 'effectEnded', 'roundEnded']);
  });
});
