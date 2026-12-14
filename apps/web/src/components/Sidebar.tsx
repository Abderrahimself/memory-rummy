import type { PlayerView } from '@memory-rummy/engine';
import { useState } from 'react';
import type { LogEntry, Speed } from '../game/LocalTable';

export interface Settings {
  opponents: number;
  speed: Speed;
  practice: boolean;
}

interface SidebarProps {
  view: PlayerView;
  log: LogEntry[];
  settings: Settings;
  onSpeedChange(speed: Speed): void;
  onPracticeChange(practice: boolean): void;
  onNewGame(opponents: number): void;
}

export function Sidebar({ view, log, settings, ...handlers }: SidebarProps) {
  const target = view.rules.targetScore;
  return (
    <aside className="side">
      <section className="panel">
        <h2>Totals · {target} ends the game</h2>
        {view.players.map((p) => (
          <div key={p.id} className="score">
            <span className="nm">{p.name}</span>
            <span className="pts">{p.score}</span>
            <div className="track">
              <div
                className={`fill ${p.score >= target * 0.75 ? 'hot' : ''}`}
                style={{ width: `${Math.min(100, (p.score / target) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2>Table log</h2>
        <ul className="log">
          {log.map((l) => (
            <li key={l.id} className={l.tone === 'plain' ? '' : l.tone}>
              {l.text}
            </li>
          ))}
        </ul>
      </section>
      <GamePanel settings={settings} {...handlers} />
      <RulesPanel />
    </aside>
  );
}

function GamePanel({
  settings,
  onSpeedChange,
  onPracticeChange,
  onNewGame,
}: Pick<SidebarProps, 'settings' | 'onSpeedChange' | 'onPracticeChange' | 'onNewGame'>) {
  // The opponent count only applies when a new game starts.
  const [opponents, setOpponents] = useState(settings.opponents);
  return (
    <section className="panel">
      <h2>Game</h2>
      <div className="field">
        <label htmlFor="optBots">Opponents</label>
        <select id="optBots" value={opponents} onChange={(e) => setOpponents(+e.target.value)}>
          {[1, 2, 3].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="optSpeed">Opponent speed</label>
        <select
          id="optSpeed"
          value={settings.speed}
          onChange={(e) => onSpeedChange(e.target.value as Speed)}
        >
          <option value="relaxed">Relaxed</option>
          <option value="normal">Normal</option>
          <option value="fast">Fast</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="optPractice">Practice mode</label>
        <input
          type="checkbox"
          id="optPractice"
          checked={settings.practice}
          onChange={(e) => onPracticeChange(e.target.checked)}
        />
      </div>
      <p className="hint-text">
        Practice mode keeps the cards you know face up, so you can learn the rules before training
        your memory.
      </p>
      <button
        className="btn primary"
        style={{ width: '100%' }}
        onClick={() => onNewGame(opponents)}
      >
        Start a new game
      </button>
    </section>
  );
}

function RulesPanel() {
  return (
    <details className="panel">
      <summary>Rules (v1.1)</summary>
      <div className="rules">
        <p>
          <b>Goal:</b> empty your hand. Everyone else adds the value of their cards to their total.
          The game ends when someone reaches 100. Lowest total wins.
        </p>
        <p>
          <b>Your turn:</b> draw, then either <b>swap</b> the drawn card with one of yours (the old
          card goes to the pile), <b>match</b> it with your cards of the same rank (all go to the
          pile), or <b>discard</b> it.
        </p>
        <p>
          <b>Slap:</b> at any moment, select your cards and slap them onto the pile if they match
          the top card's rank. If one is wrong, they all go back as unknown and you draw a penalty
          card.
        </p>
        <p>
          <b>Special cards</b> trigger whenever they hit the pile, except the starting card. Several
          played together stack.
        </p>
        <table>
          <tbody>
            <tr>
              <td>7</td>
              <td>Peek at one of your cards</td>
            </tr>
            <tr>
              <td>10</td>
              <td>Spy on one opponent card</td>
            </tr>
            <tr>
              <td>J</td>
              <td>Swap one card between two players</td>
            </tr>
            <tr>
              <td>Joker</td>
              <td>Move one card: yours to an opponent, or from one opponent to another</td>
            </tr>
          </tbody>
        </table>
        <p>
          <b>Values:</b> A = 1, 2–10 face value, J Q K = 10, K♥ = 0, Joker = 20.
        </p>
        <p>
          <b>Keys:</b> Space slaps, D draws, 1–9 select your cards.
        </p>
      </div>
    </details>
  );
}
