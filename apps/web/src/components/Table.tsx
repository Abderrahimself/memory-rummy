import type { CardView, PlayerId, PlayerView } from '@memory-rummy/engine';
import { HUMAN_ID } from '../game/LocalTable';
import type { Controls } from '../game/useControls';
import type { TableEffects } from '../game/useTableEffects';
import { Card } from './Card';

interface TableProps {
  view: PlayerView;
  controls: Controls;
  effects: TableEffects;
  practice: boolean;
}

export function Table(props: TableProps) {
  return (
    <div className="table">
      <Seats {...props} />
      <CenterPiles {...props} />
      <MyHand {...props} />
    </div>
  );
}

/** A card in someone's hand, with everything that decides how it looks and reacts. */
function HandCard({
  owner,
  slot,
  view,
  controls,
  effects,
  practice,
}: TableProps & { owner: PlayerId; slot: CardView }) {
  const me = view.players.find((p) => p.id === HUMAN_ID)!;
  const mine = owner === HUMAN_ID;
  const ended = view.phase === 'roundOver' || view.phase === 'gameOver';

  // Faces the human knows are in the view; the UI decides when to show them.
  let face = ended || effects.reveal.has(slot.id) ? slot.card : null;
  let hint = false;
  if (mine && view.phase === 'look' && slot.card) face = slot.card;
  if (!face && practice && slot.card) {
    face = slot.card;
    hint = true;
  }

  const classes: string[] = [];
  let clickable = false;
  if (view.phase === 'look') {
    clickable = mine && !slot.card && me.lookedCount < view.rules.peekCount;
  } else if (view.phase === 'play') {
    if (controls.myEffect) {
      clickable = controls.isTarget(owner, slot.id);
      if (clickable) classes.push('target');
      if (controls.effectPick?.cardId === slot.id) classes.push('first');
    } else {
      clickable = mine;
    }
  }
  if (clickable) classes.push('pick');
  if (mine && !controls.myEffect && controls.selected.has(slot.id)) classes.push('sel');
  if (effects.flash.has(slot.id)) classes.push('flash');
  if (hint) classes.push('hint');

  return (
    <Card
      face={face}
      className={classes.join(' ')}
      onActivate={clickable ? () => controls.onCard(owner, slot.id) : undefined}
    />
  );
}

function Seats(props: TableProps) {
  const { view } = props;
  return (
    <div className="seats">
      {view.players
        .filter((p) => p.id !== HUMAN_ID)
        .map((p) => {
          const active = view.phase === 'play' && view.turnPlayerId === p.id;
          return (
            <section key={p.id} className={`seat ${active ? 'active' : ''}`}>
              <header>
                <b>{p.name}</b>
                <span>
                  {p.hand.length} card{p.hand.length === 1 ? '' : 's'} · {p.score} pts
                </span>
                {active && view.drawn && <span className="chip">holding a drawn card</span>}
                {active && !view.drawn && <span className="chip ghost">turn</span>}
              </header>
              <div className="minis">
                {p.hand.map((slot) => (
                  <HandCard key={slot.id} {...props} owner={p.id} slot={slot} />
                ))}
              </div>
            </section>
          );
        })}
    </div>
  );
}

function CenterPiles({ view, controls }: TableProps) {
  const [under2, under, top] = [
    view.discardTop[view.discardTop.length - 3],
    view.discardTop[view.discardTop.length - 2],
    view.discardTop[view.discardTop.length - 1],
  ];
  const drawerName = view.players.find((p) => p.id === view.drawn?.playerId)?.name;
  const myDraw = view.drawn?.playerId === HUMAN_ID;

  return (
    <div className="center">
      <div className="pilebox">
        <button
          className={`deckbtn ${controls.canDraw ? 'ready' : ''}`}
          onClick={controls.draw}
          disabled={!controls.canDraw}
          aria-label="Draw a card"
        >
          <div className="stack">
            {view.drawPileCount ? (
              <Card face={null} className="top" />
            ) : (
              <div className="drawnslot" />
            )}
          </div>
        </button>
        <span className="cap">
          Draw · <span className="count">{view.drawPileCount}</span>
        </span>
      </div>
      <div className="pilebox">
        <button
          className={`pilebtn ${controls.canSlap ? 'armed' : ''}`}
          onClick={controls.slap}
          disabled={!controls.canSlap}
          aria-label="Slap selected cards on the discard pile"
        >
          <div className="stack">
            {under2 && <Card face={under2} className="under2" />}
            {under && <Card face={under} className="under" />}
            {/* Keyed by id so the landing animation replays for every new top card. */}
            {top && <Card key={top.id} face={top} className="top land" />}
          </div>
        </button>
        <span className="cap">Discard pile</span>
      </div>
      <div className="pilebox">
        <div className="stack">
          {view.drawn && view.phase === 'play' ? (
            <Card face={view.drawn.card} />
          ) : (
            <div className="drawnslot" />
          )}
        </div>
        <span className="cap">
          {!view.drawn || view.phase !== 'play'
            ? 'Drawn card'
            : myDraw
              ? 'Your drawn card'
              : `${drawerName}'s drawn card`}
        </span>
      </div>
    </div>
  );
}

function MyHand(props: TableProps) {
  const { view, controls, effects } = props;
  const me = view.players.find((p) => p.id === HUMAN_ID)!;
  return (
    <div className={`me ${controls.isMyTurn ? 'active' : ''}`}>
      <div className="me-head">
        <b>You</b>
        <span>
          {me.hand.length} card{me.hand.length === 1 ? '' : 's'} · {me.score} pts
        </span>
        {controls.isMyTurn && <span className="chip">your turn</span>}
      </div>
      <div key={effects.shakeKey} className={`hand ${effects.shaking ? 'shake' : ''}`}>
        {me.hand.map((slot, i) => (
          <div key={slot.id} className="slot">
            <HandCard {...props} owner={HUMAN_ID} slot={slot} />
            <span className="n">{i + 1}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
