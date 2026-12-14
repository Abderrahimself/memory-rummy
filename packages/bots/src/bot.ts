import {
  cardValue,
  effectOf,
  type Action,
  type Card,
  type CardId,
  type CardView,
  type PlayerId,
  type PlayerSummary,
  type PlayerView,
} from '@memory-rummy/engine';

/** Returns a float in [0, 1). Inject a seeded one for reproducible tests. */
export type Rng = () => number;

/** What a bot wants to do when a new card lands on the discard pile. */
export type SlapPlan =
  /** It remembers a matching card: slap all remembered matches. */
  | { kind: 'match' }
  /** A rare bluff/mistake: slap an unknown card and hope. */
  | { kind: 'blind'; cardId: CardId };

export interface BotPersonality {
  /** Chance, at the start of each of its turns, to forget one remembered card. */
  forgetChance: number;
  /** Chance to slap a random unknown card when a new card hits the pile. */
  blindSlapChance: number;
}

export const DEFAULT_PERSONALITY: BotPersonality = { forgetChance: 0.06, blindSlapChance: 0.025 };

type KnownCard = CardView & { card: Card };

/**
 * A computer player. It only ever looks at its own PlayerView, so it knows
 * exactly what a human in its seat would know (and sometimes forgets some of it).
 * It decides *what* to do; the table that hosts it decides *when*.
 */
export class Bot {
  private forgotten = new Set<CardId>();
  private round = -1;

  constructor(
    readonly playerId: PlayerId,
    private readonly rng: Rng = Math.random,
    private readonly personality: BotPersonality = DEFAULT_PERSONALITY,
  ) {}

  // ---- Look phase -----------------------------------------------------------

  /** Picks which dealt cards to look at. */
  chooseLookCards(view: PlayerView): CardId[] {
    this.syncRound(view);
    const hand = this.me(view).hand.map((c) => c.id);
    return this.shuffled(hand).slice(0, view.rules.peekCount);
  }

  // ---- Turn -------------------------------------------------------------------

  /** Called when the bot's turn starts; it may forget a card. */
  onTurnStart(view: PlayerView): void {
    this.syncRound(view);
    const known = this.known(view);
    if (known.length && this.rng() < this.personality.forgetChance) {
      this.forgotten.add(this.pick(known).id);
    }
  }

  /** Chooses option A, B or C for the drawn card. */
  decideResolve(view: PlayerView): Action {
    const drawn = view.drawn?.card;
    if (!drawn) return { type: 'discardDrawn' };
    const known = this.known(view);
    const unknown = this.unknown(view);

    const matches = known.filter((c) => c.card.rank === drawn.rank);
    if (matches.length) return { type: 'matchDrawn', cardIds: matches.map((c) => c.id) };
    // Discarding a special card uses its power without ever holding it.
    if (effectOf(drawn.rank)) return { type: 'discardDrawn' };

    const value = cardValue(drawn);
    const worst = [...known].sort((a, b) => cardValue(b.card) - cardValue(a.card))[0];
    if (worst && cardValue(worst.card) - value >= 3) return { type: 'swapDrawn', cardId: worst.id };
    if (unknown.length && value <= 4) return { type: 'swapDrawn', cardId: this.pick(unknown).id };
    return { type: 'discardDrawn' };
  }

  // ---- Slaps --------------------------------------------------------------------

  /** Called when a new card lands on the pile. */
  planSlap(view: PlayerView): SlapPlan | null {
    const top = view.discardTop[view.discardTop.length - 1];
    if (!top) return null;
    if (this.known(view).some((c) => c.card.rank === top.rank)) return { kind: 'match' };
    const unknown = this.unknown(view);
    if (unknown.length && this.rng() < this.personality.blindSlapChance) {
      return { kind: 'blind', cardId: this.pick(unknown).id };
    }
    return null;
  }

  /** The cards to slap right now for a plan, or none if the plan no longer applies. */
  slapCards(view: PlayerView, plan: SlapPlan): CardId[] {
    const top = view.discardTop[view.discardTop.length - 1];
    if (!top) return [];
    if (plan.kind === 'blind') {
      return this.me(view).hand.some((c) => c.id === plan.cardId) ? [plan.cardId] : [];
    }
    return this.known(view)
      .filter((c) => c.card.rank === top.rank)
      .map((c) => c.id);
  }

  // ---- Special card effects ---------------------------------------------------------

  /** The next step of the bot's pending effect. Called repeatedly until it ends. */
  decideEffect(view: PlayerView): Action {
    const end: Action = { type: 'endEffect' };
    switch (view.effect?.type) {
      case 'peek': {
        const unknown = this.unknown(view);
        if (!unknown.length) return end;
        const card = this.pick(unknown);
        this.forgotten.delete(card.id);
        return { type: 'peek', cardId: card.id };
      }
      case 'spy': {
        const pool = this.opponents(view).flatMap((p) => p.hand.filter((c) => !c.card));
        return pool.length ? { type: 'spy', cardId: this.pick(pool).id } : end;
      }
      case 'swap':
        return this.decideSwap(view) ?? end;
      case 'gift':
        return this.decideGift(view) ?? end;
      default:
        return end;
    }
  }

  /** J: push a known high card onto the leader, or grab their known low card. */
  private decideSwap(view: PlayerView): Action | null {
    const opps = this.byFewest(this.opponents(view).filter((p) => p.hand.length));
    const target = opps[0];
    if (!target) return null;
    const known = [...this.known(view)].sort((a, b) => cardValue(b.card) - cardValue(a.card));
    const low = target.hand
      .filter((c): c is KnownCard => c.card !== null)
      .sort((a, b) => cardValue(a.card) - cardValue(b.card))[0];

    let give: CardView | undefined;
    if (known[0] && cardValue(known[0].card) >= 7) give = known[0];
    else if (low && cardValue(low.card) <= 3) {
      const unknown = this.unknown(view);
      give = unknown.length ? this.pick(unknown) : undefined;
    }
    if (give) {
      const giveValue = give.card ? cardValue(give.card) : Infinity;
      const take = low && cardValue(low.card) < giveValue ? low : this.pick(target.hand);
      return this.swap(give.id, take.id);
    }
    const other = opps[opps.length - 1];
    if (opps.length >= 2 && other) {
      return this.swap(this.pick(target.hand).id, this.pick(other.hand).id);
    }
    const mine = this.me(view).hand;
    return mine.length ? this.swap(this.pick(mine).id, this.pick(target.hand).id) : null;
  }

  /** Joker: give the worst known card to the player closest to winning. */
  private decideGift(view: PlayerView): Action | null {
    const opps = this.byFewest(this.opponents(view).filter((p) => p.hand.length));
    const target = opps[0];
    if (!target) return null;
    const mine = this.me(view).hand;
    if (mine.length) {
      const known = [...this.known(view)].sort((a, b) => cardValue(b.card) - cardValue(a.card));
      const card = known[0] ?? this.pick(mine);
      return { type: 'moveCard', cardId: card.id, toPlayerId: target.id };
    }
    const from = opps
      .slice(1)
      .reverse()
      .find((p) => p.hand.length >= 2);
    return from
      ? { type: 'moveCard', cardId: this.pick(from.hand).id, toPlayerId: target.id }
      : null;
  }

  // ---- Helpers ----------------------------------------------------------------------

  private swap(a: CardId, b: CardId): Action {
    return { type: 'swapCards', cardIds: [a, b] };
  }

  private syncRound(view: PlayerView): void {
    if (view.round !== this.round) {
      this.round = view.round;
      this.forgotten.clear();
    }
  }

  private me(view: PlayerView): PlayerSummary {
    const me = view.players.find((p) => p.id === this.playerId);
    if (!me) throw new Error(`Bot ${this.playerId} is not at this table`);
    return me;
  }

  private opponents(view: PlayerView): PlayerSummary[] {
    return view.players.filter((p) => p.id !== this.playerId);
  }

  /** Own cards the bot remembers. */
  private known(view: PlayerView): KnownCard[] {
    return this.me(view).hand.filter(
      (c): c is KnownCard => c.card !== null && !this.forgotten.has(c.id),
    );
  }

  private unknown(view: PlayerView): CardView[] {
    return this.me(view).hand.filter((c) => c.card === null || this.forgotten.has(c.id));
  }

  /** Players closest to winning first: fewest cards, then lowest score. */
  private byFewest(players: PlayerSummary[]): PlayerSummary[] {
    return [...players].sort((a, b) => a.hand.length - b.hand.length || a.score - b.score);
  }

  private pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.rng() * items.length)] as T;
  }

  private shuffled<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
    }
    return copy;
  }
}
