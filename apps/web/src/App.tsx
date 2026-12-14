import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ActionBar } from './components/ActionBar';
import { ResultModal } from './components/ResultModal';
import { Sidebar, type Settings } from './components/Sidebar';
import { Table } from './components/Table';
import { HUMAN_ID, type LocalTable } from './game/LocalTable';
import { useControls, type Controls } from './game/useControls';
import { useTableEffects } from './game/useTableEffects';

export function App({ table, initialOpponents }: { table: LocalTable; initialOpponents: number }) {
  const { view, log } = useSyncExternalStore(table.subscribe, table.getSnapshot);
  const effects = useTableEffects(table);
  const controls = useControls(table, view);
  const [settings, setSettings] = useState<Settings>({
    opponents: initialOpponents,
    speed: table.getSpeed(),
    practice: false,
  });
  useKeyboard(
    controls,
    view.players.find((p) => p.id === HUMAN_ID)!.hand.map((c) => c.id),
  );

  const newGame = (opponents: number) => {
    setSettings((s) => ({ ...s, opponents }));
    table.newGame(opponents);
  };

  return (
    <div className="app">
      <header className="top">
        <h1>
          Memory <span>Rummy</span>
        </h1>
        <div className="round">
          Round <b>{view.round}</b> · {view.players.length} players · {view.drawPileCount} cards in
          the draw pile
        </div>
      </header>
      <main className="layout">
        <div>
          <Table view={view} controls={controls} effects={effects} practice={settings.practice} />
          <ActionBar view={view} controls={controls} />
        </div>
        <Sidebar
          view={view}
          log={log}
          settings={settings}
          onSpeedChange={(speed) => {
            table.setSpeed(speed);
            setSettings((s) => ({ ...s, speed }));
          }}
          onPracticeChange={(practice) => setSettings((s) => ({ ...s, practice }))}
          onNewGame={newGame}
        />
      </main>
      <ResultModal
        view={view}
        onNextRound={controls.nextRound}
        onPlayAgain={() => newGame(settings.opponents)}
      />
    </div>
  );
}

/** Space slaps, D draws, 1–9 select your cards. */
function useKeyboard(controls: Controls, handIds: number[]) {
  const latest = useRef({ controls, handIds });
  useEffect(() => {
    latest.current = { controls, handIds };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, select, textarea')) return;
      const { controls, handIds } = latest.current;
      if (e.code === 'Space') {
        if (target.closest('button, [role="button"]')) return;
        e.preventDefault();
        controls.slap();
      } else if (e.key === 'd' || e.key === 'D') {
        controls.draw();
      } else if (/^[1-9]$/.test(e.key)) {
        const id = handIds[Number(e.key) - 1];
        if (id !== undefined) controls.onCard(HUMAN_ID, id);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
