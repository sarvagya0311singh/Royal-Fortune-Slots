# Maintenance — the six edits ARCHITECTURE.md was owed (unit M of the part-2 run)

**Written 2026-10-25, before units 30–32**, so that they read a document that is true. Steps 25–29
each recorded an edit they did not make ("ARCHITECTURE.md was not edited"), and by step 29 the
maintenance session owed five. The run's brief added a sixth (§9.7), settled here on unit 30's
reading.

**The rule followed (CLAUDE.md rule 4, applied to this document the way §7.4 and §13 already do
it):** the old wording is not deleted silently. Each edit replaces the false sentence **and** adds a
note quoting what it used to say, which step measured the change, and which debt it closes. Read
any edited section and you can see both.

**No code changed in this unit.** Only `ARCHITECTURE.md`, this file and `docs/decisions.md`.

---

## The six edits

| # | where | what it said | what it says now | measured by | closes |
|---|---|---|---|---|---|
| 1 | **§7.1**, the interface block and the sentence above it | *"The swap touches exactly one file"*; a three-method `SpinSource` (`join`, `requestSpin(betLevel, clientRoundId)`, `leave`); "`HttpSpinSource` in part 1, `SocketSpinSource` in part 2" | **"one file per seam, and there are two seams"**; `SpinSource` with its five methods (`join`, `requestSpin(…, abandon?)`, `balance`, `roundState(…, abandon?)`, `leave`) and `LobbySource` (`openSession(playerId)`, `catalog`); two implementations of each, named by `main.ts` under `?transport=`; a note quoting the old text and saying that `leave` sends nothing (step 15's "closes a subscription" did not come true) | step 22 (`balance`), step 23 (`roundState`, `abandon`), **step 25** (tests A and B: the two seams; debt 17) | **48** |
| 2 | **§13 row 23**, "What gets built" | *"…autoplay cancelling itself, and the ask-don't-revert balance rule."* | *"…autoplay cancelling itself."* with a footnote (§, after the step-03 footnote) saying the ask was built at **step 22** with the optimistic debit, and step 23 used it rather than building a second | **step 22** built it; step 23's doc recorded that it had | **49** |
| 3 | **§14 row 27** | built: *"…fresh slot idle screen **with the balance already correct**"*; done-when ended *"…**and the balance shown is the server's — not one the client computed**."* | the balance words removed from both cells; the done-when says the balance clause **moved to row 29**, with a pointer to a note under §14 quoting the old cells | **step 26** measured it could not fail (debt 71); the owner re-scoped before step 27 | step 27's owed edit |
| 4a | **§14 row 28** | title *"…and every process-death case handed over by an earlier row"*; done-when carried **(from row 27)** *"killing the server mid-spin and reconnecting leaves the balance exactly right — and can now fail"* | title *"…and the row-23 process-death case"*; the row-27 clause **moved on to row 29**; and the sentence step 28 earned: a round that never settled is an OPEN round **held only by the live process** (its ruling Q2), so after a death it answers `UNKNOWN` | **step 28** (test J: every reconnect a new session; ruling Q2) | step 28's owed edit |
| 4b | **§7.6**, the `UNKNOWN` answer | *"it never reached the server."* | *"the server has no record of it, and no money moved: it never reached the server, OR the process that took it died before settling (a crash writes nothing — step 28)."* plus a note | **step 28** tests D and F; step 29 test C (six `kill -9`s inside settle) | **79** (its §7.6 half; the copy half stays the owner's) |
| 5a | **§14 rows 29–32** | 29 *"Profile and real bets · Player identity, persistent bankroll, the real bet ladder replacing the placeholder values · The balance survives closing the browser"*; 30 *"Docker Compose"* | **29** identity and bankroll, with step 29's three done-whens (two of them rows 27's and 28's deferred clauses); **30** XP and levels; **31** profile; **32** Docker Compose. A note under §14 quotes the old rows 27–30 | **step 29** (the owner's split, recorded in its doc's first table) | step 29's owed edit |
| 5b | **§9.4** | *"The **platform service session** owns the balance."* (and "a new session starts with the default bankroll") | the part-1 bullets **kept as history**, followed by "In part 2 (since step 29) the PLAYER owns the wallet, and the session only points at it", four bullets, and a note | **step 29**, rulings 2 and 6 and Q3 | — |
| 5c | **§12.0**, `SessionOpenResponse` | no request body, no `playerId`; *"Creates the player's session and their wallet…"* | `SessionOpenRequest { playerId: string \| null }` added; `SessionOpenResponse.playerId`; "finds the player the request names, or mints a new one"; a note | **step 29**, ruling 1 and Q2 | — |
| 6 | **§9.7**, "The server decides XP, exactly like money" | *"That fits §12.4's dispatch model: the kernel has no idea what a level is; a handler registered by the game does."* | **"`levelUp` is a KERNEL event, like `lineWin`"** — the platform appends it, the kernel plays it with a second `case`, and §12.4's registry still has **no real case** (its genuine first is a game-owned feature such as §10.5's `BONUS_PICK` or free spins); a note | **unit 30's report (a)** — see `docs/steps/30-xp-and-levels.md` §0 | step 19's ruling that `levelUp` would earn the registry |

### Edit 6, argued here because it is the one this unit had to decide

Step 19 ruled: *"the registry arrives when a SECOND event type does; `levelUp` is the obvious one."*
The brief asked whether that is true. It is not, on §9.7's own text:

1. §12.4: the kernel plays *"the event types every slot has"* and hands **anything it does not
   recognise** to the current game's handler registry. The registry is for **game-owned** events.
2. §9.7: *"A player has one level across every slot"*, so the level table lives in
   `services/platform/config/levels.json`, *"not `games/dragon-run/math/`"*. A level-up is
   therefore something **every** slot's payload can carry, decided by the **platform**.
3. An event every slot has, produced by the platform, is by §12.4's own definition a **kernel**
   event — `lineWin`'s kind, not `BONUS_PICK`'s.

So both known event types are kernel ones, and the registry still has **zero** real cases. Building
it now would be the guess CLAUDE.md forbids ("a hook list … is a guess until two real features
exist to compare"). Unit 30 adds a second `case` to `client/src/game/payloadEvents.ts`'s switch
and leaves the registry unbuilt.

---

## Confirmed: no other section moved

`git diff -U0 ARCHITECTURE.md | grep '^@@'` lists eight hunk groups, and every one is inside a
section named above:

```
@@ -550 … -561   §7.1          (edit 1)
@@ -728 … -731   §7.6          (edit 4b)
@@ -911         §9.4          (edit 5b)
@@ -984         §9.7          (edit 6)
@@ -1283 … -1291 §12.0         (edit 5c)
@@ -1495        §13 row 23    (edit 2)
@@ -1572        §13 footnote  (edit 2)
@@ -1602        §14           (edits 3, 4a, 5a)
```

The table of contents did not move: no heading was added, removed or renamed.

## Seen, and deliberately NOT edited (the brief listed six; these were not among them)

Recorded rather than fixed, because the brief asked that nothing else move. Each is carried into
the close's debt list as **debt 87**.

- **§7.3** still says a reconnect returns the player *"to the slot's idle screen with a fresh
  session — not to a half-played presentation."* Step 27 qualified that (a round in flight is found
  and plays from its beginning, then idles) and named the sentence in its own owed-edit list. The
  brief's edit 3 did not include it.
- **§13's process-death sweep table** classifies rows by their numbers at the time ("No state at
  all | … 30" meant Docker Compose). After the split, row 30 is XP, which does persist. The table
  is a record of a sweep done at step 14's maintenance pass and is history; a reader can be misled.
- **§17** still says *"Level and XP progression, the store | step 13+"* and *"Database, profile,
  persistent bankroll | phase 1 part 2"*. Both are now built (or, for the store, still absent) and
  the table was not touched.

## What to try breaking

This unit changed a document, so "breaking it" is reading it against the code:

| try | expect |
|---|---|
| Open `client/src/core/SpinSource.ts` and `client/src/core/LobbySource.ts` beside §7.1 | Every method in §7.1's block exists with that signature, and nothing in the code is missing from the block. |
| `grep -rn "balance()" client/src/core/net/` | Both `SpinSource` implementations have it; §7.1's comment says step 22. |
| Read §14 row 29's done-whens against `docs/steps/29-identity-and-bankroll.md`'s first table | The same three, word for word in substance. |
| `grep -c "maintenance pass after step 29" ARCHITECTURE.md` | **7** — one note per edited place: §7.1, §7.6, §9.4, §9.7, §12.0, the row-23 footnote, and the rows 27–32 note under §14. Each quotes the text it replaced. A count of 6 means a note was lost. |

---

## Appendix — `git diff ARCHITECTURE.md`, in full

```diff
diff --git a/ARCHITECTURE.md b/ARCHITECTURE.md
index a02bfa6..1502f94 100644
--- a/ARCHITECTURE.md
+++ b/ARCHITECTURE.md
@@ -547,21 +547,42 @@ Phase 1 part 1 uses **plain HTTP request/response**. Part 2 replaces it with **o
 site-wide WebSocket**, opened when the player reaches the lobby and carrying both lobby and
 slot traffic.
 
-The swap touches exactly one file, because everything above the seam talks to
-`SpinSource`, not to a transport:
+The swap touches **one file per seam, and there are two seams**, because everything above
+them talks to `SpinSource` and `LobbySource`, not to a transport:
 
 ```ts
-interface SpinSource {
+interface SpinSource {                                    // slot traffic — step 15
   join(gameId: string): Promise<SlotConfig>
-  requestSpin(betLevel: number, clientRoundId: string): Promise<SpinResult>
+  requestSpin(betLevel: number, clientRoundId: string,
+              abandon?: AbortSignal): Promise<SpinResult>  // abandon: step 23
+  balance(): Promise<number>                              // §7.5's ask — step 22
+  roundState(clientRoundId: string,
+             abandon?: AbortSignal): Promise<RoundStateResponse>   // §7.6 — step 23
   leave(gameId: string): Promise<void>
 }
+
+interface LobbySource {                                   // the session and the catalog — step 25
+  openSession(playerId: string | null): Promise<SessionOpenResponse>   // playerId: step 29
+  catalog(): Promise<GamesListResponse>
+}
 ```
 
-`HttpSpinSource` in part 1, `SocketSpinSource` in part 2. The state machine, the reels and
-the presentation do not know which one is mounted. Watching that swap happen is the point of
-building it in this order — it turns the seam from a claim in a document into something you
-saw work.
+Each seam has **two implementations**: `HttpSpinSource` / `SocketSpinSource` and
+`HttpLobbySource` / `SocketLobbySource`. `main.ts` names them (`?transport=socket`, the
+default, or `?transport=http`), and nothing above either seam changes when the transport does.
+The state machine, the reels and the presentation do not know which one is mounted. Watching
+that swap happen is the point of building it in this order — it turns the seam from a claim in
+a document into something you saw work.
+
+> **Corrected at the maintenance pass after step 29 (debt 48), on step 25's evidence.** This
+> section read *"The swap touches exactly one file"* and showed a three-method `SpinSource`
+> (`join`, `requestSpin(betLevel, clientRoundId)`, `leave`) with one implementation per part.
+> Step 22 added `balance()`, step 23 added `roundState()` and the optional `abandon` signal on
+> two methods, and step 25 measured that the session and the catalog (`core/session.ts`,
+> `lobby/catalog.ts`) sat behind no seam at all (debt 17). It built `LobbySource` for them, so the
+> true sentence is "one file per seam, two seams" (step 25's tests A and B). Step 15's prediction
+> that `leave` "closes a subscription" did not come true: nothing is pushed, so `leave` sends
+> nothing on either transport.
 
 HTTP first also means every spin is reproducible with one `curl` line while the maths is
 still being verified, which a socket cannot give you.
@@ -725,10 +746,20 @@ RECOVERING → "what is the state of round <clientRoundId>?"
         show that balance.  → STOPPING
 
   → { state: "UNKNOWN", balance }
-        it never reached the server. Snap the reels back to the previous grid,
-        show that balance.  → IDLE
+        the server has no record of it, and no money moved: it never reached the
+        server, OR the process that took it died before settling (a crash writes
+        nothing — step 28). Snap the reels back to the previous grid, show that
+        balance.  → IDLE
 ```
 
+> **Corrected at the maintenance pass after step 29 (debt 79), on step 28's measurement.** The
+> `UNKNOWN` line read *"it never reached the server."* That was the whole truth until step 28 put
+> a database behind the round: a `kill -9` inside the settlement transaction writes nothing, so
+> after the restart the same question finds no record of a request that **did** reach the server
+> (step 28's tests D and F; step 29's test C, six kills). `UNKNOWN` is exact about the **money**
+> — none moved — and over-claimed about the **request**. The client's copy `YOUR LAST SPIN NEVER
+> REACHED IT` makes the same over-claim and is the owner's (debt 79's copy half stays open).
+
 Note what falls out for free: **a dropped connection cannot cost a player a win.** If the round
 happened, they see it play out late instead of losing it. That is a better outcome than any
 rollback scheme, and it costs one endpoint.
@@ -909,6 +940,27 @@ Real, but not persistent:
 That is why part 1 needs no database at all — and why part 2 is interesting: persistence is
 the moment the balance has to *survive* something.
 
+**In part 2 (since step 29) the PLAYER owns the wallet, and the session only points at it.**
+The two part-1 bullets above about the session are history, kept because they say why part 1
+needed no database; they are false today:
+
+- A **player** is an anonymous id the server mints and the browser keeps
+  (`localStorage["rfs.player"]`), and a `players` row. The wallet is created **with** the player,
+  in one act, opens at the default bankroll **once**, and never closes.
+- A **session** is the connection's (§7.3). Releasing one touches no money. A reconnect, a reload
+  or a closed browser opens a new session onto the **same** wallet; only a browser that lost its
+  player id (cleared storage, a private window, another device) starts at the default again.
+- Money moves only inside the round's settlement — the debit, the credit, the round and its ledger
+  entries in **one** transaction, whose debit is a guarded `UPDATE … WHERE balance >= bet`, so
+  "can the player afford it?" is decided by the database (step 29, owner's ruling Q3).
+- The ladder is no longer a placeholder: the owner kept its six values as the real ladder (step
+  29's ruling 6).
+
+> **Added at the maintenance pass after step 29.** The sentence *"The platform service session
+> owns the balance"* had been false since step 29, which moved the wallet onto the player (its
+> ruling 2) because §7.2 releases a session on every close and §7.3 promises the balance survives
+> every disconnect — step 26 measured those two colliding (debts 68, 71).
+
 Proposed starting values, all trivially editable:
 
 ```json
@@ -981,9 +1033,20 @@ events: [
 ]
 ```
 
-That fits §12.4's dispatch model: the kernel has no idea what a level is; a handler registered by
-the game does. The banner, the sound and the badge animation are then one handler added later,
-with nothing above it changed.
+**`levelUp` is a KERNEL event, like `lineWin`** — not a case for §12.4's registry. A player has
+one level across every slot and the level table is the platform's (below), so every slot's
+payload can carry a `levelUp`, and the platform — not any game — appends it. The kernel plays it
+with a second `case` beside `lineWin`; the banner, the sound and the badge animation are later
+additions to that case, with nothing above it changed. §12.4's registry routes events the kernel
+does **not** recognise to a game's handler, so it still has **no real case**: the genuine first
+one is a game-owned feature such as §10.5's `BONUS_PICK` or free spins.
+
+> **Corrected at the maintenance pass after step 29, on step 30's reading (its report (a)).** This
+> paragraph read *"That fits §12.4's dispatch model: the kernel has no idea what a level is; a
+> handler registered by the game does."* It contradicted the section's own placement of the level
+> table in the platform and its rule that a level spans every slot: a platform-wide event is the
+> kernel's. Step 19's ruling that "`levelUp` is the obvious second event type" for the registry
+> fell with it.
 
 #### What the model holds
 
@@ -1281,15 +1344,28 @@ client.
 #### `POST /session/open` → `SessionOpenResponse`
 
 ```ts
+interface SessionOpenRequest {      // the request BODY — step 29
+  readonly playerId: string | null; // the id this browser kept, or null on a first visit
+}
+
 interface SessionOpenResponse {
   readonly schemaVersion: number;   // never the literal 1 — see above
   readonly sessionId: string;       // opaque. Send it back; do not parse it.
-  readonly balance: number;         // whole coins (§9.1). The SERVER's number.
+  readonly playerId: string;        // step 29. The player this session spends for. Keep it.
+  readonly balance: number;         // whole coins (§9.1). The SERVER's number — the PLAYER's wallet.
 }
 ```
 
-Sent once, when the site loads. Creates the player's session and their wallet and hands back the
-wallet's balance.
+Sent once, when the site loads. **Finds the player the request names, or mints a new one** (with
+its wallet, at the default bankroll) when the id is absent or unknown, opens a session pointing at
+that player, and hands back the player id and the wallet's balance. The **server mints** player
+ids and the browser keeps whatever comes back (step 29, owner's ruling Q2). Nobody is ever refused
+a session over their id: there is no login to fail.
+
+> **Corrected at the maintenance pass after step 29.** The block above showed no request body and
+> no `playerId`, and the sentence read *"Creates the player's session and their wallet and hands
+> back the wallet's balance."* Both had been false since step 29: the session no longer has a
+> wallet of its own (§9.4), and the body names the player the browser kept.
 
 - **`balance` is the server's number and the client performs no arithmetic on it** (§7.5, §9.4).
   The top bar shows a value before this resolves; that value is a **prediction**, and this payload
@@ -1492,7 +1568,7 @@ One step per session. Every step ends with something the owner can break on purp
 | **20** | Win presentation | Stage A, Stage B looping, the autoplay variant, turbo scaling, loss messages. | How much of the feel comes from the rollup and the line cycle rather than the maths | Turbo shortens the whole presentation; autoplay never gets stuck on a win |
 | **21** | Money on screen | One formatter with full comma separators everywhere, `fitText` shrinking to the box, tabular figures, the credit/debit counters and their flashes. | Everything in §9.5 and §9.6 — why the box never grows and the counter never queues | `100,000,000,000,000` shrinks inside the pill without reflowing the bar; a second win arriving mid-rollup jumps to the target instead of queueing |
 | **22** | Bet ladder and wallet | Working stepper, optimistic client debit on the press, server-side debit and credit, session default bankroll, the §9.3 ceiling assertion. | Where money is allowed to be decided, and why the client's number is a prediction | 100 autospins leave the balance exactly where the arithmetic says; raising `maxBet` past the ceiling refuses to start the service |
-| **23** | Failure and recovery — **CONNECTION-level**<sup>[‡](#process-death-rule)</sup> | The 8 s spin timeout, `ERROR` and `RECOVERING`, the round-state query, autoplay cancelling itself, and the ask-don't-revert balance rule. | Why the client can never tell a lost request from a lost reply, and what to do about it | A spin whose **reply is lost**, whose **request never arrives**, and one sent while the service is **refusing connections**, all resolve correctly: a settled round plays out late, an unknown round returns the balance untouched, and neither is ever charged twice |
+| **23** | Failure and recovery — **CONNECTION-level**<sup>[‡](#process-death-rule)</sup> | The 8 s spin timeout, `ERROR` and `RECOVERING`, the round-state query, autoplay cancelling itself.<sup>[§](#row23-footnote)</sup> | Why the client can never tell a lost request from a lost reply, and what to do about it | A spin whose **reply is lost**, whose **request never arrives**, and one sent while the service is **refusing connections**, all resolve correctly: a settled round plays out late, an unknown round returns the balance untouched, and neither is ever charged twice |
 | **24** | Golden test + deploy shape | Seeded 100k-spin hash committed; slot service packaged as a Lambda handler while still running locally via `pnpm deploy`. | Why a pure function collapses a whole slot into one hash | Changing reel code moves the hash; changing easing does not |
 
 <a name="process-death-rule"></a>
@@ -1570,6 +1646,15 @@ else. No lint rule can protect it — adding a static value-import of the render
 `pnpm lint` and `pnpm -r build` both green while the bundle grows by ~481 KB. **The measurement is
 the guard**: `/` must fetch two JS files and no renderer chunk.
 
+<a name="row23-footnote"></a>
+**§ Row 23's build list lost its balance half (maintenance pass after step 29, debt 49).** It read
+*"…autoplay cancelling itself, **and the ask-don't-revert balance rule**."* That rule (§7.5: on a
+failed request the client asks the server for the balance and never reverts) was built at **step
+22**, with the optimistic debit it exists to correct: `SpinSource.balance()` and `GET /balance`.
+Step 23 built the round half — the timeout, `ERROR` → `RECOVERING` and the round-state query — and
+used step 22's ask rather than building a second one. The row now lists only what step 23 built.
+Its done-when did not change.
+
 ### Hosting — two opposite rules, on neighbouring path prefixes
 
 Written down together, here, rather than discovered separately at step 24. They contradict each
@@ -1599,10 +1684,34 @@ Begins only when the owner says part 1 is finished.
 |---|---|---|---|
 | **25** | WebSocket transport | One site-wide socket opened at the lobby, carrying lobby and slot traffic. `SocketSpinSource` replaces `HttpSpinSource`. | The swap touches one file and nothing above the seam changes |
 | **26** | Liveness | Heartbeat (15 s / 30 s), idle timeout (5 min, reset only by player input), connection state machine, blocking reconnect overlay. | A looping payline presentation still expires the session after 5 minutes |
-| **27** | Resume — **CONNECTION-level**<sup>[‡](#process-death-rule)</sup> | Round resume on reconnect, the step-23 recovery path carried onto the socket, fresh slot idle screen with the balance already correct. | A socket **dropped mid-spin on a live server** resumes correctly: the round is found by its `clientRoundId`, the presentation plays out late, and the balance shown is the server's — not one the client computed. Re-scoped from *"killing the server mid-spin"*, which this row cannot test and which **could not fail** — see the rule. |
-| **28** | Persistence — **and every process-death case handed over by an earlier row**<sup>[‡](#process-death-rule)</sup> | A real database behind the existing `Repository` interfaces. Sessions, rounds, balances survive a restart. | Swapping the implementation changes no calling code — **and the two done-whens moved here by the [process-death rule](#process-death-rule):** **(from row 23)** killing the platform mid-spin and restarting it resolves correctly both ways — a round settled before the crash returns its **recorded** result to a retry of the same `clientRoundId`, debited exactly once, and a round that never settled returns the balance untouched. **(from row 27)** killing the server mid-spin and reconnecting leaves the balance exactly right — **and can now fail**, because the session and the wallet survive the restart, so the balance is *recovered* rather than reset to the default bankroll. |
-| **29** | Profile and real bets | Player identity, persistent bankroll, the real bet ladder replacing the placeholder values. | The balance survives closing the browser |
-| **30** | Docker Compose | Both services plus the database, one command. | A fresh clone runs the whole stack with no manual setup |
+| **27** | Resume — **CONNECTION-level**<sup>[‡](#process-death-rule)</sup> | Round resume on reconnect, the step-23 recovery path carried onto the socket, fresh slot idle screen. | A socket **dropped mid-spin on a live server** resumes correctly: the round is found by its `clientRoundId` and the presentation plays out late. Re-scoped from *"killing the server mid-spin"*, which this row cannot test and which **could not fail** — see the rule. **The balance clause moved to row 29** (the owner's re-scope before step 27) — see the [row 27–32 note](#rows27-32-note). |
+| **28** | Persistence — **and the row-23 process-death case**<sup>[‡](#process-death-rule)</sup> | A real database behind the existing `Repository` interfaces. Sessions, rounds, balances survive a restart. | Swapping the implementation changes no calling code — **and the done-when moved here by the [process-death rule](#process-death-rule):** **(from row 23)** killing the platform mid-spin and restarting it resolves correctly both ways — a round settled before the crash returns its **recorded** result to a retry of the same `clientRoundId`, debited exactly once, and a round that never settled returns the balance untouched. A round that never settled is an OPEN round **held only by the live process** (step 28's ruling Q2), not a durable OPEN row: after a death there is no record, so it answers `UNKNOWN` (§7.6). **Row 27's process-death done-when moved on to row 29** — see the [note](#rows27-32-note). |
+| **29** | Identity and bankroll | Anonymous identity (a player id the browser keeps, a `players` row, nothing else) and the **persistent bankroll**: the wallet belongs to the player, and the connection session only points at it. The bet ladder loses the word "placeholder". | **(1)** The balance survives **closing the browser**. **(2, from row 27)** A socket dropped mid-spin on a live server resumes with the balance shown being **the server's**: the one that round produced. **(3, from row 28)** `kill -9`, restart, reconnect: the balance is **exactly right**, and can now fail. |
+| **30** | XP and levels | §9.7: `xpGained`, the `levelUp` event, `levels.json`, the badge and the track; bet levels gated by player level, enforced by the server. | A brand-new player spins at the default bet; `xpGained` equals `totalBet`; a level-up shows its event and the three numbers on both bars; a locked bet level is refused at the platform. |
+| **31** | Profile | The profile panel: the level, a name, the avatar, and reserved space for what comes later. | Pressing the profile button opens a pop-up showing the current level, a name and an avatar, and the name survives a browser close. |
+| **32** | Docker Compose | Both services plus the database, one command. | A fresh clone runs the whole stack with no manual setup |
+
+<a name="rows27-32-note"></a>
+> **Rows 27–32 were rewritten at the maintenance pass after step 29**, recording three re-scopes
+> and one split, each taken by the owner and measured by the step named:
+>
+> - **Row 27 (step 27).** It read *"…fresh slot idle screen **with the balance already correct**"*
+>   and its done-when ended *"…the presentation plays out late, **and the balance shown is the
+>   server's — not one the client computed**."* Step 26 measured that the clause could not fail
+>   there: a session release closed its wallet, so the win settled during a drop was gone and the
+>   reconnect showed a fresh bankroll (debt 71). The owner moved the balance clause to row 29, where
+>   the persistent bankroll is what can make it wrong. Step 27 built the round half.
+> - **Row 28 (step 28).** Its done-when carried two moved clauses; it read *"…**(from row 27)**
+>   killing the server mid-spin and reconnecting leaves the balance exactly right — and can now
+>   fail…"*. The owner deferred that clause to row 29 (every reconnect was still a new session at the
+>   starting bankroll, step 28's test J). And step 28 met row 23's "a round that never settled" with
+>   an OPEN round that lives in the process (its ruling Q2), which the old wording did not say.
+> - **Rows 29–32 (step 29, the owner's split).** Row 29 read *"Profile and real bets · Player
+>   identity, persistent bankroll, the real bet ladder replacing the placeholder values · The balance
+>   survives closing the browser"* — three sessions of work. The owner split it into 29 (identity
+>   and bankroll, carrying rows 27's and 28's deferred clauses), 30 (XP and levels), 31 (profile),
+>   and moved Docker Compose from 30 to **32**. Row 30's and row 31's done-whens are the owner's
+>   brief for the run that built them.
 
 **Storage is behind an interface from step 04**, with an in-memory implementation, precisely
 so step 28 is one new class and no changes anywhere else — the same trick as `SpinSource`
```
