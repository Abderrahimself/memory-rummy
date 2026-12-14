import { Bot, type SlapPlan } from '@memory-rummy/bots';
import {
  applyAction,
  createGame,
  getPlayerView,
  type Action,
  type ActionResult,
  type GameEvent,
  type GameState,
  type PlayerId,
  type PlayerView,
  type Rank,
} from '@memory-rummy/engine';
import { describeEvent, type LogLine } from './describe';

export const HUMAN_ID: PlayerId = 'you';
const BOT_NAMES = ['Salma', 'Idris', 'Nora', 'Karim', 'Lina'];

export type Speed = 'relaxed' | 'normal' | 'fast';

/** Bot timing in ms: pause before each turn step, and slap reaction range. */
const SPEEDS: Record<Speed, { turn: number; react: [number, number] }> = {
  relaxed: { turn: 1500, react: [1900, 3300] },
  normal: { turn: 1000, react: [1100, 2300] },
  fast: { turn: 650, react: [600, 1300] },
};

export interface LogEntry extends LogLine {
  id: number;
}

export interface TableSnapshot {
  view: PlayerView;
  log: LogEntry[];
}

type Listener = (events: GameEvent[]) => void;

/**
 * Hosts a game in the browser: one human against bots. It owns the
 * authoritative state, runs the engine, and decides *when* bots act.
 * It has no UI code, so the same role can later be played by a server.
 */
export class LocalTable {
  private state!: GameState;
  private bots = new Map<PlayerId, Bot>();
  private listeners = new Set<Listener>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private epoch = 0;
  private log: LogEntry[] = [];
  private logId = 0;
  private lastTopId: number | null = null;
  private snapshot!: TableSnapshot;

  constructor(
    opponents: number,
    private speed: Speed,
  ) {
    this.newGame(opponents);
  }

  getSpeed(): Speed {
    return this.speed;
  }

  /** Changes how fast bots act, from their next move on. */
  setSpeed(speed: Speed): void {
    this.speed = speed;
  }

  // ---- Public API (used by the UI) ---------------------------------------------------

  newGame(opponents: number): void {
    this.clearTimers();
    this.log = [];
    const players = [
      { id: HUMAN_ID, name: 'You' },
      ...BOT_NAMES.slice(0, opponents).map((name, i) => ({ id: `bot${i + 1}`, name })),
    ];
    this.bots = new Map(players.slice(1).map((p) => [p.id, new Bot(p.id)]));
    const { state, events } = createGame({
      players,
      seed: Math.floor(Math.random() * 2 ** 31),
    });
    this.state = state;
    this.commit(events);
  }

  /** The human player's action. */
  act(action: Action): ActionResult {
    return this.apply(HUMAN_ID, action);
  }

  getSnapshot = (): TableSnapshot => this.snapshot;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  dispose(): void {
    this.clearTimers();
    this.listeners.clear();
  }

  // ---- Core ----------------------------------------------------------------------------

  private apply(playerId: PlayerId, action: Action): ActionResult {
    const result = applyAction(this.state, playerId, action);
    if (result.ok) {
      this.state = result.state;
      this.commit(result.events);
    }
    return result;
  }

  private commit(events: GameEvent[]): void {
    const nameOf = (id: PlayerId) => this.state.players.find((p) => p.id === id)?.name ?? id;
    for (const event of events) {
      const line = describeEvent(event, HUMAN_ID, nameOf);
      if (line) this.log.unshift({ ...line, id: ++this.logId });
    }
    this.log = this.log.slice(0, 80);
    this.snapshot = { view: getPlayerView(this.state, HUMAN_ID), log: this.log };
    for (const listener of this.listeners) listener(events);
    this.scheduleBots(events);
  }

  private viewFor(id: PlayerId): PlayerView {
    return getPlayerView(this.state, id);
  }

  // ---- Bots ----------------------------------------------------------------------------

  private scheduleBots(events: GameEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'roundStarted':
          this.clearTimers();
          this.lastTopId = null;
          this.botsLook();
          break;
        case 'turnStarted':
          if (this.bots.has(event.playerId)) this.botTurn(event.playerId);
          break;
        case 'effectStarted':
          if (this.bots.has(event.playerId)) {
            const id = event.playerId;
            this.later(() => this.botEffect(id), 650);
          }
          break;
        case 'roundEnded':
          this.clearTimers();
          break;
      }
    }
    // Every new top card is a chance for bots to slap.
    const top = this.state.discard[this.state.discard.length - 1];
    if (this.state.phase === 'play' && top && top.id !== this.lastTopId) {
      this.lastTopId = top.id;
      this.scheduleBotSlaps(top.rank);
    }
  }

  private botsLook(): void {
    for (const [id, bot] of this.bots) {
      for (const cardId of bot.chooseLookCards(this.viewFor(id))) {
        this.apply(id, { type: 'lookAt', cardId });
      }
      this.apply(id, { type: 'ready' });
    }
  }

  private botTurn(id: PlayerId): void {
    const bot = this.bots.get(id)!;
    bot.onTurnStart(this.viewFor(id));
    const isStep = (step: 'draw' | 'resolve') =>
      this.state.players[this.state.turn]?.id === id && this.state.step === step;
    const pause = SPEEDS[this.speed].turn;

    this.later(
      () =>
        this.whenFree(() => {
          if (!isStep('draw')) return;
          this.apply(id, { type: 'draw' });
          if (!isStep('resolve')) return;
          this.later(
            () =>
              this.whenFree(() => {
                if (!isStep('resolve')) return;
                const result = this.apply(id, bot.decideResolve(this.viewFor(id)));
                if (!result.ok) this.apply(id, { type: 'discardDrawn' });
              }),
            pause * 1.1,
          );
        }),
      pause,
    );
  }

  private scheduleBotSlaps(rank: Rank): void {
    const [lo, hi] = SPEEDS[this.speed].react;
    for (const [id, bot] of this.bots) {
      const plan = bot.planSlap(this.viewFor(id));
      if (!plan) continue;
      const delay = (lo + Math.random() * (hi - lo)) * (plan.kind === 'blind' ? 1.3 : 1);
      this.later(() => this.tryBotSlap(id, rank, plan, 0), delay);
    }
  }

  private tryBotSlap(id: PlayerId, rank: Rank, plan: SlapPlan, tries: number): void {
    if (this.state.phase !== 'play') return;
    const top = this.state.discard[this.state.discard.length - 1];
    if (top?.rank !== rank) return;
    if (this.state.effect) {
      if (tries < 12) this.later(() => this.tryBotSlap(id, rank, plan, tries + 1), 250);
      return;
    }
    const cardIds = this.bots.get(id)!.slapCards(this.viewFor(id), plan);
    if (cardIds.length) this.apply(id, { type: 'slap', cardIds });
  }

  private botEffect(id: PlayerId): void {
    const bot = this.bots.get(id)!;
    for (let i = 0; i < 20 && this.state.effect?.playerId === id; i++) {
      const result = this.apply(id, bot.decideEffect(this.viewFor(id)));
      if (!result.ok) {
        this.apply(id, { type: 'endEffect' });
        break;
      }
    }
  }

  // ---- Timers --------------------------------------------------------------------------

  /** Runs `fn` after `ms`, unless the round or game changed in the meantime. */
  private later(fn: () => void, ms: number): void {
    const epoch = this.epoch;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (epoch === this.epoch) fn();
    }, ms);
    this.timers.add(timer);
  }

  /** Runs `fn` once no special card is resolving. */
  private whenFree(fn: () => void): void {
    if (this.state.phase !== 'play') return;
    if (this.state.effect) this.later(() => this.whenFree(fn), 200);
    else fn();
  }

  private clearTimers(): void {
    this.epoch++;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
  }
}
