# Architecture

## Principle

The game rules live in one place, the **engine**, which knows nothing about screens,
timers or networks. Everything else (bots, the web app, later a server and mobile
apps) is built around it.

```
            ┌──────────────┐
  actions → │    engine    │ → new state + events
            └──────────────┘
                   ▲
     ┌─────────────┼──────────────┐
  bots          apps/web        (later) server, mobile
```

## Engine (`packages/engine`)

- **`createGame({ players, rules, seed })`** deals the first round.
- **`applyAction(state, playerId, action)`** is the only way to change a game. It returns
  the new state and a list of events, or an error saying why the move is not allowed.
  It never modifies the state it receives.
- **`getPlayerView(state, playerId)`** returns only what that player may see. A server
  will send each client its view, so hidden cards never leave the server.

Key properties:

- **Configurable rules** (`Rules`): hand size, cards to look at, target score, number of
  decks, 2–6 players.
- **Deterministic:** shuffling uses a seeded generator stored in the state. The same seed
  and actions always produce the same game, so any bug can be replayed.
- **Plain JSON state:** easy to save, send over a network, or inspect.
- **Public events:** events only contain what everyone at the table sees. Private
  information comes only from player views.
- **Card ids hide faces:** ids are assigned after shuffling and renewed when the discard
  pile is reshuffled, so an id never reveals a card.

Source map: `cards.ts` (cards and values), `rules.ts` (settings and validation),
`types.ts` (state, actions, events), `game.ts` (entry points), `view.ts` (player views),
`internal/` (rule handlers: turn actions, effects, piles, rounds).

## Bots (`packages/bots`)

A `Bot` decides *what* to do from its own player view, so it cannot cheat. It also
forgets cards now and then, like a person. The host decides *when* it acts.

## Web app (`apps/web`)

- `game/LocalTable.ts` hosts a game in the browser: it holds the state, applies actions,
  and schedules bots with human-like delays. It has no React code, so a server can take
  over this role for online play.
- `game/useControls.ts` turns clicks and keys into engine actions.
- `components/` draw the table from the human's player view.

## Testing

- Engine tests set up exact table situations with readable card codes
  (`table({ hands: [['7H', 'KS'], ['JK']], top: '7C' })`).
- Bot simulations play complete games between bots and check that every move is legal
  and no card is ever lost or duplicated.
