import type { CardId, GameEvent } from '@memory-rummy/engine';
import { useEffect, useState } from 'react';
import { HUMAN_ID, type LocalTable } from './LocalTable';

export interface TableEffects {
  /** Cards highlighted because they just changed hands or were spied on. */
  flash: ReadonlySet<CardId>;
  /** Cards the human just peeked/spied at, shown face up for a moment. */
  reveal: ReadonlySet<CardId>;
  /** Changes on every human false slap, to restart the shake animation. */
  shakeKey: number;
  shaking: boolean;
}

const FLASH_MS = 1400;
const REVEAL_MS = 2200;
const SHAKE_MS = 500;

/** Turns table events into short-lived visual effects. */
export function useTableEffects(table: LocalTable): TableEffects {
  const [flash, setFlash] = useState<ReadonlySet<CardId>>(new Set());
  const [reveal, setReveal] = useState<ReadonlySet<CardId>>(new Set());
  const [shake, setShake] = useState({ key: 0, on: false });

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const after = (ms: number, fn: () => void) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const pulse = (set: typeof setFlash, ids: (CardId | null)[], ms: number) => {
      const valid = ids.filter((id): id is CardId => id !== null);
      if (!valid.length) return;
      set((prev) => new Set([...prev, ...valid]));
      after(ms, () =>
        set((prev) => {
          const next = new Set(prev);
          valid.forEach((id) => next.delete(id));
          return next;
        }),
      );
    };

    const onEvents = (events: GameEvent[]) => {
      for (const e of events) {
        switch (e.type) {
          case 'roundStarted':
            setFlash(new Set());
            setReveal(new Set());
            break;
          case 'falseSlap':
          case 'matchFailed':
            pulse(setFlash, [e.penaltyCardId], FLASH_MS);
            if (e.playerId === HUMAN_ID) {
              setShake((s) => ({ key: s.key + 1, on: true }));
              after(SHAKE_MS, () => setShake((s) => ({ ...s, on: false })));
            }
            break;
          case 'cardsSwapped':
            pulse(setFlash, [e.a.cardId, e.b.cardId], FLASH_MS);
            break;
          case 'cardMoved':
            pulse(setFlash, [e.from.cardId], FLASH_MS);
            break;
          case 'peeked':
            if (e.playerId === HUMAN_ID) pulse(setReveal, [e.target.cardId], REVEAL_MS);
            break;
          case 'spied':
            if (e.playerId === HUMAN_ID) pulse(setReveal, [e.target.cardId], REVEAL_MS);
            else pulse(setFlash, [e.target.cardId], FLASH_MS);
            break;
        }
      }
    };
    const unsubscribe = table.subscribe(onEvents);
    return () => {
      unsubscribe();
      timers.forEach(clearTimeout);
    };
  }, [table]);

  return { flash, reveal, shakeKey: shake.key, shaking: shake.on };
}
