import type { CardId, EffectType } from '../cards';
import type { GameState, PlayerId, PlayerState } from '../types';
import { addId, emit, fail, locateCard, removeId, type Ctx } from './context';
import { afterPlay } from './flow';

/** Whether the effect can still do anything for this player. */
export function hasTargets(state: GameState, playerId: PlayerId, type: EffectType): boolean {
  const me = state.players.find((p) => p.id === playerId);
  if (!me) return false;
  const others = state.players.filter((p) => p !== me);
  switch (type) {
    case 'peek':
      return me.hand.length > 0;
    case 'spy':
      return others.some((p) => p.hand.length > 0);
    case 'swap':
      return state.players.filter((p) => p.hand.length > 0).length >= 2;
    case 'gift':
      // Give one of yours to an opponent, or move a card between two opponents.
      return (
        (me.hand.length > 0 && others.length > 0) ||
        (others.length >= 2 && others.some((p) => p.hand.length > 0))
      );
  }
}

export function startEffect(
  ctx: Ctx,
  player: PlayerState,
  type: EffectType,
  count: number,
  endsTurn: boolean,
): void {
  ctx.state.effect = { playerId: player.id, type, total: count, remaining: count, endsTurn };
  emit(ctx, { type: 'effectStarted', playerId: player.id, effect: type, count });
  if (!hasTargets(ctx.state, player.id, type)) finishEffect(ctx);
}

export function finishEffect(ctx: Ctx): void {
  const effect = ctx.state.effect;
  if (!effect) return;
  ctx.state.effect = null;
  emit(ctx, { type: 'effectEnded', playerId: effect.playerId, effect: effect.type });
  afterPlay(ctx, effect.endsTurn);
}

/** Uses up one stacked effect and finishes when nothing is left to do. */
function useOne(ctx: Ctx): void {
  const effect = ctx.state.effect;
  if (!effect) return;
  effect.remaining--;
  if (effect.remaining <= 0 || !hasTargets(ctx.state, effect.playerId, effect.type)) {
    finishEffect(ctx);
  }
}

function requireEffect(ctx: Ctx, me: PlayerState, type: EffectType): void {
  const effect = ctx.state.effect;
  if (!effect || effect.playerId !== me.id) fail('NO_EFFECT', 'You have no effect to use.');
  if (effect.type !== type)
    fail('NO_EFFECT', `Your current effect is ${effect.type}, not ${type}.`);
}

function findCard(ctx: Ctx, cardId: CardId) {
  const found = locateCard(ctx.state, cardId);
  if (!found) fail('INVALID_CARD', 'That card is not in anyone’s hand.');
  return found;
}

/** 7 — look at one of your own cards. */
export function peek(ctx: Ctx, me: PlayerState, cardId: CardId): void {
  requireEffect(ctx, me, 'peek');
  const { player, index } = findCard(ctx, cardId);
  if (player !== me) fail('INVALID_TARGET', 'Peek at one of your own cards.');
  addId(me.known, cardId);
  emit(ctx, { type: 'peeked', playerId: me.id, target: { playerId: me.id, cardId, index } });
  useOne(ctx);
}

/** 10 — look at an opponent's card. */
export function spy(ctx: Ctx, me: PlayerState, cardId: CardId): void {
  requireEffect(ctx, me, 'spy');
  const { player, index } = findCard(ctx, cardId);
  if (player === me) fail('INVALID_TARGET', 'Spy on an opponent’s card.');
  addId(me.spied, cardId);
  emit(ctx, { type: 'spied', playerId: me.id, target: { playerId: player.id, cardId, index } });
  useOne(ctx);
}

/** J — swap two cards held by different players. Both become unknown to their new holders. */
export function swapCards(ctx: Ctx, me: PlayerState, cardIds: readonly CardId[]): void {
  requireEffect(ctx, me, 'swap');
  const [idA, idB] = cardIds;
  if (cardIds.length !== 2 || idA === undefined || idB === undefined) {
    fail('INVALID_TARGET', 'Choose exactly two cards.');
  }
  const a = findCard(ctx, idA);
  const b = findCard(ctx, idB);
  if (a.player === b.player) fail('INVALID_TARGET', 'Swap cards from two different players.');

  a.player.hand[a.index] = b.card;
  b.player.hand[b.index] = a.card;
  for (const holder of [a.player, b.player]) {
    removeId(holder.known, a.card.id);
    removeId(holder.known, b.card.id);
  }
  // A card you spied on is now in your own hand, face down and unknown.
  removeId(a.player.spied, b.card.id);
  removeId(b.player.spied, a.card.id);
  emit(ctx, {
    type: 'cardsSwapped',
    playerId: me.id,
    a: { playerId: a.player.id, cardId: a.card.id, index: a.index },
    b: { playerId: b.player.id, cardId: b.card.id, index: b.index },
  });
  useOne(ctx);
}

/** Joker — give one of your cards to an opponent, or move a card between two opponents. */
export function moveCard(ctx: Ctx, me: PlayerState, cardId: CardId, toPlayerId: PlayerId): void {
  requireEffect(ctx, me, 'gift');
  const from = findCard(ctx, cardId);
  const to = ctx.state.players.find((p) => p.id === toPlayerId);
  if (!to) fail('INVALID_TARGET', 'Unknown recipient.');
  if (to === me) fail('INVALID_TARGET', 'You cannot give a card to yourself.');
  if (to === from.player) fail('INVALID_TARGET', 'Give the card to a different player.');

  from.player.hand.splice(from.index, 1);
  removeId(from.player.known, cardId);
  to.hand.push(from.card);
  removeId(to.known, cardId);
  removeId(to.spied, cardId);
  emit(ctx, {
    type: 'cardMoved',
    playerId: me.id,
    from: { playerId: from.player.id, cardId, index: from.index },
    toPlayerId: to.id,
  });
  if (from.player.hand.length === 0) emit(ctx, { type: 'playerOut', playerId: from.player.id });
  useOne(ctx);
}

export function endEffect(ctx: Ctx, me: PlayerState): void {
  if (ctx.state.effect?.playerId !== me.id) fail('NO_EFFECT', 'You have no effect to use.');
  finishEffect(ctx);
}
