# Playtest notes

Findings from bot simulations (`packages/bots/src/bot.test.ts`). Bots are not people,
but these point at rules worth checking at a real table.

## Games can stall when every card is in a hand

If the draw pile is empty and the discard pile holds only its top card, nobody can
draw. The rules (6.1) don't cover this, so the turn just passes and the game can loop
forever. The original demo behaved the same way.

When it happens in simulations:

- **5–6 players, standard rules:** Jacks and Jokers move cards around so often that
  players lose track of their hands, false-slap penalties pile up, and every card ends up
  in someone's hand.
- **6 players × 8 cards, one deck:** only 5 cards are left to circulate, so rounds drag
  on and often stall.

Rules decision needed. Some options:

- End the round when nobody can draw (score everyone as usual).
- Use a second deck automatically above a certain player count or hand size.
- Cap hand size: a player at the cap does not draw penalty cards.
