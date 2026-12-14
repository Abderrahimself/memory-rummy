import type { Action, CardId, PlayerId, PlayerView } from '@memory-rummy/engine';
import { useState } from 'react';
import { HUMAN_ID, type LocalTable } from './LocalTable';

export interface EffectPick {
  playerId: PlayerId;
  cardId: CardId;
}

export interface Controls {
  /** Selected cards in the human's hand (for slaps, swaps and matches). */
  selected: ReadonlySet<CardId>;
  /** First card picked for a Swap or Gift effect. */
  effectPick: EffectPick | null;
  myEffect: PlayerView['effect'];
  isMyTurn: boolean;
  canDraw: boolean;
  canSlap: boolean;
  canResolve: boolean;
  /** Whether a card can be chosen for the human's current effect. */
  isTarget(playerId: PlayerId, cardId: CardId): boolean;
  onCard(playerId: PlayerId, cardId: CardId): void;
  draw(): void;
  slap(): void;
  swapIn(): void;
  match(): void;
  discard(): void;
  endEffect(): void;
  give(toPlayerId: PlayerId): void;
  ready(): void;
  nextRound(): void;
}

/** UI state and handlers that turn clicks into engine actions. */
export function useControls(table: LocalTable, view: PlayerView): Controls {
  const [rawSelected, setSelected] = useState<ReadonlySet<CardId>>(new Set());
  const [rawPick, setPick] = useState<EffectPick | null>(null);

  const me = view.players.find((p) => p.id === HUMAN_ID)!;
  // Forget selections of cards that have left the hand.
  const selected = new Set(me.hand.filter((c) => rawSelected.has(c.id)).map((c) => c.id));
  const myEffect = view.effect?.playerId === HUMAN_ID ? view.effect : null;
  const effectPick = myEffect ? rawPick : null;

  const playing = view.phase === 'play';
  const isMyTurn = playing && view.turnPlayerId === HUMAN_ID;
  const canDraw = isMyTurn && view.step === 'draw' && !view.effect;
  const canResolve = isMyTurn && view.step === 'resolve' && !!view.drawn && !view.effect;
  const canSlap = playing && !view.effect && selected.size > 0;

  const act = (action: Action) => table.act(action);
  const takeSelected = () => {
    const ids = [...selected];
    setSelected(new Set());
    return ids;
  };

  const isTarget = (playerId: PlayerId, cardId: CardId): boolean => {
    if (!myEffect) return false;
    const mine = playerId === HUMAN_ID;
    switch (myEffect.type) {
      case 'peek':
        return mine;
      case 'spy':
        return !mine;
      case 'swap':
        return !effectPick || effectPick.playerId !== playerId || effectPick.cardId === cardId;
      case 'gift':
        if (effectPick) return effectPick.cardId === cardId;
        return mine || view.players.length >= 3;
    }
  };

  const onEffectCard = (playerId: PlayerId, cardId: CardId) => {
    if (!myEffect || !isTarget(playerId, cardId)) return;
    const samePick = effectPick?.cardId === cardId;
    switch (myEffect.type) {
      case 'peek':
        act({ type: 'peek', cardId });
        break;
      case 'spy':
        act({ type: 'spy', cardId });
        break;
      case 'swap':
        if (!effectPick || samePick) {
          setPick(samePick ? null : { playerId, cardId });
        } else {
          act({ type: 'swapCards', cardIds: [effectPick.cardId, cardId] });
          setPick(null);
        }
        break;
      case 'gift':
        setPick(samePick ? null : { playerId, cardId });
        break;
    }
  };

  return {
    selected,
    effectPick,
    myEffect,
    isMyTurn,
    canDraw,
    canSlap,
    canResolve,
    isTarget,
    onCard(playerId, cardId) {
      if (view.phase === 'look') {
        const card = me.hand.find((c) => c.id === cardId);
        if (playerId === HUMAN_ID && card && !card.card && me.lookedCount < view.rules.peekCount) {
          act({ type: 'lookAt', cardId });
        }
        return;
      }
      if (!playing) return;
      if (myEffect) return onEffectCard(playerId, cardId);
      if (playerId !== HUMAN_ID) return;
      const next = new Set(selected);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      setSelected(next);
    },
    draw() {
      if (canDraw) act({ type: 'draw' });
    },
    slap() {
      if (canSlap) act({ type: 'slap', cardIds: takeSelected() });
    },
    swapIn() {
      if (canResolve && selected.size === 1) {
        act({ type: 'swapDrawn', cardId: takeSelected()[0]! });
      }
    },
    match() {
      if (canResolve && selected.size > 0) act({ type: 'matchDrawn', cardIds: takeSelected() });
    },
    discard() {
      if (canResolve) act({ type: 'discardDrawn' });
    },
    endEffect() {
      setPick(null);
      act({ type: 'endEffect' });
    },
    give(toPlayerId) {
      if (!effectPick) return;
      act({ type: 'moveCard', cardId: effectPick.cardId, toPlayerId });
      setPick(null);
    },
    ready() {
      act({ type: 'ready' });
    },
    nextRound() {
      act({ type: 'nextRound' });
    },
  };
}
