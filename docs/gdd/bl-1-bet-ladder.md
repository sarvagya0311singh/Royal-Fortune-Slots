# BL-1: what the bet ladder looks like to the player (step 100, 2026-12-22)

A proposal for the owner to decide. Nothing is built, and no bet, level or maths file has changed.

Every measured figure comes from the mathematician's report, `tools/sim/reports/bl-1.md`, cited as
"report § n". Words in CAPITALS are suggested screen text.

## 1. In short

**I recommend the mathematician's design (c): a bet may be at most 1 % of the balance, and 100,000 is
always allowed.** Your ten bets and their levels stay as they are. To a player the rule is one sentence:
**"your balance must be 100 times the bet."** It works the same in both games.

I need three answers from you, all about what the player sees (§ 8):

| | question | my recommendation |
|---|---|---|
| **D50** | How does a closed bet look? | `+` stays lit, and pressing it says what the next bet needs |
| **D51** | A losing spin puts his bet over the limit. What happens? | the bet drops by itself once the spin is over, and the bet box says so |
| **D52** | A level-up opens a bet his balance cannot reach. What does the popup say? | it names the bet and the balance it needs |

The mathematician's five questions (report § 8) are separate. My view of each is in § 7.

## 2. The stepper today

- The game opens on 100,000 on every entry. The last bet is not remembered.
- `−` goes dark at 100,000. `+` goes dark at 10,000,000, or when the next bet needs a higher level.
- A dark `+` does not respond, and **the player is never told why**.
- Balance closes nothing. If the bet is more than the whole balance, pressing SPIN shows OUT OF COINS.

## 3. Each design on the stepper

The example is a level-10 player with 50,000,000 coins (report § 3).

| design | `−` stops at | `+` stops at | what the player notices |
|---|---|---|---|
| **(a) today** | 100,000 | 10,000,000 | Every bet is open. If he always takes the highest, half of his sessions are over by spin 13 (report § 1). |
| **(b1) window by level** | 1,000,000 | 10,000,000 | A level-up takes his lowest bet away. He can hold coins and have nothing to press. |
| **(b2) window by level and balance** | 100,000 | 500,000 | Both ends move with his balance. When it grows, low bets disappear, so a careful player can be pushed up. |
| **(c) cap, recommended** | 100,000 | 500,000 | Only the top end moves. Every lower bet is always there. |
| **(d) window under the cap** | 100,000 | 500,000 | The same as (c) up to 50,000,000. With 500,000,000, every bet below 750,000 is hidden (report § 4, point 6). |
| **(e) two lines** | 100,000 | 500,000 | He can keep 500,000 until his balance is under 25,000,000, but cannot choose it again under 50,000,000. Fewer changes, harder to explain. |

**Why (c) is best for the player:** a bet he could choose yesterday goes away for only one reason, a lower
balance, and it comes back when the balance does. (b1), (b2) and (d) also take away *small* bets, which
would feel like the game pushing him to spend.

## 4. The recommended design in play

The balances each bet needs are in report § 5: 300,000 needs 30,000,000, 500,000 needs 50,000,000, and
750,000 needs 75,000,000.

**The balance falls, playing by hand.** He has exactly 50,000,000 and bets 500,000.
1. The spin is allowed, because the limit is checked before the bet is taken. The bet box shows 500,000 for
   the whole spin.
2. The spin wins nothing, so he now has 49,500,000. 500,000 is no longer allowed.
3. When the spin is over, the box drops to 300,000 (D51). If the spin had won, the win would count first.

**This will happen often to a player who sits on the limit:** one losing spin is enough. That is why the
drop should be quiet and not a popup.

**The balance falls during autoplay.** The same drop happens between two spins. Whether autoplay then goes on
is the mathematician's question 3.

**The balance rises.** The next bet opens and nothing else moves. **The game never raises a bet by itself**
(report § 5). At 50,500,000 our player still bets 300,000 until he presses `+`.

**Under 20,000,000 coins.** Only 100,000 is allowed, so `−` is dark and there is no higher bet to choose.

**Under 100,000 coins.** OUT OF COINS, as today. This becomes the only case where a player sees it, because
the bet has already dropped to 100,000 by then.

## 5. Level-ups, free games and entering a game

**Level-up.** The popup says "New bet unlocked: 500,000" at level 2. A new player starts with 50,000,000,
exactly what 500,000 needs. **If he is behind by even one coin when he reaches level 2, the popup announces a
bet he cannot choose.** The game keeps about 6.5 % of every coin bet (report § 1), so I expect many new
players to meet this at their first level-up. How many was not measured.

**Free games (Viking Raid).** They are always played at the bet that won them, whatever the balance does. You
decided this (GDD D13; Q54 for the level gate), and the cap must be skipped in the same way.
- The bet box shows the locked bet, and `−` and `+` stay dark, until COLLECT. A bet that is no longer allowed
  does not drop behind the FEATURE COMPLETED popup.
- **On COLLECT** the normal rule returns. Example: 500,000 wins free games from a balance of exactly
  50,000,000. If he has 50,000,000 or more at COLLECT, the bet stays at 500,000. If he has 49,900,000, it
  drops to 300,000.
- The win box shows COMBINED WIN at that moment, so the message about the drop needs another place. D51 puts
  it in the bet box.

**Entering a game.** This stays as today, for a new player and a returning one: the game opens on 100,000,
which (c) always allows. If free games are waiting, it opens on their locked bet. Under (b1), (d) and
sometimes (b2), 100,000 can be hidden, and the game would have to open on a higher bet.

**Both games.** The bets, the rule, the words and the behaviour are the same, and so is the balance. Coins
lost in Synth Run can close a bet in Viking Raid.

## 6. What it costs the player

- **A slower climb if he bets high.** From level 1 with 50,000,000 on Synth Run, always taking the highest
  bet, he reaches level 10 after about 670 spins instead of 77 (report § 1).
- **The big bets become a long-term goal.** 10,000,000 needs 1,000,000,000 coins (report § 5).
- **In return, he keeps playing.** With 50,000,000 at level 10 on Synth Run, always taking the highest bet, he
  is out of coins within 2,000 spins in 7.1 % of sessions instead of 99.48 %. On Viking Raid it is 8.6 %
  instead of 99.52 % (report § 1).

## 7. My view of the mathematician's five questions

These are asked in report § 8. Please answer them there. This is only the player's side.

1. **Which design? I agree with (c).** It is the easiest to explain and never removes a small bet.
2. **Which share? I agree with 1 %.** "100 times the bet" is easy to say and check. 2 % ("50 times") is as
   easy to say, but 53.1 % of the highest-bet sessions end within 2,000 spins (report § 4). 0.5 % leaves a new
   player only 100,000 and 200,000.
3. **Autoplay when the bet drops? I agree with (a), go on at the lower bet.** Stopping would end a run after
   one losing spin for a player on the limit. One effect to know: since the game never raises a bet, a long
   run can only step down. He may come back to a lower bet than he left, even if his balance recovered.
4. **Balances under 20,000,000? I agree with (a), leave it for now.** With one bet, the stepper has nothing to
   offer him, but D50 at least tells him what the next bet needs. Giving coins, as its own ticket, would help
   him more than smaller bets.
5. **The level table? I agree with (a), keep it.** Play it first. A player on 100,000 sees no change.

## 8. Questions for you

All three assume design (c) at 1 %. With another share only the figures change. With design (a), none is needed.

### D50. How does a closed bet look, and is the reason told?

Today `+` just goes dark, with no reason. With the cap there are two possible reasons, level and balance.

- **(a) Dark, no reason, for both.** Gives: nothing new to build. Costs: `+` will go dark and light again as
  the balance moves, and the player will not know why.
- **(b) `+` stays lit, and pressing it opens a small popup** when the next bet is closed. Gives: he always
  learns the reason and the target. Costs: one more popup, and a lit `+` that sometimes does not raise the
  bet. It also changes today's dark `+` for a bet closed by level.
- **(c) A small line by the stepper always shows what the next bet needs.** Gives: no press needed. Costs:
  more text in a full bottom bar, and a new place must be found for it.

**Recommendation: (b).** The popup uses the existing plate and needs no new art. Example at level 2 with
50,000,000 coins:

> **NEXT BET: 750,000**
> OPENS AT LEVEL 3
> NEEDS A BALANCE OF 75,000,000
> [OK]

It shows only the lines that are still missing. `+` is dark only at 10,000,000 and whenever the bet cannot be
changed at all. While autoplay runs, a closed `+` is dark too, so no popup covers the spins.

**Owner decides.**

### D51. He plays by hand and his bet is now over the limit. What happens?

- **(a) The bet drops by itself once the spin is over**, to the highest bet still allowed. The small caption
  in the bet box reads BET LOWERED instead of TOTAL BET until the next spin is over. Gives: play never stops,
  and the box always shows what the next spin costs. Costs: the caption is small, so some players will miss it.
- **(b) The bet stays, and pressing SPIN opens a popup:** the bet needs a bigger balance, and OK lowers it.
  Gives: nobody misses it. Costs: a refused press, often, for a player on the limit.
- **(c) The bet drops as in (a), with a popup each time.** Gives: the clearest message. Costs: the most
  interruptions.

**Recommendation: (a).** The same caption would serve autoplay (if you choose to let it go on) and the drop
after COLLECT.

**Owner decides.**

### D52. What does the level-up popup say about a bet the balance cannot reach yet?

- **(a) As today:** "New bet unlocked: 500,000". Gives: no change. Costs: it promises a bet he then cannot
  choose.
- **(b) It names the bet and the balance it needs:** "New bet: 500,000, with a balance of 50,000,000". Gives:
  true, and a goal to play for. Costs: a longer line, which shrinks to fit when several bets open at once.
- **(c) It leaves that bet out.** Gives: a short popup with no false promise. Costs: the bet opens later with
  nothing announcing it.

**Recommendation: (b).** A bet he can already use keeps today's words. The popup waits for autoplay to end, as
today, and should use the balance at the moment it opens.

**Owner decides.**
