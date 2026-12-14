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

describe('slap', () => {
  it('any player can slap matching cards out of turn', () => {
    const s = table({ hands: [['2H'], ['9S', 'KD']], top: '9C' });
    const { state, events } = play(s, 1, { type: 'slap', cardIds: [id(s, 1, 0)] });
    expect(eventTypes(events)).toEqual(['slapped']);
    expect(handCodes(state, 1)).toEqual(['KD']);
    expect(topCode(state)).toBe('9S');
    expect(state.turn).toBe(0); // play resumes with the same player
  });

  it('can slap several cards of the same rank at once', () => {
    const s = table({ hands: [['2H'], ['9S', '9D', 'KD']], top: '9C' });
    const { state } = play(s, 1, { type: 'slap', cardIds: [id(s, 1, 0), id(s, 1, 1)] });
    expect(handCodes(state, 1)).toEqual(['KD']);
  });

  it('can slap in the middle of another player’s turn', () => {
    const s = table({ hands: [['2H'], ['QS', 'KD']], draw: ['QC'] });
    let { state } = play(s, 0, { type: 'draw' });
    ({ state } = play(state, 0, { type: 'discardDrawn' }));
    ({ state } = play(state, 1, { type: 'slap', cardIds: [id(state, 1, 0)] }));
    expect(handCodes(state, 1)).toEqual(['KD']);
  });

  it('a false slap returns every slapped card unknown and adds a penalty card', () => {
    const s = table({ hands: [['2H'], ['9S', '4D', 'KD']], top: '9C', draw: ['JS'] });
    const { state, events } = play(s, 1, { type: 'slap', cardIds: [id(s, 1, 0), id(s, 1, 1)] });
    expect(eventTypes(events)).toEqual(['falseSlap']);
    expect(handCodes(state, 1)).toEqual(['9S', '4D', 'KD', 'JS']);
    expect(state.players[1]!.known).toEqual([id(s, 1, 2)]);
    expect(topCode(state)).toBe('9C');
    expect(cardCount(state)).toBe(cardCount(s));
  });

  it('slapping a special card triggers its effect without ending the turn', () => {
    const s = table({
      hands: [
        ['2H', '3H'],
        ['JS', 'KD'],
      ],
      top: 'JC',
    });
    let { state } = play(s, 1, { type: 'slap', cardIds: [id(s, 1, 0)] });
    expect(state.effect).toMatchObject({ playerId: 'p1', type: 'swap', endsTurn: false });
    ({ state } = play(state, 1, {
      type: 'swapCards',
      cardIds: [id(state, 0, 0), id(state, 1, 0)],
    }));
    expect(state.turn).toBe(0);
    expect(state.step).toBe('draw');
  });

  it('nobody can slap while an effect is being used', () => {
    const s = table({ hands: [['2H'], ['10S', '10D']], top: '10C' });
    const { state } = play(s, 1, { type: 'slap', cardIds: [id(s, 1, 0)] });
    rejects(state, 0, { type: 'slap', cardIds: [id(state, 0, 0)] }, 'EFFECT_PENDING');
    rejects(state, 0, { type: 'draw' }, 'EFFECT_PENDING');
  });

  it('rejects cards that are not yours or chosen twice', () => {
    const s = table({ hands: [['9H'], ['9S']], top: '9C' });
    rejects(s, 0, { type: 'slap', cardIds: [id(s, 1, 0)] }, 'INVALID_CARD');
    rejects(s, 0, { type: 'slap', cardIds: [id(s, 0, 0), id(s, 0, 0)] }, 'INVALID_CARD');
    rejects(s, 0, { type: 'slap', cardIds: [] }, 'INVALID_CARD');
  });
});
