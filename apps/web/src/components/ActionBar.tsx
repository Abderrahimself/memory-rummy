import { cardLabel, effectOf, type PlayerView } from '@memory-rummy/engine';
import type { ReactNode } from 'react';
import { HUMAN_ID } from '../game/LocalTable';
import type { Controls } from '../game/useControls';

const EFFECT_NAMES = { peek: 'Peek', spy: 'Spy', swap: 'Swap', gift: 'Gift / Curse' } as const;

function Status({ view, controls }: { view: PlayerView; controls: Controls }) {
  const me = view.players.find((p) => p.id === HUMAN_ID)!;
  let main: ReactNode;
  let small: ReactNode = null;

  if (view.phase === 'look') {
    const n = view.rules.peekCount;
    main = `Tap ${n} of your ${me.hand.length} cards to look at them.`;
    small = `Memorize them. They turn face down when you start. ${me.lookedCount}/${n} chosen.`;
  } else if (view.phase !== 'play') {
    main = 'Round over.';
  } else if (controls.myEffect) {
    const e = controls.myEffect;
    const k = e.total - e.remaining + 1;
    const of = e.total > 1 ? ` ${Math.min(k, e.total)} of ${e.total}` : '';
    const name = EFFECT_NAMES[e.type] + of;
    main = {
      peek: `${name}: tap one of your cards to look at it.`,
      spy: `${name}: tap an opponent's card to look at it.`,
      swap: controls.effectPick
        ? `${name}: tap a card from a different player.`
        : `${name}: tap the first card, from any player.`,
      gift: controls.effectPick
        ? `${name}: choose who receives the card.`
        : `${name}: tap one of your cards, or an opponent's card.`,
    }[e.type];
  } else if (view.effect) {
    main = 'A special card is resolving…';
  } else if (view.turnPlayerId === HUMAN_ID) {
    if (view.step === 'draw') {
      main = 'Your turn. Draw a card.';
      small = 'You can slap at any time: select matching cards, then press Slap or tap the pile.';
    } else if (view.drawn?.card) {
      const n = controls.selected.size;
      main = `You drew ${cardLabel(view.drawn.card)}. Keep it, match it, or discard it.`;
      small =
        (n
          ? `${n} card${n > 1 ? 's' : ''} selected.`
          : 'Select cards from your hand to swap or match.') +
        (effectOf(view.drawn.card.rank) ? ' Discarding a special card uses its power.' : '');
    } else {
      main = 'Finishing your turn…';
    }
  } else {
    const name = view.players.find((p) => p.id === view.turnPlayerId)?.name;
    const n = controls.selected.size;
    main = `${name}'s turn.`;
    small = n
      ? `${n} selected. Slap when the top card matches.`
      : 'Select cards you remember to be ready to slap.';
  }

  return (
    <p className="status">
      {main}
      {small && <small>{small}</small>}
    </p>
  );
}

export function ActionBar({ view, controls }: { view: PlayerView; controls: Controls }) {
  const me = view.players.find((p) => p.id === HUMAN_ID)!;
  const buttons: ReactNode[] = [];
  const n = controls.selected.size;

  if (view.phase === 'look') {
    const done = me.lookedCount >= Math.min(view.rules.peekCount, me.hand.length);
    buttons.push(
      <button key="start" className="btn primary" onClick={controls.ready} disabled={!done}>
        I've memorized them
      </button>,
    );
  } else if (view.phase === 'play') {
    const effect = controls.myEffect;
    if (effect) {
      const pick = controls.effectPick;
      if (effect.type === 'gift' && pick) {
        for (const p of view.players) {
          if (p.id === HUMAN_ID || p.id === pick.playerId) continue;
          buttons.push(
            <button
              key={`give-${p.id}`}
              className="btn primary"
              onClick={() => controls.give(p.id)}
            >
              Give to {p.name}
            </button>,
          );
        }
      }
      buttons.push(
        <button key="done" className="btn" onClick={controls.endEffect}>
          {effect.remaining < effect.total ? 'Stop here' : 'Skip'}
        </button>,
      );
    } else {
      if (controls.isMyTurn && view.step === 'draw') {
        buttons.push(
          <button
            key="draw"
            className="btn primary"
            onClick={controls.draw}
            disabled={!controls.canDraw}
          >
            Draw<kbd>D</kbd>
          </button>,
        );
      }
      if (controls.canResolve) {
        buttons.push(
          <button key="swap" className="btn primary" onClick={controls.swapIn} disabled={n !== 1}>
            Keep it, swap with selected
          </button>,
          <button key="match" className="btn" onClick={controls.match} disabled={n < 1}>
            Match with selected
          </button>,
          <button key="discard" className="btn" onClick={controls.discard}>
            Discard it
          </button>,
        );
      }
      buttons.push(
        <button
          key="slap"
          className="btn slap"
          onClick={controls.slap}
          disabled={!controls.canSlap}
        >
          Slap{n > 1 ? ` ×${n}` : ''}
          <kbd>Space</kbd>
        </button>,
      );
    }
  }

  return (
    <div className="bar" aria-live="polite">
      <Status view={view} controls={controls} />
      {buttons.length > 0 && <div className="btns">{buttons}</div>}
    </div>
  );
}
