import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { LocalTable } from './game/LocalTable';
import './styles.css';

const OPPONENTS = 2;
// The table lives outside React so re-renders never restart or duplicate a game.
const table = new LocalTable(OPPONENTS, 'normal');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App table={table} initialOpponents={OPPONENTS} />
  </StrictMode>,
);
