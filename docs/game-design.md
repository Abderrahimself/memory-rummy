# Game Design Document: Memory Rummy

> **Genre:** Memory / Speed / Card Game  
> **Players:** 2 or more  
> **Deck:** Standard 52-card French deck + 2 Jokers (54 cards total)  
> **Play Time:** ~10–20 minutes per round; a full game is several rounds (to 100 points)  
> **Core Mechanics:** Hidden information, memory, speed-based out-of-turn plays, hand management, player interaction

---

## Changes in Version 1.1

1. **Winning on a Special Card (6.2):** the last card always goes to the discard pile; its effect resolves where it still applies.
2. **Stacking tables fixed to the deck:** 7, 10 and Jack stack up to 4; Joker stacks up to 2.
3. **Multiple cards at once:** a player may slap, or Match & Discard, any number of known cards of the same rank together. Their effects stack.
4. **Special cards trigger on every play to the discard pile**, including Blind Discard (Option C) and the card thrown away in Option A.
5. **The starting discard card has no effect.**
6. **Option A can replace any card**, known or unknown.
7. **Any player who reaches 0 cards wins the round**, including by losing their last card to a Joker.
8. **Scoring is a marathon:** points add up across rounds; the game ends when someone reaches 100.
9. **Slap timing clarified:** slaps are allowed at any moment, including in the middle of another player's turn.

---

## Table of Contents

1. [Game Overview](#1-game-overview)
2. [Components & Deck Composition](#2-components--deck-composition)
3. [Setup](#3-setup)
4. [Gameplay Mechanics](#4-gameplay-mechanics)
   - 4.1 [Out-of-Turn Plays (The Slap Mechanic)](#41-out-of-turn-plays-the-slap-mechanic)
   - 4.2 [Normal Turn Structure](#42-normal-turn-structure)
5. [Special Cards](#5-special-cards)
6. [Edge Cases & Rule Clarifications](#6-edge-cases--rule-clarifications)
7. [Scoring & Winning](#7-scoring--winning)
8. [Card Value Reference Table](#8-card-value-reference-table)
9. [Strategy Guide](#9-strategy-guide)
10. [Design Notes & Intent](#10-design-notes--intent)

---

## 1. Game Overview

Memory Rummy is a fast-paced card game that combines the rank-matching mechanics of Rummy with the speed of "slap" games and the hidden-information tension of memory games.

Each player starts with 4 face-down cards and is only allowed to secretly look at 2 of them. Players must rely on memory, speed, and strategic use of special cards to be the first to empty their hand. The game punishes players who forget their cards with a harsh "False Slap" penalty, making memorization a core skill.

When a player empties their hand, the round ends and every other player adds the point values of their remaining cards to their running total. The game is a marathon: rounds continue until someone reaches **100 points**. That player loses, and the player with the **lowest** total wins.

---

## 2. Components & Deck Composition

### The Deck (54 cards total)

The game uses a standard 52-card French-suited deck plus 2 Jokers.

#### The 4 Suits

| Suit   | Symbol | Color |
|--------|--------|-------|
| Spades | ♠      | Black |
| Clubs  | ♣      | Black |
| Hearts | ♥      | Red   |
| Diamonds | ♦    | Red   |

#### The 13 Ranks (per suit)

| Rank   | Abbreviation | Category   |
|--------|--------------|------------|
| Ace    | A            | Number     |
| Two    | 2            | Number     |
| Three  | 3            | Number     |
| Four   | 4            | Number     |
| Five   | 5            | Number     |
| Six    | 6            | Number     |
| Seven  | 7            | **Special**|
| Eight  | 8            | Number     |
| Nine   | 9            | Number     |
| Ten    | 10           | **Special**|
| Jack   | J            | **Special**|
| Queen  | Q            | Face Card  |
| King   | K            | Face Card  |

#### Wild / Special Cards

| Card   | Quantity | Notes                          |
|--------|----------|--------------------------------|
| Joker  | 2        | **Special** – highest penalty  |

#### Full Card List (54 cards)

**Spades (♠):** A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K  
**Clubs (♣):** A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K  
**Hearts (♥):** A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K  
**Diamonds (♦):** A, 2, 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K  
**Jokers:** Joker, Joker

> **Important Exception:** The **King of Hearts (♥K)** is a unique card with a point value of **0** instead of the usual 10 for face cards. It has no special gameplay effect — its value is purely in scoring.

---

## 3. Setup

1. **Shuffle** the full 54-card deck thoroughly.
2. **Deal 4 cards face down** to each player. Players **must not** look at these cards yet.
3. **The Look Phase:**
   - Each player, one at a time (or simultaneously), secretly looks at exactly **2 of their 4 face-down cards**.
   - They must memorize these 2 cards.
   - They place the cards back face down in front of them.
   - The other 2 cards remain completely unknown to the player who owns them.
4. **Start the Discard Pile:** Flip the top card of the draw pile face up and place it in the center of the table. This is the first card of the discard pile. **If it is a Special Card, its effect does not trigger** — no one played it. It simply serves as the first card to match.
5. **First Player:** The player to the left of the dealer takes the first turn.

### Visual Layout

```
        [ Opponent(s) ]
   [card] [card] [card] [card]   ← face down

        [ Discard Pile ]  [ Draw Pile ]
           (face up)      (face down)

   [card] [card] [card] [card]   ← face down
          [ You ]
```

---

## 4. Gameplay Mechanics

The game flows continuously. Players take turns in clockwise order, but the game can be **interrupted at any moment** — including in the middle of another player's turn — by any player using the Out-of-Turn Slap mechanic.

### 4.1 Out-of-Turn Plays (The Slap Mechanic)

At **any moment** during the game — whether it is your turn or not, and at any point within a turn — you may attempt to play cards from your hand onto the discard pile if you believe they match the **rank** of the current top card of the discard pile.

#### Rules for Slapping

- You may only slap cards that you have **memorized** (cards you looked at during the Look Phase, or cards you learned later through Option A, a 7-Peek, or any other way).
- You physically take the card(s) from your hand and slam them face up on top of the discard pile.
- The rank must **exactly match** the rank of the top card of the discard pile (e.g., a 5 matches a 5, a Jack matches a Jack). Suit does not matter.
- **Multiple cards:** You may slap **any number** of known cards of the same rank at once (e.g., both of your known 5s). They count as a single play, and if they are Special Cards their effects **stack** (see Section 5).
- If the slap is correct, the cards stay on the discard pile. If the slapped cards are Special Cards (7, 10, J, Joker), their effect resolves immediately.
- Play then resumes with the player whose turn it originally was, at the point where it was interrupted.

#### Simultaneous Slaps

If two or more players slap matching cards at the **exact same time**:
- **All** players who slapped get to play their cards.
- The fastest player's cards go on the bottom of the stack, the next fastest on top, and so on.
- The **topmost card** becomes the new active card of the discard pile.
- Each player's Special Card effects resolve separately (effects only stack within one player's play), in order from bottom to top.
- If more than one player reaches 0 cards this way, they all win the round and score 0.
- Otherwise, play resumes with the player whose turn it originally was.

#### False Slap Penalty

If a player slaps and **any** of the slapped cards does **not** match the rank of the top card of the discard pile (because they misremembered or guessed wrong), the whole slap fails:

1. The player takes **all** the cards they slapped back into their hand. They are placed **face down as unknown cards** (the player no longer "knows" them, even if they had memorized them).
2. The player draws **one additional penalty card** from the draw pile and adds it to their hand, also **face down / unknown**.
3. The top card of the discard pile remains unchanged.
4. Play immediately resumes with the player whose turn it originally was.

> **Result:** A False Slap increases the player's hand size by 1 card, making it harder to win and increasing their points at the end of the round.

---

### 4.2 Normal Turn Structure

When it is your turn, you must complete the following steps in order:

#### Step 1: Draw

- Take the top card from the **draw pile** (the face-down deck). You may **never** draw from the discard pile.
- Look at the drawn card secretly. Only you can see it.

#### Step 2: Resolve

Choose **exactly one** of the following three options:

##### Option A — Swap & Learn

- Choose **any one** of your face-down cards, **known or unknown**.
- Place that card onto the center discard pile (it is revealed face up as it enters the discard pile).
- Put the card you just drew into your hand in its place. This new card is now **known** to you.
- If the card you threw away is a Special Card, **you** use its effect — even if you did not know what it was.
- **Net result:** You still have the same number of cards. You now know the new card, and you can use this option to replace a high-value card you know about with a lower one.

##### Option B — Match & Discard

- This option is only available if the card you just drew **matches the rank** of at least one of your **already known** cards.
- Place the drawn card and **any number** of your known cards of the same rank onto the center discard pile.
- If they are Special Cards, their effects **stack** and resolve (see Section 5).
- If one of the known cards you put down turns out **not** to match (you misremembered), treat it as a False Slap: the drawn card stays on the discard pile, the cards you put down from your hand return face down as unknown, and you draw 1 penalty card.
- **Net result:** You have fewer cards in your hand (one fewer for each matching known card you put down).

##### Option C — Blind Discard

- Place the card you just drew directly onto the center discard pile without keeping it.
- If it is a Special Card, **you use its effect**.
- **Net result:** Your hand remains unchanged. You saw the drawn card, and if it was special, you used its power.

#### Step 3: Pass

- Play passes to the next player in clockwise order.

> **Important:** Slaps can happen at any point during your turn — before you draw, between your draw and your resolve, or right after your resolve — as long as the slapper's card matches the current top card of the discard pile.

---

## 5. Special Cards

Whenever a Special Card is played to the discard pile — through an Out-of-Turn Slap, Option A (the card thrown away), Option B (Match & Discard), or Option C (Blind Discard) — its effect triggers **immediately**. The player who put the card on the pile uses the effect.

The only exception is the card flipped at setup to start the discard pile: it has no effect.

### Stacking Rule

If a player plays **multiple Special Cards of the same rank at once** (e.g., slapping two known 7s together, or using Option B to put down a drawn 7 together with known 7s), the effects **stack** (add together).

Stacking only applies to cards played by one player in one play. When different players slap at the same time, each player's effect resolves separately.

### Special Card Effects

#### 7 — The Peek

| Cards Played | Effect |
|-------------|--------|
| One 7 | Look at **1** of your own unknown face-down cards. |
| Two 7s | Look at **2** of your own unknown face-down cards. |
| Three 7s | Look at **3** of your own unknown face-down cards. |
| Four 7s | Look at **4** of your own unknown face-down cards. |

- You choose which of your unknown cards to peek at.
- The peeked cards become **known** to you for the rest of the game (unless they are swapped away or you receive a False Slap penalty on them).

#### 10 — The Spy

| Cards Played | Effect |
|-------------|--------|
| One 10 | Look at **1** of any opponent's unknown face-down cards. |
| Two 10s | Look at **2** cards. These can be from the same opponent or different opponents. |
| Three 10s | Look at **3** cards. |
| Four 10s | Look at **4** cards. |

- You choose which opponent(s) and which of their unknown cards to look at.
- The spied cards remain face down for everyone else. Only you know what they are.

#### J (Jack) — The Swap

| Cards Played | Effect |
|-------------|--------|
| One J | Swap exactly **1 card** from Player A with **1 card** from Player B. |
| Two Js | Swap exactly **2 cards** from Player A with **2 cards** from Player B. |
| Three Js | Swap exactly **3 cards** from Player A with **3 cards** from Player B. |
| Four Js | Swap exactly **4 cards** from Player A with **4 cards** from Player B. |

- "Player A" and "Player B" can be: you and one opponent, or two different opponents.
- Each swap is exactly 1-for-1. (One Jack = one card from A goes to B, and one card from B goes to A.)
- If either player has fewer cards than the number of swaps, the extra swaps are wasted.
- Swapped cards are placed **face down** in the receiving player's hand and become **unknown** to that player, even if the giving player knew what the card was.

#### Joker — The Gift / Curse

| Cards Played | Effect |
|-------------|--------|
| One Joker | Move **1 card**. Either: (a) take 1 card from your hand and give it to an opponent, OR (b) take 1 card from one opponent and give it to a different opponent. |
| Two Jokers | Move **2 cards** (each following the same rules). |

- You choose which cards to move and which opponents are involved.
- Cards given to a player are placed **face down** and become **unknown** to the receiving player.
- If a player loses their last card this way, they reach 0 cards and **win the round** (see 6.9).

### Receiving Cards (Universal Rule)

Whenever a player **receives** a card through any special card effect (Jack Swap, Joker Gift/Curse):
- The card is placed **face down** in their hand.
- It becomes an **unknown** card to the receiving player.
- This is true even if the player who gave the card knows what it is.
- This preserves the core memory mechanic of the game.

---

## 6. Edge Cases & Rule Clarifications

### 6.1 The Draw Pile Runs Out

If the draw pile is empty and a player needs to draw (either for their normal turn or as a False Slap penalty):
1. Take the entire discard pile **except for the very top card**.
2. Shuffle those cards thoroughly.
3. Place them face down to form a new draw pile.
4. The top card of the discard pile remains in place, untouched.
5. Play continues normally.

### 6.2 Winning on a Special Card

A player **can** win by playing their last card as a Special Card.
- The card goes to the discard pile as normal, and the player reaches 0 cards.
- Its effect resolves before scoring, wherever it still applies.
- Example: a player's last card is a Joker. They slap it and reach 0 cards. They cannot give a card from their own hand (it is empty), but they may still move one card from one opponent to another. The round then ends and scoring begins.

### 6.3 Playing Special Cards Out of Turn

Special cards (7, 10, J, Joker) can be played out of turn **only if their rank matches the top card of the discard pile**, just like any other card. When played out of turn:
1. The card(s) are slapped onto the discard pile.
2. The special effect resolves immediately (stacked if several were slapped together).
3. Play resumes with the player whose turn it originally was.

### 6.4 False Slap on a Known Card

If a player slaps cards they believed were a match but at least one turns out not to be (a False Slap), every card they slapped:
- Returns to their hand **face down as unknown**.
- This means they **lose knowledge** of those cards, even if they had previously memorized them.
- They also draw 1 penalty card (also unknown).

### 6.5 All Players Have Unknown Cards Only

If, through swaps and penalties, a player ends up knowing **none** of their cards, they can still:
- Draw on their turn and use Option A (Swap & Learn) to learn a new card.
- Attempt a slap, but it would be a pure guess (high risk of False Slap).
- Use a 7 (Peek) if they draw one or get to play one.

### 6.6 Blind Discard Restriction

When choosing Option C (Blind Discard), the player draws the top card from the draw pile and **immediately** places it on the discard pile. They are allowed to look at it (since they drew it), but they cannot add it to their hand. This prevents "fishing" — drawing a card, seeing it is useful, and then claiming you wanted to blind discard it.

> **Clarification:** If the blind-discarded card is a Special Card, the player uses its effect. For non-special cards, the only benefit of Option C is the information gained.

### 6.7 Simultaneous Slap Order of Resolution

When multiple players slap at the same time and one or more of the slapped cards are Special Cards:
1. Stack the slapped cards in speed order (fastest player's cards on bottom, slowest on top).
2. Resolve special effects from **bottom to top**, one player's play at a time.
3. The topmost card becomes the new active card of the discard pile.

### 6.8 No Cards Left to Peek/Spy/Swap

If a special card effect requires a player to peek at, spy on, or swap a card, but the target player has no eligible card remaining:
- The effect is wasted for that portion.
- If playing stacked specials (e.g., two 10s), and the target only has 1 unknown card, you see that 1 card and the second 10's effect is wasted.

### 6.9 Reaching 0 Cards by Any Means

The round ends **immediately** when any player reaches 0 cards, however it happens: playing their last card, matching it away, or having it taken by a Joker. That player wins the round. Any special effect currently resolving finishes first, then scoring begins.

---

## 7. Scoring & Winning

### End of Round

The round ends **immediately** the moment any player has **0 cards** in their hand (see 6.9). That player is the **winner** of the round and scores **0**.

### Scoring Each Round

All **other** players reveal their remaining cards, add up their point values, and add that sum to their **running total**. Every player's points count; there is no single loser per round.

### Card Point Values

| Card | Point Value | Notes |
|------|------------|-------|
| Ace (A) | 1 | |
| 2 | 2 | |
| 3 | 3 | |
| 4 | 4 | |
| 5 | 5 | |
| 6 | 6 | |
| 7 | 7 | |
| 8 | 8 | |
| 9 | 9 | |
| 10 | 10 | |
| Jack (J) | 10 | |
| Queen (Q) | 10 | |
| King (K) | 10 | **Except King of Hearts** |
| **King of Hearts (♥K)** | **0** | The ultimate safe card |
| Joker | 20 | Highest penalty card |

### End of the Game

- Keep playing rounds until at least one player's running total reaches **100 points or more**.
- The player who reached 100 is the **loser** of the game. If several players pass 100 in the same round, the one with the **highest** total loses.
- The player with the **lowest** total is the **winner** of the game. If several players are tied for the lowest total, they share the win.

---

## 8. Card Value Reference Table

For quick reference during scoring:

```
A  =  1      7  =  7      J  = 10
2  =  2      8  =  8      Q  = 10
3  =  3      9  =  9      K  = 10
4  =  4     10  = 10      ♥K =  0
5  =  5      Joker = 20
6  =  6
```

---

## 9. Strategy Guide

### 9.1 Memory Is Your Greatest Weapon

- **Memorize carefully during the Look Phase.** Choose your 2 cards wisely. Some players prefer to memorize high-value cards (to avoid being stuck with them) while others prefer to memorize common ranks (to maximize slap opportunities).
- **Track the discard pile.** Keep a mental note of what ranks have been played. If all four 8s have appeared on the discard pile, you know no one can slap an 8 anymore.
- **Track what you've learned.** Every time you use Swap & Learn (Option A) or a 7 (Peek), update your mental map of your hand.

### 9.2 Information Warfare

- **Use 10 (Spy) defensively.** Spy on the player who is closest to winning (fewest cards). If you see they are holding a Queen, avoid playing Queens to the discard pile, denying them a slap opportunity.
- **Use 10 (Spy) offensively.** Spy on an opponent to find their high-value cards (Jokers, Kings). Then use a Jack or Joker to force those cards into the hand of the current leader.
- **Use Jack (Swap) surgically.** Swap one of your known high-value cards with an opponent's unknown card. You get rid of a dangerous card and they receive an unknown burden.
- **Watch the one-card player.** A Joker can take an opponent's last card and hand them the win. Use Jokers on players with several cards.

### 9.3 The Red Heart King (♥K) Strategy

- The King of Hearts is worth **0 points**, making it the single safest card to hold at the end of a round.
- If you discover you have it (via a 7-Peek, Swap & Learn, or Spy), **protect it at all costs**.
- Never swap it away unless it is the only way to win the round.
- If you suspect an opponent has it, use a Jack to try to steal it.

### 9.4 Joker Timing

- **Drawing a Joker is good news.** You can Blind Discard it (Option C) to use its power right away, without ever holding its 20 points.
- **Do not waste Jokers early.** As a played card it is the most powerful disruption tool in the game, so think about who to target before using it.
- **Endgame Curse:** When an opponent is down to 2 cards, use a Joker to move your highest-value card into their hand.
- **Holding a Joker:** If you know a Joker is in your hand, it is a 20-point risk. Plan to replace it with Option A or slap it when a Joker hits the pile.

### 9.5 Baiting and Bluffing

- If you know you have two 5s and a 5 appears on the discard pile, you can slap both at once. But sometimes it is smarter to slap one and **wait**. Let another player draw, hoping they draw a 5. If they use Option B (Match & Discard), the top card will still be a 5 — allowing you to slap your remaining 5.
- **Fake slap confidence:** Reach toward your cards as if you are about to slap. This can cause nervous opponents to panic-slap and potentially False Slap, punishing themselves.

### 9.6 Managing the False Slap Risk

- **Never slap unless you are 100% certain.** The penalty (losing knowledge of every slapped card + gaining an extra unknown card) is devastating, especially late in the game.
- Slapping several cards at once is powerful but riskier: one wrong card fails the whole slap.
- If you are unsure about a card, use your turn to draw and use Option A (Swap & Learn) to replace it instead of risking a slap.
- Late in the game, when you are down to 1 or 2 cards, be extra cautious. A False Slap at this stage could cost you the round.

### 9.7 Playing the Marathon

- Points add up across rounds, so a low score in a round you lose still matters. When you can't win a round, focus on getting rid of your highest cards.
- Keep an eye on the running totals. Players close to 100 are the best targets for Jokers and Jacks.

---

## 10. Design Notes & Intent

### Core Design Pillars

1. **Memory Under Pressure:** The game is built around the tension of remembering hidden information while the game state changes rapidly around you.
2. **Speed vs. Caution:** The slap mechanic rewards fast reactions, but the False Slap penalty punishes recklessness. Players must balance speed with certainty.
3. **Player Interaction:** Special cards (Jack Swap, Joker Gift/Curse, 10 Spy) ensure that players are constantly affecting each other, preventing a "solitaire" feel.
4. **Risk-Reward Scoring:** The Red Heart King (0 points) and Joker (20 points) create interesting decisions about which cards to keep, discard, or force onto opponents.

### Inspirations

- **Rummy:** Rank-matching and discard mechanics.
- **Rat-a-Tat Cat / Cabo:** Hidden cards, memory, and peek/swap mechanics.
- **Spoons / Egyptian Rat Screw:** Speed-based slap mechanics.
- **Mao:** Out-of-turn plays and rule-based interruptions.

### Known Tension Points for Playtesting

- **False Slap severity:** Is losing knowledge of the slapped cards + gaining a penalty card too harsh? Playtest to see if it feels fair or frustrating.
- **Simultaneous slap resolution:** The "fastest on bottom" rule may need physical playtesting to determine if it causes arguments.
- **Jack Swap fairness:** Swapping unknown cards is powerful. Does it feel too random or chaotic?
- **Special cards on every discard:** Since specials trigger on Blind Discard and on the card thrown away in Option A, powers will be used often. Check whether this makes the game too chaotic.
- **Joker handing out wins:** A Joker can take an opponent's last card and make them win. Check whether this happens by accident often.
- **Game length with penalties:** False Slaps increase hand sizes, which could make rounds drag on. Monitor average round length and the length of a full game to 100 points.

---

*Document Version: 1.1*  
*Last Updated: 2026-09-24*
