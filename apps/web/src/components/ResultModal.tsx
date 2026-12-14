import type { PlayerView } from '@memory-rummy/engine';
import { HUMAN_ID } from '../game/LocalTable';
import { Card } from './Card';

interface ResultModalProps {
  view: PlayerView;
  onNextRound(): void;
  onPlayAgain(): void;
}

export function ResultModal({ view, onNextRound, onPlayAgain }: ResultModalProps) {
  const result = view.lastResult;
  if ((view.phase !== 'roundOver' && view.phase !== 'gameOver') || !result) return null;

  const nameOf = (id: string) => view.players.find((p) => p.id === id)?.name ?? id;
  const winners = result.winners.map(nameOf);
  let title = `${winners.join(' and ')} ${winners.length > 1 || winners[0] === 'You' ? 'are' : 'is'} out`;
  let sub = `Round ${result.round} points are added to everyone's total.`;

  if (view.phase === 'gameOver' && view.gameOver) {
    const champs = view.gameOver.winners.map(nameOf);
    const losers = view.gameOver.losers.map((id) => (id === HUMAN_ID ? 'you' : nameOf(id)));
    const loserScore = view.players.find((p) => p.id === view.gameOver!.losers[0])?.score;
    title = champs.includes('You')
      ? champs.length > 1
        ? 'You share the win'
        : 'You win the game'
      : `${champs.join(' and ')} ${champs.length > 1 ? 'share the win' : 'wins the game'}`;
    sub = `${losers.join(' and ')} reached ${loserScore} points after round ${result.round}. Lowest total wins.`;
    sub = sub.charAt(0).toUpperCase() + sub.slice(1);
  }

  return (
    <div className="overlay">
      <div className="modal" role="dialog" aria-modal="true" aria-label="Round results">
        <h3>{title}</h3>
        <p className="sub">{sub}</p>
        <div className="res">
          <span className="h">Player</span>
          <span className="h">Cards left</span>
          <span className="h" style={{ textAlign: 'right' }}>
            Round
          </span>
          <span className="h tot-h" style={{ textAlign: 'right' }}>
            Total
          </span>
          {result.entries.map((entry) => {
            const won = result.winners.includes(entry.playerId);
            return (
              <div key={entry.playerId} style={{ display: 'contents' }}>
                <span className={won ? 'win' : ''}>{nameOf(entry.playerId)}</span>
                <div className="row-cards">
                  {entry.hand.length ? (
                    entry.hand.map((c) => <Card key={c.id} face={c} />)
                  ) : (
                    <span className="win">Out</span>
                  )}
                </div>
                <span className="num">+{entry.points}</span>
                <span className="num tot">{entry.total}</span>
              </div>
            );
          })}
        </div>
        <div className="btns">
          {view.phase === 'gameOver' ? (
            <button className="btn primary" onClick={onPlayAgain}>
              Play again
            </button>
          ) : (
            <button className="btn primary" onClick={onNextRound}>
              Deal the next round
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
