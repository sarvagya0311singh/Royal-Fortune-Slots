# The board

**Writer:** the lead, until the project manager's first **working** session (step 74's dry run was
read-only and does not count). After that, **only the project manager** writes this file. The one
exception: a ticket's **sign-off** line at Lead Review, and that ticket's move to Done with it,
which the **lead session** writes when the owner says so (the owner's ruling, step 78, amending T6).

**Questions for the owner:** every one, open or answered, is in [`QUESTIONS.md`](QUESTIONS.md).

**Columns:** Backlog → Ready → In Progress → Lead Review → Done, plus **Rework**.
**Rework outranks new work.** A ticket reaches **Done** only after the owner's written sign-off.

**The four gates (T6):** 1 GDD sign-off · 2 maths freeze · 3 playable build · 4 release.

**Ticket ids:** `VR-<n>` Viking Raid · `SR-<n>` Synth Run · `BL-<n>` the bet ladder, every slot
(added 2026-12-13, step 82, for the lead's BL-1) · `PL-<n>` the platform: work that serves every
game and names none (added 2026-12-20, step 87, for the lead's PL-1, the game-state storage) ·
`VR-ART` Viking Raid's own art, one ticket with no number (added 2026-12-22, step 92).

**The owner's plan order (2026-12-20, for run 87–90 and after; passed on by the lead session).** The
letters are the owner's. Where a letter has no ticket yet, it is only planned: its owner and its scope
are not set here, and nothing is designed on this board.

**Where it stands, 2026-12-28 (step 108; this line wins over the older text below):** **Viking Raid's art is signed
off: VR-ART** (**D**) **is Done**, with the cover behind the reels at 70 % black. Also Done: **A** (VR-2), **B** (PL-1),
**C** (the client seam and the frontend agent, steps 93–94), Viking Raid's slot service (**VR-4**) and its screens
(**VR-3**, gate 3). All of it is local only; nothing is deployed.

- **In Backlog, next: VR-5**, the release (gate 4). It waits for one answer from the owner: his acceptance that the
  platform cannot be rolled back past migration 009. Then come the runbook's lines, listed on the ticket.
- **In Backlog, parked by the owner: BL-1** (**E**, the bet ladder). The bets stay as they are for now, and nothing
  may be built from its design without his word.
- **Lead Review and Rework are empty. No question is Open.**

1. **Now, side by side:** **A** = **VR-2**, Viking Raid's maths (the mathematician, with the backend
   reviewing feasibility), and **B** = **PL-1**, the game-state storage (the lead, steps 89–90). Both
   were In Progress. **2026-12-20, step 88:** VR-2 is in **Lead Review** for gate 2; PL-1 is still In
   Progress. **2026-12-20, step 91:** VR-2 is in **Rework** (the owner's Q45 c: free games more often,
   so the mathematician retunes); PL-1 is in **Lead Review** (steps 89–90 done), waiting for the
   owner's sign-off. **Later in step 91:** the rework is done and VR-2 is back in **Lead Review** for
   gate 2. Both A and B now wait for the owner.
2. **Then D:** Viking Raid's art. *This is VR-ART, Done since 2026-12-28.*
3. **Then C:** the frontend agent and the game-client hook. *Planned, no ticket yet.*
4. **Then E and F:** **E** = **BL-1**, the bet-ladder rework (designed in step 100, parked in Backlog since 2026-12-23); **F** = the phase-1 extras.
   *F is planned, no ticket yet.*

---

## Rework

*(none)*

## Lead Review

*(none)*

## In Progress

*(none)*

## Ready

*(none)*

## Backlog

### VR-5 · Viking Raid's release

- **Owner:** **lead**, with **you, the owner,** running it. Opened 2026-12-23 (step 103).
- **Gate:** 4 — release
- **Status:** **Backlog, waiting on one answer from you:** your acceptance that the platform cannot be rolled back
  past migration 009 (below). After that, only the runbook's lines are left. Gate 3 is passed (step 106), and all of
  Viking Raid's art is signed off, the cover included (**VR-ART**, Done 2026-12-28, step 108). Nothing is deployed.
- **Delivers:** Viking Raid live for players, by following
  [the runbook](../runbooks/viking-raid-launch.md). It is written, and none of it has been run.

**Know this before you agree: the platform cannot be rolled back past this release.** It adds migration 009 to the
live database, and the old platform refuses to start on a database newer than itself. This holds from the
runbook's § 6, when `main` moves. If Viking Raid misbehaves, you take its address out of `SLOT_SERVICES`: it leaves
the lobby, Synth Run stays, and players' waiting free games are kept. A fault in the platform itself has to be
fixed and released forward (§ 8).

**The gate-4 checklist.** The project manager ticks a line here when the person named on it says it is done.

Before the release:
- [x] **VR-3 is signed at gate 3.** Met 2026-12-28 (step 106). *You.*
- [x] **VR-ART is supplied, and `pnpm release:check viking-raid` passes.** Met 2026-12-24 (step 105): all 37
  pictures are Viking Raid's own. *You supplied the art; the lead ran the check.*
- [x] **The scatter's picture is the one you chose** (Q58 a): one picture, the horns over the shield. Met 2026-12-24
  (step 105) by `symbol.scatter`. *Ticked on the instruction for step 105.*
- [x] **The counter's plate is supplied:** `game.plate`, 360 × 28 (720 × 56 at @2x). Met 2026-12-24 (step 105). The
  release check now notices if it is missing. *You supplied it; the lead added it to the game.*
- [x] **The cover behind the reels is in the game** (Q82 a). Met 2026-12-28 (step 107; 70 % black since step 108).
  `pnpm release:check viking-raid` now fails without it, and passes with it (38 pictures). *The lead.*
- [x] **You have signed off the cover,** at 70 % (Q86, on VR-ART). Met 2026-12-28 (step 108). *You.*
- [ ] **You accept that the platform cannot be rolled back** past migration 009 (above). Not given yet. *You.*

The release: [the runbook](../runbooks/viking-raid-launch.md), §§ 0 to 7 in order, stopping at any answer it does not
expect. *You run it; the lead confirms each line.*
- [ ] **§ 0, the gate:** every check is green on `dev`, `dev` is pushed, you have said "release", and the AWS and
  Railway plans have not run out.
- [ ] **§§ 1 to 3, the `rfs-viking-raid` Lambda and its Function URL:** the package, the role and log group, then the
  function and its address. An unsigned call to the address must be refused (403).
- [ ] **§ 4, the invoker's IAM policy:** `rfs-platform-invoker` may call the new function. Synth Run's policy is not
  touched.
- [ ] **§ 5, the real function, tried from your PC** before any player.
- [ ] **§ 6, `main` moves:** the new platform (migration 009) and the new client go live. From here the platform
  cannot be rolled back.
- [ ] **§ 6, live check 1, Synth Run is as before.** If it fails, § 7 is not done.
- [ ] **§ 7, the production `SLOT_SERVICES` entry:** Viking Raid's address is added, and it appears in the lobby.
- [ ] **§ 7, live check 2, Viking Raid as a new player.**
- [ ] **§ 7, the end:** the release record is written in `docs/releases/`, and the board and CLAUDE.md are updated.

- **Step records:** [step 103, the launch prep](../steps/103-viking-raid-launch-prep.md) ·
  [step 106, gate 3 and the owner's answers](../steps/106-gate-3.md) ·
  [step 107, the cover behind the reels](../steps/107-reel-cover.md) ·
  [step 108, the cover at 70 %](../steps/108-reel-cover-70.md)
- **Gate result:** the lead session's per-agent snapshot check of each project-manager call (step 78) is recorded
  in that step's record; the latest is step 108's.
- **Handoffs:**
  - [opened, with the checklist, project manager, 2026-12-23 (step 103)](../handoffs/2026-12-23-project-manager-gate-4.md)
  - [the three art lines ticked, project manager, 2026-12-24 (step 105)](../handoffs/2026-12-24-project-manager-VR-ART.md)
  - [gate 3 ticked, the cover added, the runbook's parts listed, project manager, 2026-12-28 (step 106)](../handoffs/2026-12-28-project-manager-VR-3.md)
  - [the cover's line ticked, its sign-off listed, project manager, 2026-12-28 (step 107)](../handoffs/2026-12-28-project-manager-VR-ART.md)
  - [the cover's sign-off ticked, project manager, 2026-12-28 (step 108)](../handoffs/2026-12-28-project-manager-VR-ART-done.md)
- **Sign-off:** —

### BL-1 · Rebalance the bet ladder against player level AND balance

- **Owner:** **lead** (opened 2026-12-13, step 82, the lead's call). The design was written by the
  **mathematician** (the measurements) and the **product manager** (what the player sees).
- **Status:** **Backlog, PARKED BY THE OWNER** since 2026-12-23 (step 102). It starts again only when he says
  so. Before that, in Lead Review the same day (step 100), as a design for his decision.
- **The owner's word, 2026-12-23** (his answer to Q67): "Basically what I said about changing the bet, leave that
  thing for now. What we already have should be kept here, like the old version of bet levels and old strategy of
  showing bets as we have in our Synthren. We will have the same for this now. Leave the answers that I have
  provided. Ignore those." So both games keep today's ten bets, level gates and way of showing them, for now.
- **Nothing is built, and nothing may be built from the design without his word.** The answers he first gave to
  Q67–Q74 are withdrawn and are not to be used.
- **The design is kept for whenever he returns to it:** [what the player sees](../gdd/bl-1-bet-ladder.md) ·
  [the measurements](../../tools/sim/reports/bl-1.md).
- **Gate:** none of the four. The owner reviews it in Lead Review like every ticket.
- **Slots:** Synth Run **and** Viking Raid, both.
- **Delivers:** the owner's rework of the bet ladder. A higher-level player with a modest balance should not
  be pushed to bets he cannot sustain. So far there is only the design (step 100).
- **Today's ladder, which stays:** the 2026-12-13 ladder (step 82), the same in both games: ten total bets 100,000 · 200,000 ·
  300,000 · 500,000 · 750,000 · 1,000,000 · 2,000,000 · 3,000,000 · 5,000,000 · 10,000,000, default 100,000,
  level gates `[1, 1, 1, 2, 3, 4, 5, 6, 8, 10]`. It lives in each game's `math/betLevels.json`.
- **Questions** (in [`QUESTIONS.md`](QUESTIONS.md)):
  - **Answered 2026-12-23:** Q67 a, today's bets and level gates stay for now. **Q68–Q74** are closed as not
    needed for now;
  - **Answered earlier, and used in the design:** Q26 (the level table), Q27 (the owner's sliding window of bets), Q33 a
    (a balance gate, its share to be measured), Q54 a (the level gate is skipped on a free round).
- **Gate result:** the lead session's per-agent snapshot check (step 78); step 100's are from its record's § 4:
  - 2026-12-22, step 100, **mathematician**: **PASS**, 5 paths, all its own. Usage 286,068 tokens, 84 tool
    uses, 1,626 s. It read some files through Bash, which its role file does not allow, and said so itself;
    nothing was written that way.
  - 2026-12-22, step 100, **product-manager**: **PASS**, 2 paths, all its own. Usage 136,994 tokens, 41 tool
    uses, 168 s.
  - 2026-12-23, step 100, **project-manager** (to Lead Review, Q67–Q75): recorded in
    [`docs/steps/100-bl-1-design.md`](../steps/100-bl-1-design.md).
  - 2026-12-23, step 102, **project-manager** (back to Backlog): recorded in
    [`docs/steps/102-q75-and-bl-1-parked.md`](../steps/102-q75-and-bl-1-parked.md).

#### The parked design, in plain words (kept as the record; nothing here waits for an answer)

**What it is.** A proposal from step 100 for which bets a player is offered, in both games. **It was not
adopted.** The figures are the mathematician's, from simulated sessions; the lead checked three of them with
separate code, and they agree within the error. I measured nothing.

**The problem it measured.** Take a level-10 player with 50,000,000 coins who always plays the highest bet offered.
Today he is out of coins within 2,000 spins in 99.48 % of sessions on Synth Run and 99.52 % on Viking Raid.
Half of those sessions are over by spin 13.

**Both agents recommended one new rule:** the balance must be 100 times the bet (a cap of 1 %), and 100,000 is
always allowed. Your ten bets and their level gates would stay as they are.

| the same player | Synth Run, out of coins by 2,000 spins | Viking Raid |
|---|---|---|
| today | 99.48 % | 99.52 % |
| **with the 1 % rule** | **7.1 %** | **8.6 %** |

**What it would cost**
- **The big bets would need a big balance:** 500,000 needs 50,000,000 coins, and 10,000,000 needs 1,000,000,000.
- **Levels would come more slowly for a player who bets high:** from level 1 with 50,000,000 on Synth Run, level 10
  after about 670 spins instead of 77. A player who stays on 100,000 sees no change.

**What it would not fix:** a small balance. With 5,000,000 coins even 100,000 is 2 % of it, and 55.5 % of Synth
Run sessions are out of coins within 500 spins.

**How it differs from your sliding window (Q27).** A window moved by level alone hides the low bets, so players
can hold coins and have nothing to press; the mathematician advises against it. The proposal hides no low bet.
Your longer list of bets can still be added later, above 10,000,000.

**How far to trust it.** The figures assume three playing habits, because nobody knows yet how real players
behave. The order of the designs is firmer than the exact rates.

**If you return to it:** say so, and the choice of design (Q67) and its details (Q68–Q74) are asked again.
`pnpm sim:bl-1` checks the measurements, in about a minute.

- **Step records:** [step 102, parked](../steps/102-q75-and-bl-1-parked.md) ·
  [step 100, the design](../steps/100-bl-1-design.md) ·
  [step 82, today's ladder](../steps/82-bet-ladder.md)
- **Handoffs:**
  - [the new ladder in `betLevels.json`, mathematician, 2026-12-13 (step 82)](../handoffs/2026-12-13-mathematician-step-82.md)
  - [the golden hashes re-recorded, backend, 2026-12-13 (step 82)](../handoffs/2026-12-13-backend-step-82.md)
  - [BL-1 opened, questions copied, project manager, 2026-12-13](../handoffs/2026-12-13-project-manager-BL-1.md)
  - [the measurements, mathematician, 2026-12-22 (step 100)](../handoffs/2026-12-22-mathematician-BL-1.md)
  - [the player's side, product manager, 2026-12-22 (step 100)](../handoffs/2026-12-22-product-manager-BL-1.md)
  - [moved to Lead Review, questions copied, project manager, 2026-12-23 (step 100)](../handoffs/2026-12-23-project-manager-BL-1.md)
  - [parked, back to Backlog, project manager, 2026-12-23 (step 102)](../handoffs/2026-12-23-project-manager-BL-1-parked.md)
- **Sign-off:** —

## Done

### VR-ART · Viking Raid's own art

- **Owner:** **lead**
- **Gate:** 4 — release. It blocked only Viking Raid's release; the checklist is on **VR-5**, in Backlog.
- **Status:** **Done** since 2026-12-28 (step 108). The owner signed off the first 15 pictures (step 106, Q84), then the
  cover behind the reels at 70 % (step 108, Q86). Before that, in Lead Review from 2026-12-24 (step 105), and in
  Backlog from 2026-12-22 (step 92), waiting for the art.

#### The cover behind the reels: 70 % black, signed off

**Installed at 50 % in step 107, made 70 % in step 108, both on 2026-12-28, on your PC only.** The facts are the lead
session's. I measured nothing.

- **The owner's words, in order:**
  - Q79, asking for it: "we can have a cover behind the reel in a way like the background cover is seen but not
    completely like having a black cover with 50% opacity";
  - Q81, "b: a picture of its own"; Q82, "a: yes, before" (before the release);
  - **Q85**, shown it at 50 %: **"70% make it"**;
  - **Q86**, shown it at 70 %: **"a: yes, signed off"**.
- **What it is:** `game.reelCover`, black at **70 %** opacity, 916 × 554, exactly the reel grid at (132, 132). Step 108
  changed only how dark it is.
- **Where it lies:** between the background and the frame. The symbols and the frame are above it and keep their
  brightness.
- **Nothing has to be supplied:** the project's own script makes it (`tools/assetgen/reel_cover.py`). An artist can
  replace it later with no code change.
- **Optional per game:** Synth Run has none and looks exactly as before, pixel for pixel.
- **The release check requires it:** `pnpm release:check viking-raid` fails without it, and passes with it (38
  pictures). It does not check how dark it is.

**His other answers of 2026-12-28 ask for no change:** Q77 a, the spare logo is kept for the lobby card's later
design; Q78 b, the splash stays as it is; Q80 a, the symbols are clear enough.

#### For the owner, in plain words

**The first 15 pictures.** You supplied them on 2026-12-24 and signed them off on 2026-12-28. The facts are the lead
session's. I measured nothing.

- **Installed:** the 11 symbols, the background, the splash, the frame, and the plate behind the free-games
  counter. With the blurred and small copies made from them, the pack was 37 pictures; the cover makes it 38.
- **No Synth Run picture is left in it,** and Synth Run's own files are unchanged, byte for byte.
- **`pnpm release:check viking-raid` passes.** It still fails if one picture is marked a stand-in or has no licence.
- **The scatter** shows the two horns crossed over the red shield, as you chose (Q58 a).
- **Nothing is deployed.**

**Where to look:** [the same reels with no cover, at 50 % and at 70 %](../art/vr-art/21-cover-none-50-70.jpg). At 70 %, in
the game: [the base game](../art/vr-art/19-cover-70-base-game.jpg) and
[the reels moving](../art/vr-art/20-cover-70-reels-moving.jpg). Screenshots 13 to 17 show the 50 % cover of step 107.
Or play the game (how to is on VR-3, below).

**What needs your word:** nothing more. Every picture is signed off, and every question on this ticket is answered.

#### The ticket's record

- **The owner's ruling, 2026-12-22** (as passed on by the lead session): development continues **without** Viking
  Raid's own art, on Synth Run's art as stand-ins (GDD §8.0), and the art is made later. **No Synth Run art may
  ship in the final Viking Raid.**
- **Delivered** (sizes from [the GDD](../gdd/viking-raid/GDD.md), §8.1 and §8.3; what each picture shows is
  written there; the cover, asked for later, is described above):

  | piece | @1x | @2x |
  |---|---|---|
  | the 11 symbols: horned helmet · axe · longship · raven · Thor's hammer (wild) · the scatter, its war horns OVER the shield (Q58 a) · A · K · Q · 10 · 9 | 180 × 180 each | 360 × 360 each |
  | `game.bg` | 1180 × 800 | 2360 × 1600 |
  | `game.frame` | 988 × 626 | 1976 × 1252 |
  | `game.splash` | 1180 × 800 | 2360 × 1600 |
  | `game.plate`, behind the free-games counter | 360 × 28 | 720 × 56 |

  Files enter as **@2x only**; the @1x files, the motion-blur variants and the paytable thumbs are made
  from them, never drawn. Every file needs a recorded licence and source (GDD §8).
- **Later, not part of this delivery:**
  - the lobby card: its design comes later, by the owner's ruling, and the lobby tile is the placeholder until
    then. `lobby.hero.viking-raid` is 380 × 560 (@2x 760 × 1120) if the design uses one (GDD §8.3);
  - the animation sprite sheets, eleven in all, each frame the symbol's own size (GDD §8.2).
- **D44 (the war horns behind or over the shield): settled.** The owner answered **Q58 a** on 2026-12-22: Q8 b
  stands, **one** scatter picture, the horns **over** the shield.
- **Gate result:** the lead session's per-agent snapshot check (step 78):
  - 2026-12-22, step 92, **project-manager** (this ticket, VR-3 to Ready, the plan order, Q58): **PASS**, 3 paths,
    all its own: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
    `docs/handoffs/2026-12-22-project-manager-VR-ART.md`. Usage 113,764 tokens, 29 tool uses, 99 s.
    (Recorded by the lead session.)
  - 2026-12-24, step 105, **project-manager** (to Lead Review, Q77–Q80): the lead session records it in the step record.
  - 2026-12-28, step 106, **project-manager** (the open art item): recorded in the step record.
  - 2026-12-28, step 107, **project-manager** (the cover installed, Q85): recorded in
    [`docs/steps/107-reel-cover.md`](../steps/107-reel-cover.md).
  - 2026-12-28, step 108, **project-manager** (this move to Done): recorded in
    [`docs/steps/108-reel-cover-70.md`](../steps/108-reel-cover-70.md).
- **Step records:** [step 105, the art installed](../steps/105-vr-art.md) ·
  [step 106, gate 3 and the owner's answers](../steps/106-gate-3.md) ·
  [step 107, the cover behind the reels](../steps/107-reel-cover.md) ·
  [step 108, the cover at 70 %](../steps/108-reel-cover-70.md)
- **Handoffs:**
  - [opened, project manager, 2026-12-22 (step 92)](../handoffs/2026-12-22-project-manager-VR-ART.md)
  - [the stand-in pack and the plate's proposed size noted, project manager, 2026-12-22 (step 95)](../handoffs/2026-12-22-project-manager-run-92-95.md)
  - [moved to Lead Review, questions copied, project manager, 2026-12-24 (step 105)](../handoffs/2026-12-24-project-manager-VR-ART.md)
  - [the cover recorded as an open item, project manager, 2026-12-28 (step 106)](../handoffs/2026-12-28-project-manager-VR-3.md)
  - [the cover installed, Q85 asked, project manager, 2026-12-28 (step 107)](../handoffs/2026-12-28-project-manager-VR-ART.md)
  - [moved to Done, project manager, 2026-12-28 (step 108)](../handoffs/2026-12-28-project-manager-VR-ART-done.md)
- **Sign-off:** signed off by the owner, 2026-12-28 — the 15 pictures of step 105: "Yes, signed off"; the cover behind the reels,
  at 70 % (Q86): "a: yes, signed off".

### VR-3 · Viking Raid's screens on placeholder art

- **Owner:** frontend, with the **lead** (the kernel's side)
- **Gate:** 3 — playable build. **PASSED 2026-12-28.**
- **Delivers:** Viking Raid playable in the browser on placeholder art.
- **Status:** **Done**, gate 3 signed off 2026-12-28 (step 106). The owner played it locally, on its own art, and
  said: "I have played the Viking Ride game and it's look quite good." Asked if he saw anything else to write down:
  "Nothing else". Before that, in Lead Review from 2026-12-22 (step 98). The Lead Review text below is kept as the
  ticket's record.
- **On the final art** since step 105 (2026-12-24). It was built and checked on stand-ins, as the text below
  records. It is still local only, and nothing is deployed. The release waits for **gate 4**; its checklist is on
  **VR-5**, in Backlog.
- **Needs, all met:** VR-2 at gate 2 (2026-12-21); the client seam (step 93); the frontend agent (step 94);
  the slot service, **VR-4** (step 95, signed off 2026-12-22); the RULES section about free games, Q60 a
  ([step 97](../steps/97-free-games-rules.md)).
- **Questions, all answered** (in [`QUESTIONS.md`](QUESTIONS.md)):
  - **Answered 2026-12-28, after he played it:** Q79, in his own words: he wants a cover behind the reels. It is
    on **VR-ART** (installed in step 107, signed off in step 108), and it does not reopen this ticket. Q80 a: the symbols are clear enough;
  - **Answered 2026-12-22, after step 98:** Q64 a (the words on the screens stay as listed), Q65 a (the
    1-second wait before a popup stays) and Q66 a (new words when a free game fails, built in
    [step 99](../steps/99-q66.md));
  - **Answered 2026-12-23:** Q75 a (after a lost connection, a free game's notice says GAME NOT PLAYED and speaks
    of no bet), built in [step 102](../steps/102-q75-and-bl-1-parked.md);
  - **Answered 2026-12-22:** Q59 a, Q60 a (built in step 97), Q61 a, and Q62 in his own words (built in
    step 98; its exact words are part of Q64).
- **Art:** Viking Raid's own, since step 105 (**VR-ART**, above). Until then, Synth Run's pictures as stand-ins and
  a generated scatter (GDD §8.0).
- **Gate result:** the lead session's per-agent snapshot check (step 78), on the lead session's word:
  - 2026-12-22, step 97, **frontend** (the RULES section): **PASS**, 4 paths, all its own. Usage 130,751
    tokens, 63 tool uses, 274 s.
  - 2026-12-22, step 98, **frontend** (the screens): **PASS**, 9 paths, all its own. Usage 266,021 tokens,
    63 tool uses, 454 s.
  - 2026-12-22, step 98, **project-manager** (to Lead Review, Q64–Q66): recorded in
    [`docs/steps/98-vr-3-screens.md`](../steps/98-vr-3-screens.md).
  - 2026-12-28, step 106, **project-manager** (this move to Done): recorded in
    [`docs/steps/106-gate-3.md`](../steps/106-gate-3.md).

#### For the owner, in plain words

**What you reviewed.** Viking Raid's free games, on the screen. The facts below come from the step
record and the frontend's note. I measured nothing.

- **The trigger:** autoplay stops and the bet, `i` and SPIN are held. If the spin won nothing, the win box
  says FREE GAMES. A popup then shows 8 FREE GAMES, your bet and START.
- **The free games** play by themselves at the bet that won them, and no bet is taken. FREE GAMES REMAINING
  drops as each one starts, and FREE GAMES WIN adds up in the win box.
- **Three or more scatters during them** add 5, with a popup that closes itself after 2 seconds.
- **The end:** FEATURE COMPLETED shows the free games' total. After COLLECT, the win box shows COMBINED WIN:
  that total plus the trigger spin's own win.
- **If you leave and return,** you go straight into the games left, with no popup.
- **The paytable's RULES page** has a FREE GAMES section.

**What the lead checked** in a real browser, locally: five scenarios, all pass, with no console error. In every
round the balance was the one before, minus the bet, plus the win, checked against the database, and no free
game took a bet. Synth Run plays as before.

**What is not finished, or was not checked:**
- *(settled in step 105)* every picture was a stand-in; they are now Viking Raid's own;
- *(settled in step 105)* the counter had no plate behind it; it now has one;
- Viking Raid's tile in the lobby is still the placeholder. Its own card comes later, by your ruling;
- *(settled in step 99, Q66 a)* if a free game fails, the win box now says THE GAME WAS NOT PLAYED. The game
  is not lost;
- the scatter's own animation comes in a later phase;
- a LEVEL UP on a trigger spin was not tried live. By the code it waits until COLLECT.

**How to play it**

1. In the repository's folder, run `pnpm -r build` once.
2. Open four terminals there, one command in each, and leave them running: `pnpm slot` ·
   `pnpm slot:viking:debug` · `pnpm platform:local` · `pnpm dev`. The `:debug` is what allows a forced trigger.
3. Open http://localhost:5173/ and press **Viking Raid**.
4. Play a few ordinary spins.
5. **Force a trigger:** press F12, open the Console, enter the line below, then press SPIN in the game. It works
   for one spin, so enter it again each time.

   ```js
   window.spinSource.debugForceOffsets([16,10,6,9,9])
   ```

6. Press START and watch the free games, then COLLECT.

**What to try**

| try | expect |
|---|---|
| the same line with `[17,19,18,21,6]` | a trigger that wins nothing: FREE GAMES in the win box, then START |
| the first line again, during a free game | 5 MORE FREE GAMES |
| the bet, `i` or SPIN during the free games | nothing happens; STOP, turbo and home still work |
| reload the page in the middle, or with START still up | straight back into the games, no popup |
| start autoplay, then force a trigger | autoplay stops, and stays off after COLLECT |
| `i`, then RULES, outside the free games | WILD, then FREE GAMES |

Step 98's last table has more, with two ways to break the code on purpose. Screenshots on the real art are
in `docs/art/vr-art/`. The older ones, on stand-ins, are in `docs/art/vr-3/` (RULES pages in `docs/art/vr-3/rules/`).

**What needs your word:** nothing more. Gate 3 is passed, and every question on this ticket is answered.

- **Step records:** [step 97, the RULES section](../steps/97-free-games-rules.md) ·
  [step 98, the screens](../steps/98-vr-3-screens.md) · [step 106, gate 3](../steps/106-gate-3.md)
- **Handoffs:**
  - [moved to Ready, project manager, 2026-12-22 (step 92)](../handoffs/2026-12-22-project-manager-VR-ART.md)
  - [unblocked, questions copied, project manager, 2026-12-22 (step 95)](../handoffs/2026-12-22-project-manager-run-92-95.md)
  - [the RULES section, frontend, 2026-12-22 (step 97)](../handoffs/2026-12-22-frontend-Q60-rules.md)
  - [the screens, frontend, 2026-12-22 (step 98)](../handoffs/2026-12-22-frontend-VR-3.md)
  - [moved to Lead Review for gate 3, project manager, 2026-12-22 (step 98)](../handoffs/2026-12-22-project-manager-VR-3.md)
  - [now on the real art, project manager, 2026-12-24 (step 105)](../handoffs/2026-12-24-project-manager-VR-ART.md)
  - [moved to Done, project manager, 2026-12-28 (step 106)](../handoffs/2026-12-28-project-manager-VR-3.md)
- **Sign-off:** gate 3 signed off by the owner, 2026-12-28 — "I have played the Viking Ride game and it's look quite good."

### VR-4 · Viking Raid's slot service (local only)

- **Owner:** **backend**, with the **lead** (the scaffolding)
- **Gate:** — (none of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** `games/viking-raid/service/`: the base game, the scatter, the free games, the opaque
  state, the next round (paid or free) in every reply, and the game's own data in the config, on the
  maths frozen at gate 2.
- **Status:** **Done**, signed off 2026-12-22. Before that, in **Lead Review** from 2026-12-22 (step 95),
  **opened directly in Lead Review**: it was decided, built and checked in one step.
- **NOT released.** Its Lambda, production's settings and the release itself wait for **gate 4** (**VR-5**, in
  Backlog). VR-ART, which they also waited for, is Done since 2026-12-28. Step 95 is committed and pushed to `dev` (`2252d25`, run 92–95). Nothing is deployed.
- **Gate result:** the lead session's per-agent snapshot check (step 78), on the lead session's word:
  - 2026-12-22, step 95, **backend**: **PASS**, 24 paths, all its own: 23 under
    `games/viking-raid/service/`, and `docs/handoffs/2026-12-22-backend-VR-service.md`. The call stopped
    once, correctly, because pnpm asked for an install (the lead's mistake with the lockfile), and was
    resumed. Usage 369,739 tokens in all, 111 tool uses, 919 s for the second half (559 s for the first).
    While it ran, the lead edited nine files of steps 93–94; those are the lead's.
  - 2026-12-22, step 95, **project-manager** (this ticket, VR-3, VR-ART, Q59–Q63): **PASS**,
    3 paths, all its own: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
    `docs/handoffs/2026-12-22-project-manager-run-92-95.md`. Usage 99,664 tokens, 25 tool uses, 95 s.
    (Recorded by the lead session)
- **What the backend proved** (from its note; I measured nothing):
  - **47 tests pass**, and 43 of 43 deliberate breaks were caught;
  - **parity with the simulator: 0 differences** over 100,000 base spins and the 9,676 free games they
    won, and over 20,000 rounds rolled by the service itself;
  - **its golden**, 100,000 paid spins with every feature played out: spin `6c7f4f7c…2491`, maths
    `42b86101…ab32`;
  - **Synth Run untouched:** `pnpm golden` same / same; nothing changed under `games/synth-run` or
    `games/viking-raid/math`.
- **The lead's end-to-end check** (the lead session's word): local, through the platform's API and a
  throwaway Postgres. **14 of 14 checks pass, run four times:**
  - a forced trigger at 300,000 gives 8 free games with no debit, at the locked bet whatever the client
    sends;
  - a retrigger with five scatters adds 5; a retrigger on the last game;
  - leaving and returning in a new session keeps the state;
  - a lost reply replays one game, not two;
  - three tabs at once: the stale ones are refused, 409;
  - 18 free games paid 23,340,000, and wallet = ledger = the script's own count;
  - Synth Run in between is unaffected.
- **The SCREEN was not part of this ticket**: it is **VR-3**, above. In step 95 the game was seen in a browser only with throwaway client code from
  outside the repository, and with none.
- **What the owner runs and tries to break:** the backend's note, "What the owner runs, and tries to
  break", items 1–4.
- **Question on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md)): **Q63**, a stored state the service
  cannot read. **Answered 2026-12-22, a:** it stays refused, and the lead repairs the row by hand.
- **Step record:** [`docs/steps/95-viking-raid-service.md`](../steps/95-viking-raid-service.md)
- **Handoffs:**
  - [the slot service, backend, 2026-12-22 (step 95)](../handoffs/2026-12-22-backend-VR-service.md)
  - [opened in Lead Review, questions copied, project manager, 2026-12-22 (step 95)](../handoffs/2026-12-22-project-manager-run-92-95.md)
- **Sign-off:** Signed off by the owner, 2026-12-22 ("Sign off VR-4"); docs/steps/95-viking-raid-service.md, and docs/steps/96-commit-rule.md (his answers)

### PL-1 · The game-state storage (ARCHITECTURE §19)

- **Owner:** **lead** (opened 2026-12-20, step 87, on the lead session's instruction; the owner's plan
  item **B**)
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** the build of ARCHITECTURE §19 as revised in step 78, in two lead steps of this run:
  - **step 89, the server side:** migration `009_game_state.sql`, the contract, the platform's
    `slot.state`, and the spin's paid / free enforcement;
  - **step 90, the client side:** the slot cover waits for `slot.state`.
- **Done:** 2026-12-21, moved from Lead Review by the lead session with the sign-off line below (the owner's
  ruling, step 78). Built, not released: the platform with migration 009, then the client (step 89 §5). The
  Lead Review text below is kept as the ticket's record.
- **Status:** **Done**, signed off 2026-12-21. Before that, in **Lead Review** from 2026-12-20 (step 91),
  moved from In Progress by the project manager on the lead session's instruction. **Both steps are done:**
  step 89, the server side
  ([`docs/steps/89-game-state-server.md`](../steps/89-game-state-server.md)), and step 90, the client
  side ([`docs/steps/90-game-state-client.md`](../steps/90-game-state-client.md)). The run's close is
  [`docs/run-87-90-close.md`](../run-87-90-close.md). It waited there for the owner's sign-off, now
  given: the sign-off line below, written by the lead session (step 78).
- **Before (history):** **In Progress** from 2026-12-20 (step 87). The lead built it in steps 89–90 of
  run 87–90, side by side with VR-2.
- **Not named in this ticket:** the rest of §19.9 (the other kernel hooks, the validator's "a bet
  ladder only grows", the release of §19.8). Where those go is for the owner and the lead; C in the
  plan above is planned, without a ticket.
- **Answered questions that bear on it** (in [`QUESTIONS.md`](QUESTIONS.md)): A77-1 … A77-10, **Q2**
  (a size limit on a game's state: "yes"), **Q3** (one version-check rule for every round: "a yes one
  rule") and **Q4** with its 2026-12-13 addition (`slot.state` only on entering a slot from the lobby;
  every spin reply carries a free-spins entry, `{}` when none). `docs/decisions.md` (2026-12-13)
  records Q4 as superseding §19.4–§19.6's `null` for "no state" and the game's own events, "to be
  applied in a later lead step". ARCHITECTURE §19 still reads as before (checked 2026-12-20). The lead
  applies it; this board does not.
- **Open question that bears on it** (added 2026-12-20, step 88; in [`QUESTIONS.md`](QUESTIONS.md),
  **Open**): **Q51**, the backend's question from VR-2's review: where the free-spins entry lives on
  the wire (Q4's addition against §19.4). It is VR-2's question too, and the board does not answer it.
  **Answered 2026-12-20 (a)**, verbatim in the table. The decisions line says "no platform change:
  step 89 stores `{}` as a state; §19.4–§19.6's text to be revised".
- **Also answered 2026-12-20, bearing on it** (in [`QUESTIONS.md`](QUESTIONS.md) and the "End of run
  87–90" lines of `docs/decisions.md`): **Q54 (a)**, the platform skips the level gate on a free round,
  "a change to §19.3 and to step 89's settlement, a later lead step". The owner's ruling **"no XP from
  free games"** is, by the decisions line, "ALREADY BUILT AND PROVED in step 89 … Nothing to change."
- **Next, not part of PL-1's review** (the lead session's word, step 91): a **later lead step**, before
  the backend builds Viking Raid's slot service, applies **Q49** (the engine option for a scatter-led
  line), **Q54** (skip the level gate on a free round) and the **§19.4–§19.6 text for Q51**. PL-1 is
  reviewed as steps 89–90 built it: "as §19 reads where an open question touches it" (`docs/decisions.md`,
  step 89).
- **Step records:** [`docs/steps/89-game-state-server.md`](../steps/89-game-state-server.md) (server) ·
  [`docs/steps/90-game-state-client.md`](../steps/90-game-state-client.md) (client) · the run's close,
  [`docs/run-87-90-close.md`](../run-87-90-close.md) (what the owner runs and tries to break, its §8)
- **Gate result:** **no agent was called in steps 89–90.** They are the lead's own steps, so there is no
  per-agent snapshot check for them. The lead's checks are in the two step records (each one's "The
  checks"), quoted here:
  - **step 89:** `pnpm -r build` exit 0; `pnpm lint` exit 0; `pnpm test` (with the throwaway Postgres, so
    the Postgres tests ran) **196 pass, 0 fail, 0 skipped**; `pnpm math:validate` both games pass (36,
    46); `pnpm golden` spin `bfa6abac…b382` **same**, maths `4c1d4ed8…452c` **same**; no diff under
    `games/synth-run` or `packages/math-engine`; no secret;
  - **step 90:** `pnpm -r build` exit 0; `pnpm lint` exit 0; `pnpm test` **199 pass, 5 skipped** (the
    Postgres tests, with no database URL), **0 fail**; `pnpm math:validate` both pass (36, 46);
    `pnpm golden` same / same; no secret.
  The calls on this ticket by the project manager: 2026-12-20, step 87 (opened it): **PASS** (the
  same check as on VR-2 above; recorded by the lead session). 2026-12-20, step 91 (this move to Lead
  Review): **PASS**, recorded on VR-2 above by the lead session (its step-91 project-manager entry).

#### For the owner, in plain words

**What you are reviewing.** The platform can now keep a game's own state between rounds, which Viking
Raid's free games need. It names no game and no feature. Every figure below is quoted from the two
step records and `docs/decisions.md`. I measured nothing.

- **Step 89, the server:** a new table for each player's game state (migration 009); a `slot.state`
  question on HTTP and on the socket; and the spin deciding whether the next round is paid or free. A
  free round takes no stake, makes no debit and gives no XP. Its proofs: 14 in-memory tests, 5 on a
  real Postgres, 13 deliberate breaks each caught, and live with Synth Run's real service and today's
  client.
- **Step 90, the client:** the slot cover now waits for `slot.state` before it reveals the game. The
  game keeps the state it receives without acting on it yet (no feature screen). An older platform's
  404 is read as "no state, next round paid", with one warning per page. Its proofs: 8 tests, 7
  deliberate breaks each caught, and live against the new platform and an old one.
- **Not measured** (step 90's record): step 69's frame captures and timings were not repeated.
- **Synth Run is untouched:** `pnpm golden` same / same in both steps. **Nothing is released.**
- **What you run and try to break:** `docs/run-87-90-close.md`, its §8.

**What needs your word.** PL-1's **sign-off**, or Rework with your notes.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves PL-1 to Done with it. The project manager does not.

- **Handoffs:**
  - [opened, project manager, 2026-12-20](../handoffs/2026-12-20-project-manager-VR-2.md)
  - [moved to Lead Review, project manager, 2026-12-20 (step 91)](../handoffs/2026-12-20-project-manager-VR-2-rework.md)
- **Sign-off:** Signed off by the owner, 2026-12-21 ("Sign off PL-1"); docs/steps/89-game-state-server.md and docs/steps/90-game-state-client.md, the run's close docs/run-87-90-close.md

### VR-2 · Viking Raid's maths

- **Owner:** mathematician. **Reviewer:** the **backend**, for feasibility only: does the maths fit
  the slot service the backend will build later? A review, no service code (the owner's plan,
  2026-12-20).
- **Gate:** 2 — maths freeze
- **Delivers:** Viking Raid's maths at RTP 93 %–94 % (P5).
- **Done:** 2026-12-21, GATE 2 PASSED (the maths freeze), moved from Lead Review by the lead session with the sign-off
  line below (the owner's ruling, step 78). Viking Raid's maths is frozen at step 91's figures: exact RTP
  93.483876 %, free games one base spin in 89.5. The Lead Review text below is kept as the ticket's record.
- **Status:** **Done**, signed off 2026-12-21 (gate 2). Before that, in **Lead Review** for **gate 2**
  from 2026-12-20 (step 91, part 5), moved from Rework by the project manager on the lead session's
  instruction. The rework is done: the mathematician's rework note and the backend's re-review are
  written, both gate results are recorded below, and the lead's independent check of the rework is
  recorded below. It waited there for the owner, who approved
  gate 2 (the maths freeze): the sign-off line below, written by the lead session (step 78). The summary
  he reviewed is
  "The rework's gate-2 candidate, for the owner, in plain words", below.
- **In Rework (history):** **Rework** from 2026-12-20 (step 91, part 2) until this move, moved from
  Lead Review by the project manager on the lead session's instruction. **Gate 2 was not signed
  off.** The owner's answer to **Q45**, verbatim in [`QUESTIONS.md`](QUESTIONS.md): "Basically, go for all the recommended option except for the uh,
  Q45. We will go with the C option, like the feature should be a little bit more often provided to
  the user." That is option (c): **free games about one base spin in 90** (step 88 built one in 121.3).
  The decisions line **"2026-12-20 · End of run 87–90 · Owner · Q45 c"** (`docs/decisions.md`) records
  that at step 88's pays this frequency alone gives **95.95 %** (the mathematician's exact formula), outside
  93 %–94 % (P5). So the mathematician retunes the strips and the line pays to stay in the band. **That
  is why VR-2 is in Rework and not at gate 2.**
- **The rework:** commissioned in **step 91** by the lead session, for the **mathematician**. Rework
  outranks new work (this board's rule). When the mathematician's note and its gate result are in, the
  project manager moves VR-2 back to **Lead Review** for gate 2, on the lead session's word. The
  backend's step-88 feasibility review stands unless the lead session decides it must look again.
  **Done in step 91:** the mathematician retuned (part 3); the lead session called the backend for a
  second look, review only, because reel 1 now holds two scatters (the owner's criterion "the number of
  scatters per reel"); the backend's verdict: nothing in its review changes in substance, still
  feasible exactly. VR-2 is back in Lead Review (part 5).
- **The owner's answers that bind the rework** (all **Answered** 2026-12-20, verbatim in
  [`QUESTIONS.md`](QUESTIONS.md); this board links them and adds nothing):
  - **Q45 c:** free games trigger about one base spin in 90;
  - **Q46 a:** the "rare worst-case" feature length is the length one feature in a million reaches;
  - **Q47 a:** three of a kind stays **tiered**;
  - **Q48 a:** Synth Run's layout doubled was accepted, but **the strips may change with this
    rework**. The decisions line says "it will change anyway with Q45 c's retune";
  - **unchanged:** the awards, **8 free games and +5 per retrigger**; **no cap, ever** (A77-5); the bet
    ladder (`games/viking-raid/math/betLevels.json`, the 2026-12-13 ladder, GDD D2 a); the band
    93 %–94 % (P5).
  The other answers (Q49–Q56) bind the slot service's build and the lead's later step (below, under
  "Next, not this rework"), not the rework's figures.
- **Before the rework (history):** VR-2 was In Progress from 2026-12-20 (moved from Backlog by the
  project manager in step 87, the owner's plan item **A**). It was commissioned in step 88 of the owner's
  run 87–90 by the lead session, which called the mathematician (the maths) and then the backend (the
  feasibility review). It was in **Lead Review** from 2026-12-20 (step 88) until step 91's move to
  Rework (part 2).
- **Gate result:** the lead session's per-agent snapshot check (`ownersOf`, step 78), recorded on the
  lead session's word. **The step-87 and step-88 entries are the history of step 88's gate-2 candidate,
  superseded by the rework (step 91).** The step-91 entries are the rework's.
  - 2026-12-20, step 87, **project-manager** (VR-2 to In Progress, PL-1 opened, the plan order):
    **PASS** — `docs/board/BOARD.md`, `docs/handoffs/2026-12-20-project-manager-VR-2.md`, both
    project-manager's. (Recorded by the lead session.)
  - 2026-12-20, step 88, **mathematician** (Viking Raid's maths, the simulator's free games): **PASS**,
    16 paths, all its own: `games/viking-raid/math/{betLevels,config,freeGames,math-spec,paylines,paytable,reelStrips,symbols}.json`,
    `tools/sim/{exact,index,maths,montecarlo}.ts`, `tools/sim/test/{freegames,viking-raid}.test.ts`,
    `tools/sim/reports/viking-raid-rtp.md`, `docs/handoffs/2026-12-20-mathematician-VR-2.md`. Usage
    347,442 tokens, 121 tool uses, 1,910 s.
  - 2026-12-20, step 88, **backend** (feasibility review, no code): **PASS**, 1 path:
    `docs/handoffs/2026-12-20-backend-VR-2.md`. Usage 171,653 tokens, 45 tool uses, 375 s.
  - 2026-12-20, step 88, **project-manager** (this move to Lead Review, Q45–Q57 copied): **PASS**, 3
    paths, all its own: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
    `docs/handoffs/2026-12-20-project-manager-VR-2-gate-2.md`. Usage 120,161 tokens, 23 tool uses,
    207 s. (Recorded by the lead session.)
  - 2026-12-20, step 91, **project-manager** (VR-2 to Rework, PL-1 to Lead Review): **PASS**, 2 paths, both its
    own: `docs/board/BOARD.md`, `docs/handoffs/2026-12-20-project-manager-VR-2-rework.md`. Usage
    100,138 tokens, 28 tool uses, 183 s. (Recorded by the lead session.)
  - 2026-12-20, step 91, **mathematician** (the rework): **PASS**, 7 paths, all its own:
    `games/viking-raid/math/{freeGames,math-spec,paytable,reelStrips}.json`,
    `tools/sim/reports/viking-raid-rtp.md`, `tools/sim/test/viking-raid.test.ts`,
    `docs/handoffs/2026-12-20-mathematician-VR-2-rework.md`. Usage 218,998 tokens, 65 tool uses,
    1,034 s. (Recorded by the lead session.)
  - 2026-12-20, step 91, **backend** (re-review, no code): **PASS**, 1 path:
    `docs/handoffs/2026-12-20-backend-VR-2-rework.md`. Usage 80,667 tokens, 16 tool uses, 197 s.
    Called because reel 1 now holds two scatters (the owner's criterion "the number of scatters per
    reel"). Verdict: nothing in its review changes in substance; still feasible exactly. (Recorded by
    the lead session.)
  - 2026-12-20, step 91, **project-manager** (VR-2 back to Lead Review for gate 2): **PASS**, 2 paths,
    both its own: `docs/board/BOARD.md`, `docs/handoffs/2026-12-20-project-manager-VR-2-gate-2-rework.md`.
    The call was cut by the account's usage limit partway and RESUMED on the same agent (one snapshot
    spans both halves). Usage of the resumed half: 102,698 tokens, 4 tool uses, 53 s; the first
    half's was not reported (the run failed with HTTP 429). (Recorded by the lead session.)
- **The lead's own work in step 88** (outside both agents' calls; its step record is
  [`docs/steps/88-vr-2-viking-raid-maths.md`](../steps/88-vr-2-viking-raid-maths.md)):
  - `tools/math-validate`: `pnpm math:validate` with no argument now checks every `games/*/math`
    folder;
  - new rules for a folder with a scatter, free games or `math-spec.json` (S6, S7, FG1–FG7, MS1), and
    B7 (the decided ladder) for every game;
  - Synth Run: 36 rules pass (its 35, plus B7). Viking Raid: 46 pass;
  - every new rule was shown failing on a broken copy.
- **The lead's independent check of the rework (step 91)** (recorded on the lead session's word):
  - a script **outside the repository**, reading only the JSON files, reproduced all four of the
    mathematician's fractions: base line RTP **14,429,890 / 16,896,789**; P(3 or more scatters)
    **6,991 / 625,807**; E[free games] **1,251,614 / 147,713**; RTP **2,333,241,063,550 /
    2,495,875,393,557 = 93.483876 %**;
  - the script **fails on a broken copy**: AXE × 4 = 2 gives **95.598455 %**, equal to the
    mathematician's in-memory change;
  - the lead's own Monte Carlo, **10,000,000** base spins, seed **424242**, through the real engine:
    **93.5764 %**, 99 % interval **[93.3818 %, 93.7709 %]**, **PASS** at −1.22 standard errors; one
    trigger in 89.5; longest feature 33;
  - `pnpm math:validate`: both games pass (36, 46);
  - `pnpm golden` same / same; nothing changed under `games/synth-run` or `packages`.
- **The lead's independent check of step 88's candidate** (history, **superseded by the rework (step
  91)**; a script outside the repository, reading only the JSON files): the same four fractions as the mathematician's: base line RTP 705,608 / 804,609; P(3 or more
  scatters) 25,803 / 3,129,035; E[free games] 1,251,614 / 150,001; RTP 565,623,134,488 /
  603,460,773,045 = 93.729893 %. The lead's own Monte Carlo (10,000,000 base spins, seed 424242):
  **93.7443 %**, 99 % interval **[93.5492 %, 93.9394 %]**, **PASS** at −0.19 standard errors; one
  trigger in 120.7 base spins; longest feature 28. Synth Run untouched: `pnpm golden` same / same
  (spin `bfa6abac…b382`, maths `4c1d4ed8…452c`); `pnpm sim` 93.592988 %.
- **Questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md)). They were all **Open** at step 88,
  as listed below. **All were Answered on 2026-12-20**, Q45 (c) and Q46–Q57 (a), verbatim in the
  table. The owning agents apply them in their next sessions (step 78's rule 4); this board does not.
  - the mathematician's: **Q45** (how often free games trigger), **Q46** (which figure is the "rare
    worst-case" feature length), **Q47** (three of a kind tiered, or 0.1 for every symbol), **Q48**
    (the strips are Synth Run's layout, doubled), **Q49** (how the evaluator scores a scatter-led
    line), **Q50** (Viking Raid's golden maths hash and `math-spec.json`);
  - the backend's: **Q51** (where the free-spins entry lives on the wire; **bears on PL-1 too**),
    **Q52** (the stored state after the last free game, before COLLECT), **Q53** (a request that
    disagrees with its state), **Q54** (the level gate on a free round, and BL-1), **Q55** (approve
    the state's shape), **Q56** (Viking Raid's maths changed while free games are pending);
  - the lead's: **Q57** (who corrects the stale golden hashes in two role files).
  **The rework (step 91) raised no new question:** the mathematician's and the backend's rework notes
  both say "none new", so nothing was copied to QUESTIONS.md (the next free id is still Q58).
  The backend says Q49 (the scatter-led line) and its Q51–Q53 must be settled before the slot
  service is built: they block the **build**, not the gate-2 figures.
- **Next, not this rework** (the lead session's word, step 91): a **later lead step**, before the
  backend builds Viking Raid's slot service, applies **Q49** (the engine option for a scatter-led
  line, in `packages/math-engine`), **Q54** (the platform skips the level gate on a free round) and
  the **§19.4–§19.6 text for Q51**. They are the lead's, not the mathematician's.

#### The rework's gate-2 candidate, for the owner, in plain words (step 91)

**What you are reviewing.** Viking Raid's maths after the rework you asked for with Q45 c (free games
about one base spin in 90), to be frozen at gate 2. The mathematician retuned and proved the RTP two
ways. The backend looked again, because reel 1 now holds two scatters. The lead session checked it
independently. Every run was local, on your machine, never production or the Lambda (Q14). Every
figure below is quoted from the mathematician's rework note
([`docs/handoffs/2026-12-20-mathematician-VR-2-rework.md`](../handoffs/2026-12-20-mathematician-VR-2-rework.md)),
its report ([`tools/sim/reports/viking-raid-rtp.md`](../../tools/sim/reports/viking-raid-rtp.md), "Gate 2
in plain words (the rework)"), the backend's re-review
([`docs/handoffs/2026-12-20-backend-VR-2-rework.md`](../handoffs/2026-12-20-backend-VR-2-rework.md)) and
the lead session. I computed none of them.

- **RTP, (A) exact, the figure of record: 2,333,241,063,550 / 2,495,875,393,557 = 93.483876 %**, free
  games included, worked out from the maths files over all **33,793,578** ways the reels can stop.
  Inside your band, 93 %–94 % (P5). On average a player keeps back 6.52 % of every coin staked.
  Base-game line wins give 14,429,890 / 16,896,789 = 85.400191 % and free games 8.083686 %, so
  **8.65 %** of the RTP comes from free games (step 88: 6.44 %). The lead's script, outside the
  repository, reproduced all four fractions from the JSON files alone.
- **RTP, (B) Monte Carlo through the real engine:** **10,000,000** base spins (seed 20261213), every
  free game played out (947,512 of them): **93.4707 %**, 99 % interval **93.2764 %–93.6650 %**. The
  exact figure is inside it: **PASS** (+0.17 standard errors). The first run, 1,000,000 spins: 93.5738 %,
  99 % interval 92.9583 %–94.1892 %, **PASS** (−0.38). The lead's own 10,000,000 (seed 424242):
  93.5764 %, 99 % interval 93.3818 %–93.7709 %, **PASS** (−1.22).
- **The check can still fail, and was shown failing**, at 10,000,000 spins, in memory: AXE × 4 from 1.5
  to 2 (95.598455 %) fails by +28.21 standard errors; the retrigger award from 5 to 20 (95.228153 %)
  fails by +23.30. The lead's script gives the same 95.598455 % on the same broken copy.
- **How often free games trigger: one base spin in 89.5** (step 88: one in 121.3). Exact: 6,991 /
  625,807 = 1.117118 %. Measured: 111,794 triggers in 10,000,000 base spins, one in 89.5; the lead's
  run, one in 89.5. Inside your one in 85 to one in 95. The awards are unchanged: 8 free games, 5 more
  per retrigger, no cap.
- **How long a feature lasts:**
  - **average: 8.473283 free games** (1,251,614 / 147,713);
  - median 8; 99 % of features 13 or fewer; 99.9 % 18 or fewer;
  - **the rare worst case (your Q46 a): 33**, the length one feature in a million reaches; one in a
    billion: **53**;
  - the longest seen in 10,000,000 base spins: **33** (the mathematician's, 111,794 features), and
    **33** in the lead's run;
  - **no cap, ever** (Q5): a longer feature is possible, only rarer still.
- **A feature is worth 7.24 × the bet** on average (exact 7.236200), about 8.5 base spins.
- **How often a spin wins:** a base spin wins on a line **32.4348 %** of the time (1,480 / 4,563, one
  spin in 3.08); counting its feature too, it pays anything 33.30 % of the time.
- **Volatility: 2.3866** (step 88: 2.3953; Synth Run 2.3167).
- **The largest win of one spin is 54× the bet**, under the unchanged ceiling of **500×** (HELMET × 5 =
  10, × 50 lines). Every royal line still pays less than the bet (best 0.9×).
- **The pays** (× the total bet, for three / four / five of a kind):

  | symbol | 3 | 4 | 5 |
  |---|---|---|---|
  | HELMET (the horned helmet, top tier) | 0.5 | 3 | 10 |
  | AXE | 0.2 | 1.5 | 4 |
  | LONGSHIP | 0.2 | 1.5 | 4 |
  | RAVEN | 0.2 | 1.5 | 4 |
  | A | 0.1 | **0.5** (was 0.4) | 0.9 |
  | K | 0.1 | **0.5** (was 0.4) | 0.9 |
  | Q | 0.1 | **0.5** (was 0.4) | 0.9 |
  | 10 | 0.1 | **0.5** (was 0.4) | 0.9 |
  | 9 | 0.1 | **0.5** (was 0.4) | 0.9 |
  | WILD (Thor's hammer) | — | — | — (stands in for any paying symbol, never on reel 1) |
  | SCATTER (the red shield with crossed war horns) | — | — | — (3 or more anywhere: 8 free games; 5 more during free games) |

- **The reels: 42 / 39 / 39 / 23 / 23** stops (step 88: 35 / 39 / 39 / 23 / 23).

  | copies per reel | reel 1 | reels 2, 3 | reels 4, 5 |
  |---|---|---|---|
  | HELMET | **3** (was 2) | 2 | 2 |
  | AXE, LONGSHIP, RAVEN (each) | 4 | 4 | 2 |
  | A, K, Q, 10, 9 (each) | **5** (was 4) | 4 | 2 |
  | WILD | 0 | 4 | 4 |
  | SCATTER | **2** (was 1) | 1 | 1 |

- **What changed, and why** (the mathematician's reasons):
  - **reel 1 only, 35 → 42 stops:** a second scatter (positions 18 and 39, 21 apart, so a window never
    shows two), one more HELMET, one more of each rank. Only each reel's scatter stops against its
    length set the trigger. A second scatter alone overshoots (reel 1 at 36 stops: one in 80.7), so
    five more paying stops go with it, giving one in 89.5. Reel 1 is already unlike the others (no
    wild), so reels 2 to 5 keep the layout you accepted (Q48 a);
  - **one pay, a rank's four of a kind 0.4 → 0.5:** the new reel 1 alone, at step 88's pays, gives
    90.8407 % (a trial figure), below your band. This one change lands 93.483876 %, keeping the tiers
    (Q47 a) and every royal line below the bet;
  - **unchanged:** reels 2 to 5, every other pay, the awards (8, +5, no cap), the 50 lines, the bet
    ladder (`betLevels.json`), the scatter rule, no wild on reel 1.
- **The cost, stated by the mathematician:** a spin with exactly two scatters, one short of the
  feature, is more common: 8.68 % of spins (step 88: 7.26 %). Lines led by the scatter (Q49) are more
  common: one per 25.5 spins (step 88: one per 42). Q49 (a) is already answered and still blocks the
  slot service's **build**, not these figures.
- **The backend's verdict: still feasible exactly.** Nothing in its step-88 review changes in
  substance. Its plan counts the reels showing a scatter and checks the scatters' spacing at load; it
  never assumed one scatter per strip. It corrects two out-of-date facts in its step-88 note (scatters
  per reel; the golden's expected counts), and neither changes any design.
- **Synth Run is untouched:** `pnpm golden` same / same; nothing changed under `games/synth-run` or
  `packages`; `pnpm math:validate` passes for both games (36, 46).
- **Gate results:** the mathematician **PASS**, the backend **PASS** (above).

**Step 88 against the rework** (the full table is in the report):

| | step 88 (superseded) | **rework, step 91** |
|---|---|---|
| strip lengths | 35 / 39 / 39 / 23 / 23 | **42** / 39 / 39 / 23 / 23 |
| scatters on reel 1 | 1 | **2** |
| a rank's pays | 0.1 / 0.4 / 0.9 | 0.1 / **0.5** / 0.9 |
| RTP, exact | 93.729893 % | **93.483876 %** |
| free games' share of the RTP | 6.44 % | 8.65 % |
| trigger | one in 121.3 | **one in 89.5** |
| free games per feature, mean | 8.344038 | 8.473283 |
| median · 99th · 99.9th | 8 · 13 · 18 | 8 · 13 · 18 |
| one in a million · one in a billion | 33 · 48 | 33 · 53 |
| longest seen (10,000,000 base spins) | 28 | 33 |
| a feature's worth | 7.317368× | 7.236200× |
| line hit frequency | 31.5582 % | 32.4348 % |
| volatility | 2.3953 | 2.3866 |
| largest one-spin win · ceiling | 53.8× · 500× | 54× · 500× |
| Monte Carlo 10,000,000 | 93.6652 %, PASS +0.85 | 93.4707 %, PASS +0.17 |

**What you run and try to break:** the mathematician's list (its note, "What the next agent needs",
items 1–8: undo the 0.5 pay, take reel 1's second scatter away, break the scatter spacing, break a top
pay, the can-fail proof yourself) and the backend's (its note, items 1–3), collected in the lead's step
record, `docs/steps/91-vr-2-rework.md`.

**What needs your word.**
1. **Approve gate 2** (the maths freeze) on these figures, or send VR-2 back to Rework with your notes.
2. **No new question** came from the rework. PL-1's sign-off is asked on PL-1, below. Q49, Q54 and the
   §19.4–§19.6 text for Q51 are a later lead step, not part of this gate.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves VR-2 to Done with it. The project manager does not.

#### Step 88's gate-2 candidate, for the owner, in plain words (superseded by the rework, step 91)

**History.** This summary was written at step 88 for a gate-2 decision. The owner did not sign gate 2
off. He sent VR-2 to Rework with Q45 c (above). Every figure below is **step 88's**. The rework replaces
them, and the new figures come back here in a new summary when VR-2 returns to Lead Review. The text
is kept as written. (The new summary is the one above, added in step 91, part 5.)

**What you are reviewing.** Viking Raid's maths, to be frozen at gate 2: its reel strips, its pays,
how often the scatter brings free games, and how long a feature lasts. The mathematician designed it
and proved its RTP two ways. The backend checked that the slot service it will build later can carry
it exactly. Every run was local, on your machine, never production or the Lambda (Q14). Every figure
below is quoted from the mathematician's note, its report
([`tools/sim/reports/viking-raid-rtp.md`](../../tools/sim/reports/viking-raid-rtp.md), "Gate 2 in
plain words"), `games/viking-raid/math/math-spec.json`, the backend's note, and the lead session.

- **RTP, (A) exact, the figure of record: 565,623,134,488 / 603,460,773,045 = 93.729893 %**, free
  games included. It was worked out from the maths files over all **28,161,315** ways the reels can
  stop. It is inside your band, 93 %–94 % (P5). In plain words, on average a player keeps back 6.27 %
  of every coin staked. Base-game line wins give 705,608 / 804,609 = 87.695763 % and free games
  6.034130 %, so **6.44 %** of the RTP comes from free games.
- **RTP, (B) Monte Carlo through the real engine:** **10,000,000** base spins (seed 20261213), every
  free game played out (687,628 of them), every spin scored by the engine the slot service uses:
  **93.6652 %**, 99 % interval **93.4701 %–93.8604 %**. The exact figure lies inside it: **PASS**
  (+0.85 standard errors). The first run, 1,000,000 spins, also passed: 93.7815 %, 99 % interval
  93.1634 %–94.3995 % (−0.22). The lead's own 10,000,000-spin run (seed 424242) also passed: 93.7443 %,
  99 % interval 93.5492 %–93.9394 % (−0.19).
- **The check can fail, and was shown failing**, at 10,000,000 spins: AXE × 4 changed from 1.5 to 2
  in memory fails by +33.56 standard errors, and the retrigger award changed from 5 to 20 fails by
  +12.65. In both cases the re-run on the changed copy agrees with it.
- **How often a spin wins:** a base spin wins on a line **31.5582 %** of the time (160 / 507, about
  one spin in 3.2, close to Synth Run's one in three). Counting its free games too, a base spin pays
  anything **32.2293 %** of the time. Low-symbol lines always pay less than the bet. The volatility is
  **2.3953** (Synth Run 2.3167). The largest win of one spin is **53.8×** the bet, under a ceiling of
  500×.
- **How often free games trigger:** **one base spin in 121.3** shows 3 or more scatters (25,803 /
  3,129,035 = 0.824631 %). Measured: one in 121.4 (82,396 triggers in 10,000,000 base spins). The
  lead's run: one in 120.7. The awards are yours: 8 free games, 5 more per retrigger.
- **How long a feature lasts:**
  - **average: 8.344038 free games** (1,251,614 / 150,001), worth **7.32 × the bet** on average;
  - median 8; 99 % of features 13 or fewer; 99.9 % 18 or fewer;
  - **the rare worst case:** one feature in a million lasts **33** free games or more, one in a
    billion **48** or more;
  - the longest in the mathematician's 10,000,000 base spins (82,396 features) was **28**; the
    longest in the lead's 10,000,000 was also 28;
  - **no cap, ever** (your Q5): a longer feature is possible, only rarer still.
- **The pays** (× the total bet, for three / four / five of a kind):

  | symbol | 3 | 4 | 5 |
  |---|---|---|---|
  | HELMET (the horned helmet, top tier) | 0.5 | 3 | 10 |
  | AXE | 0.2 | 1.5 | 4 |
  | LONGSHIP | 0.2 | 1.5 | 4 |
  | RAVEN | 0.2 | 1.5 | 4 |
  | A | 0.1 | 0.4 | 0.9 |
  | K | 0.1 | 0.4 | 0.9 |
  | Q | 0.1 | 0.4 | 0.9 |
  | 10 | 0.1 | 0.4 | 0.9 |
  | 9 | 0.1 | 0.4 | 0.9 |
  | WILD (Thor's hammer) | — | — | — (stands in for any paying symbol, never on reel 1) |
  | SCATTER (the red shield with crossed war horns) | — | — | — (3 or more anywhere trigger free games) |

- **The reels:** 35 / 39 / 39 / 23 / 23 long. This is Synth Run's step-86 layout doubled, with one
  scatter on each reel and no wild on reel 1.
- **The backend's verdict: YES.** A Viking Raid slot service can carry this maths exactly, on Synth
  Run's pattern, with every number read from the files. **One blocker before any code is written:**
  the real engine throws on a line led by the scatter (about once in every 42 spins). This is Q49, and
  the mathematician and the backend both recommend (a). It blocks the build, not the maths: the
  simulator works around it in memory, and no win changes.
- **Synth Run is untouched:** `pnpm golden` same / same; `pnpm sim` still 93.592988 %.
- **Gate results:** both **PASS** (above).

**What needs your word.**
1. **Approve gate 2** (the maths freeze), or send VR-2 to Rework with your notes.
2. **The open questions Q45–Q57** (above and in QUESTIONS.md). Q49 and Q51–Q53 block the slot
   service's build. Q51 also bears on PL-1.

**Answered 2026-12-20:** gate 2 not signed off; VR-2 to **Rework** on Q45 c; Q46–Q57 all (a). See
QUESTIONS.md.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves VR-2 to Done with it. The project manager does not.

#### The ticket's history

- **Blocked by:** nothing now. Each blocker, as it stood, and how it was met:
  1. ~~**SR-1 Done** (the simulator that proves it). SR-1 is in **Lead Review** since 2026-12-13~~:
     **met**, SR-1 was signed off on 2026-12-20 and is in Done;
  2. ~~**the free-games-state design, step 77.** The owner has ruled the state lives on the server,
     in Postgres (passed on by the lead, 2026-12-12); step 77 designs how~~: **met**, the design is
     ARCHITECTURE §19 as revised in step 78 (step 77's is kept there as §19.S, superseded): the
     game's state is opaque to the platform, which enforces only money, whether the next round is paid
     or free and, when free, the locked bet. Its build is **PL-1** (below), the lead's, in parallel;
  3. ~~VR-1 signed off at gate 1~~: **met**, VR-1 was signed off on 2026-12-12 and is in Done.
- **What is already decided for it** (links only, nothing new): ARCHITECTURE §19.9 row 5 names VR-2's
  part; the owner's answers **A77-4** (a game's bet ladder only grows), **A77-5** (no ceiling on free
  games; the expected and the rare worst-case feature length are reported at gate 2) and **Q20** (how
  the RTP is shown: Monte Carlo runs of 1,000,000, then 10,000,000 at the final stage, locally); all
  in [`QUESTIONS.md`](QUESTIONS.md). The GDD: [`docs/gdd/viking-raid/GDD.md`](../gdd/viking-raid/GDD.md).
- **The bet ladder (2026-12-13, step 82):** Viking Raid starts on the 2026-12-13 ladder, the same as
  Synth Run's (GDD D2 a): ten total bets 100,000 … 10,000,000, default 100,000 (index 0), gates
  `[1, 1, 1, 2, 3, 4, 5, 6, 8, 10]`. Its `betLevels.json` does not exist yet; VR-2 writes it. The
  owner's later rework of the ladder is **BL-1** (below). **2026-12-20, step 88:** the mathematician
  wrote `games/viking-raid/math/betLevels.json`, Synth Run's ladder, default and gates (its note).
- **Gate result:** all of them are listed under the ticket's status, above.
- **Report:** [`tools/sim/reports/viking-raid-rtp.md`](../../tools/sim/reports/viking-raid-rtp.md);
  the RTP contract: [`games/viking-raid/math/math-spec.json`](../../games/viking-raid/math/math-spec.json)
- **Step records:** [`docs/steps/88-vr-2-viking-raid-maths.md`](../steps/88-vr-2-viking-raid-maths.md)
  (step 88's candidate, superseded by the rework); `docs/steps/91-vr-2-rework.md` (the rework; to be
  written by the lead); the run's close, [`docs/run-87-90-close.md`](../run-87-90-close.md)
- **Handoffs:**
  - [set to In Progress, PL-1 opened, the plan recorded, project manager, 2026-12-20](../handoffs/2026-12-20-project-manager-VR-2.md)
  - [the maths, the simulator's free games, the RTP, mathematician, 2026-12-20](../handoffs/2026-12-20-mathematician-VR-2.md)
  - [the feasibility review, backend, 2026-12-20](../handoffs/2026-12-20-backend-VR-2.md)
  - [moved to Lead Review for gate 2, questions copied, project manager, 2026-12-20](../handoffs/2026-12-20-project-manager-VR-2-gate-2.md)
  - [moved to Rework on Q45 c, PL-1 to Lead Review, project manager, 2026-12-20 (step 91)](../handoffs/2026-12-20-project-manager-VR-2-rework.md)
  - [the rework: free games one in 89.5, RTP 93.483876 %, mathematician, 2026-12-20 (step 91)](../handoffs/2026-12-20-mathematician-VR-2-rework.md)
  - [the second look after the rework, review only, backend, 2026-12-20 (step 91)](../handoffs/2026-12-20-backend-VR-2-rework.md)
  - [moved back to Lead Review for gate 2, project manager, 2026-12-20 (step 91)](../handoffs/2026-12-20-project-manager-VR-2-gate-2-rework.md)
- **Sign-off:** Signed off by the owner, 2026-12-21 (gate 2, the maths freeze: "Approve gate 2"); docs/steps/91-vr-2-rework.md (the rework's figures, the figures of record) and docs/steps/88-vr-2-viking-raid-maths.md (the first candidate, superseded)

### SR-1 · The RTP simulator, checked against Synth Run's real engine

- **Owner:** **mathematician**, with the **backend** (assigned 2026-12-12, step 79, by the lead on
  the owner's instruction)
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Delivers:** Synth Run's first measured RTP (P6: measured, not tuned), from a simulator in
  `tools/sim/` run against Synth Run's real engine.
- **Status:** **Done**, signed off 2026-12-20. Before that, in **Lead Review** from 2026-12-13,
  **straight from Ready**. It never sat in In Progress: the lead session called the
  mathematician and then the backend on 2026-12-13 itself,
  with no project-manager commission note in between. Both agents' handoff notes are written and both
  gate results are recorded below. It waited there for the owner's sign-off, now given: the sign-off
  line below, written by the lead session (step 78).
- **Done:** 2026-12-20, moved from Lead Review by the lead session with the sign-off line below
  (the owner's ruling, step 78). The Lead Review text above and below is kept as the ticket's record.
- **Gate result:** while several sessions' work is uncommitted, **the lead session's per-agent
  snapshot check is the agent's gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3):
  - 2026-12-13, **mathematician** (the simulator): **PASS** — 12 files: `tools/sim/{exact,index,maths,montecarlo,prng,stats}.ts`,
    `tools/sim/tsconfig.json`, `tools/sim/test/{crosscheck,exact,prng}.test.ts`,
    `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-13-mathematician-SR-1.md`, all
    mathematician's.
  - 2026-12-13, **backend** (the parity test): **PASS** — `games/synth-run/service/test/parity.test.ts`,
    `games/synth-run/service/tsconfig.test.json`, `docs/handoffs/2026-12-13-backend-SR-1.md`, all
    backend's.
  - 2026-12-13, **project-manager** (SR-1 to Lead Review): **PASS** — `docs/board/BOARD.md`,
    `docs/board/QUESTIONS.md`, `docs/handoffs/2026-12-13-project-manager-SR-1.md`, all
    project-manager's. (Recorded by the lead session, the owner's step-81 instruction.)
  - Also by the lead, outside both agents' calls: the root `package.json` gained `pnpm sim`,
    `pnpm sim:test`, and `pnpm test` now runs the simulator's tests too (the mathematician's proposal
    1). The lead's own independent check of the work is its to record.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md), all **Open**): **Q19**
  (M1: tune Synth Run's 639 %?), **Q20** (M2: how Viking Raid's RTP is shown at gate 2), **Q21** (M3:
  the stale "nothing has simulated a spin" notes in Synth Run's maths files), **Q22** (B1: is the JSON
  Lines printer of Q15 "a" still wanted?), **Q23** (B2: the parity test opening the debug gate in its
  own process). None of them blocks the review: SR-1's figures stand whatever the answers.
  **2026-12-14:** the owner has since answered Q19 (b: tune it, to 93 %–94 %, Q29 a), Q20, Q21 (the
  lead's choice) and Q23 (the lead's choice: a); Q22 is still Open, with an explanation asked. Q19's
  tuning is **SR-2** (below). See [`QUESTIONS.md`](QUESTIONS.md) for the answers, word for word.

#### For the owner, in plain words

**What you are reviewing.** The first time anything has measured what Synth Run pays back. Nothing
in Synth Run's maths was changed to get these numbers (P6: measured, not tuned); its maths hash is
still `d15b7f71…476f` and `pnpm golden` still says "same" for both hashes. Every run was local, on
your machine, never production or the Lambda (Q14).

- **RTP, (A) exact:** **639.288066 %** (155,347 / 24,300), worked out from the maths files alone
  over all 24,300,000 stop combinations, by two methods that agree to the fraction. In plain words:
  **on average a spin pays back 6.39 times its total bet.** The mathematician's reason: each pay is a
  multiple of the WHOLE total bet and all 50 lines are always played, so the cheapest three-of-a-kind
  on any one line already pays 2× the stake.
- **RTP, (B) measured through the real engine:** **639.3489 %** over **10,000,000** seeded spins
  (your Q14: 1,000,000 first, then 10,000,000), 99 % interval **638.3005 %–640.3973 %**. The exact
  figure lies inside it: **PASS**. (The first 1,000,000-spin run gave 640.1982 %, also PASS.)
- **Hit frequency:** **45.3222 %** exact (a win on about one spin in 2.2); measured 45.3199 %.
  **No winning spin ever pays less than 2× the stake.**
- **Volatility** (the standard deviation of win ÷ total bet): **12.8769** exact; measured 12.8710.
  The largest possible win is **365×** the total bet.
- **The check can fail, and was shown failing:** one pay changed in a copy in memory (9 × 3 from 2 to
  3) fails the check by +28.29 standard errors. Its limit is stated too: a disagreement under about
  one point of RTP can pass at 10,000,000 spins.
- **Parity (the backend): PASSED, 0 differences.** For the same reel stops, Synth Run's real slot
  service (`spin()`, the built service) and the simulator score the same wins on every one of the 50
  lines and in total: 100,000 forced random stops, 100,000 stops rolled by the service itself, and
  five hand-picked cases (a five of a kind, wilds, no win, the 365× maximum, the wraparound) at all
  six bet levels. It was also shown it can fail: with 9 × 3 changed in a copy, it flags 641 of 10,000
  spins, exactly the ones paying 9 × 3. No line of the service's own code changed.
- **Gate results:** both **PASS** (above).

**Since SR-1's review (2026-12-13, step 82).** The hash and `pnpm golden` lines above were true when
SR-1 went to Lead Review, and they stay as SR-1's record. Since then step 82, the owner's one-time
bet-ladder reset, has moved both golden hashes: spin `1f1cf5f8…b984` → `f12a8c24…d1d2`, maths
`d15b7f71…476f` → `849001ae…4e05`. The ladder is in the maths (`betLevels.json`), and each golden line
carries its spin's bet in coins. **This was the ladder, not anything SR-1 did:** the lead showed the
engine did not move (the same 100,000 golden spins, every coin amount divided by its bet, hash
identically on the old and the new service). The backend re-recorded `golden.json`, and the parity
test passes on the new ladder at all 10 bet levels. The mathematician says SR-1's figures do not
change: every pay is a whole multiple of the total bet, so the RTP is the same at any bet. See BL-1
below for the step-82 notes.

**Since SR-1's review (2026-12-14, step 83): SR-2 tuned Synth Run.** The 639 % figures above, the
"measured, not tuned" lines and Q19's "pays out 639 %" below are SR-1's record of the maths it
measured, and they stay as written. They are no longer Synth Run's current maths: on 2026-12-14
**SR-2** (below, in Lead Review) tuned it, on the owner's answers to Q19 (b) and Q29 (a), to an exact
RTP of **100,901 / 108,000 = 93.426852 %**, measured with SR-1's own simulator. Its golden hashes
moved again on purpose: spin `f12a8c24…d1d2` → `a0531e79…b07a`, maths `849001ae…4e05` →
`6d1797ee…2bcc`. SR-1 itself stays in Lead Review until the owner signs it off.

**What needs your word.** Five questions, Q19–Q23 (above and in QUESTIONS.md). The big one is
**Q19: Synth Run pays out 639 %, so every balance only grows. Tune it?** The mathematician recommends
a separate ticket, on your word only, to tune it to a target you name. VR-2 (Viking Raid's maths) is
blocked until SR-1 is **Done**.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves SR-1 to Done with it. The project manager does not.

- **Report:** [`tools/sim/reports/synth-run-rtp.md`](../../tools/sim/reports/synth-run-rtp.md)
- **Handoffs:**
  - [board update, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-BOARD.md)
  - [the simulator and the RTP, mathematician, 2026-12-13](../handoffs/2026-12-13-mathematician-SR-1.md)
  - [the parity test, backend, 2026-12-13](../handoffs/2026-12-13-backend-SR-1.md)
  - [moved to Lead Review, questions copied, project manager, 2026-12-13](../handoffs/2026-12-13-project-manager-SR-1.md)
- **Sign-off:** Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/81-sr-1-rtp-simulator.md

### SR-2 · Tune Synth Run's RTP to 93 %–94 %

- **Owner:** **mathematician** (the maths), with the **backend** (the golden and the parity test) and
  the **lead** (the other packages' tests and the docs). Step 83.
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Source:** the owner's answers of 2026-12-14 (in [`QUESTIONS.md`](QUESTIONS.md)): **Q19 b**, tune
  it, "adjusting the value of the winning provided by particular symbols or by changing the reel set
  so that less wild or less paying symbols occur", and the RTP "should come back to 93 to 94%";
  **Q29 a**, the band 93 %–94 %, the same as Viking Raid's; **Q21**, the lead's choice: the stale
  provenance notes in Synth Run's maths files are corrected in this change, which moves the maths hash
  anyway; **Q28 a**, deploy with no open rounds.
- **Delivers:** Synth Run's maths tuned into 93 %–94 % (new pays and new reel strips), proved by the
  SR-1 simulator, with the golden re-recorded and the parity test passing on the new maths.
- **Status:** **Done**, signed off 2026-12-20. Before that, in **Lead Review** from 2026-12-14,
  **opened directly in Lead Review**. It never sat in
  Backlog, Ready or In Progress: it was decided, done and checked in one step (step 83), the lead
  session calling the mathematician and then the backend itself, the way SR-1 went from Ready straight
  to Lead Review. Both agents' handoff notes are written and both gate results are recorded below. It
  waited there for the owner's sign-off, now given: the sign-off line below, written by the lead session
  (step 78).
- **Done:** 2026-12-20, moved from Lead Review by the lead session with the sign-off line below
  (the owner's ruling, step 78). The Lead Review text above and below is kept as the ticket's record.
- **Gate result:** while several sessions' work is uncommitted, **the lead session's per-agent
  snapshot check is the agent's gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3):
  - 2026-12-14, **mathematician** (the tuning): **PASS** — only its own paths changed:
    `games/synth-run/math/paytable.json`, `games/synth-run/math/reelStrips.json`,
    `tools/sim/{exact,index,montecarlo}.ts`, `tools/sim/test/{crosscheck,exact}.test.ts`,
    `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-14-mathematician-SR-2.md`.
  - 2026-12-14, **backend** (the golden and the parity test): **PASS** —
    `games/synth-run/service/test/{golden.json,parity.test.ts}`,
    `games/synth-run/service/src/{spin,rng}.ts` (comments only),
    `docs/handoffs/2026-12-14-backend-SR-2.md`, all backend's.
  - The project manager's call (this board update) is the lead session's to record.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md), both **Open**): **Q30** (the
  mathematician: the reels now look uneven; accept?) and **Q31** (the backend: a browser open before
  the Lambda redeploy keeps the old strips). Neither blocks the review: the figures stand whatever the
  answers.

#### For the owner, in plain words

**What you are reviewing.** Synth Run no longer pays out more than it takes. Its maths were tuned to
your band, and the new figure was proved twice. Every run was local, on your machine, never production
or the Lambda (Q14).

- **RTP, exact:** **100,901 / 108,000 = 93.426852 %** (it was **639.288066 %**). Proved by exact
  enumeration of all **172,800,000** stop combinations, and by Monte Carlo through the real engine. In
  plain words: on average a spin now keeps about 6.57 % of the stake, so balances fall over time.
- **The lead's own check:** the lead re-derived the exact figure independently and ran its own
  10,000,000-spin check: seed 424242 gave **93.4616 %**, 99 % interval **93.2008 %–93.7225 %**:
  **PASS**.
- **One Monte Carlo FAILED, and it is kept on record:** the mathematician's final 10,000,000-spin run on
  the default seed 20261213 (−3.11 standard errors). It was **settled by looking**: the real engine
  scored every one of the 172,800,000 combinations and matches the exact figure in every bin; four
  other seeds and the lead's seed pass. The FAIL is that seed's luck of the draw, not a scoring fault.
- **Hit frequency:** **18.7685 %**, a win on about one spin in 5.3 (was 45.3 %).
- **Volatility:** **3.1967** (was 12.88). **Largest possible win:** **144×** the total bet (was 365×).
- **How it was done:**
  - **New pays:** PIC1 5 / 12 / 50, PIC2–PIC4 2 / 5 / 20, the royals 1 / 3 / 7. §8.5's tiers are kept,
    and PIC1 × 5 is still 50, so §9.3's ceiling does not move.
  - **New strips:** lengths 30 / 60 / 60 / 40 / 40. Reels 1, 2 and 3 each favour different symbols.
    Still no wild on reel 1, and two wilds on each of reels 2–5.
- **Golden hashes moved on purpose:** spin `f12a8c24…d1d2` → `a0531e79…b07a`, maths `849001ae…4e05`
  → `6d1797ee…2bcc`.
- **Parity (the backend):** **0 differences** between the real slot service and the simulator over
  100,000 forced and 100,000 rolled spins.
- **Release:** the Synth Run Lambda must be **redeployed** with the new maths, at a moment with
  **nobody playing** (Q28 a). **Nothing is committed.**
- **Gate results:** both **PASS** (above).

**Since SR-2's review (2026-12-15, step 86): SR-3 supersedes its maths.** The figures above (the
exact 93.426852 %, the pays 5 / 12 / 50 · 2 / 5 / 20 · 1 / 3 / 7, the 30 / 60 / 60 / 40 / 40 strips,
the hashes `a0531e79…b07a` and `6d1797ee…2bcc`) are SR-2's record and stay as written; they are no
longer Synth Run's current maths. **SR-3** (below, in Lead Review) retuned it to 695,000 / 742,577 =
93.592988 %. SR-2 still waits for its own sign-off.

**What needs your word.** Q30 and Q31 (above and in QUESTIONS.md), and the sign-off.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves SR-2 to Done with it. The project manager does not.

- **Report:** [`tools/sim/reports/synth-run-rtp.md`](../../tools/sim/reports/synth-run-rtp.md)
- **Step record:** [`docs/steps/83-synth-run-rtp-tuning.md`](../steps/83-synth-run-rtp-tuning.md)
  (being written by the lead)
- **Handoffs:**
  - [the tuning, mathematician, 2026-12-14](../handoffs/2026-12-14-mathematician-SR-2.md)
  - [the golden and the parity test, backend, 2026-12-14](../handoffs/2026-12-14-backend-SR-2.md)
  - [opened in Lead Review, questions copied, project manager, 2026-12-14](../handoffs/2026-12-14-project-manager-SR-2.md)
- **Sign-off:** Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/83-synth-run-rtp-tuning.md

### SR-3 · Retune Synth Run: every three of a kind 0.1×, RTP 93 %–94 %

- **Owner:** **mathematician** (the pays and the reels), with the **backend** (the golden and the
  parity test) and the **lead** (the other packages' tests and the docs). Step 86.
- **Gate:** — (not one of the four; reviewed by the owner in Lead Review like every ticket)
- **Source:** the owner's answers of 2026-12-15 (in [`QUESTIONS.md`](QUESTIONS.md)): **Q36 b**, a line
  may pay a fraction of the total bet: "It can be a zero point 0.1, 0.2 of the bet value too";
  **Q38**, "for the three symbol it should pay only 0.1", and the four and five pays "whatever you
  decide, but make it look like that the high symbols should be getting better reward and low symbol
  should be getting worse"; **Q39 b**, a pay is written as a decimal multiplier of the total bet and a
  line win is rounded to the nearest whole coin; **Q40 a**, "Yes, change reels"; **Q29 a**, the band
  stays 93 %–94 %. And his words in step 85's session, asked whether the retune waits for its own
  session: "Both here, as 85 then 86" (CLAUDE.md rule 1 set aside for that session only;
  `docs/decisions.md`, 2026-12-15).
- **Prerequisite: step 85** (the pay unit; not a ticket of its own): a pay may be a decimal multiplier
  of the total bet, a line win rounded to the nearest whole coin (Q36 b, Q39 b). It was finished and
  checked before SR-3 changed a number: `pnpm sim` still gave 93.426852 % and both golden hashes stayed
  the same. Record: [`docs/steps/85-decimal-pays.md`](../steps/85-decimal-pays.md); the simulator's
  part: [the mathematician's step-85 note](../handoffs/2026-12-15-mathematician-step-85.md).
- **Delivers:** Synth Run's maths retuned: every three of a kind pays 0.1× the total bet, new four and
  five pays, new even reels, RTP inside 93 %–94 %, proved by the SR-1 simulator (exact, and Monte Carlo
  through the real engine), with the golden re-recorded and the parity test passing on the new maths.
- **Status:** **Done**, signed off 2026-12-20. Before that, in **Lead Review** from 2026-12-15,
  **opened directly in Lead Review**. It never sat in
  Backlog, Ready or In Progress: it was decided, done and checked in one step (step 86), the lead
  session calling the mathematician and then the backend itself, as for SR-2. Both agents' handoff
  notes are written and both gate results are recorded below. It waited there for the owner's
  sign-off, now given: the sign-off line below, written by the lead session (step 78).
- **Done:** 2026-12-20, moved from Lead Review by the lead session with the sign-off line below
  (the owner's ruling, step 78). The Lead Review text above and below is kept as the ticket's record.
- **Gate result:** while several sessions' work is uncommitted, **the lead session's per-agent
  snapshot check is the agent's gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3):
  - 2026-12-15, **mathematician** (the retune): **PASS** —
    `games/synth-run/math/{paytable,reelStrips,betLevels}.json`, `tools/sim/test/crosscheck.test.ts`,
    `tools/sim/reports/synth-run-rtp.md`, `docs/handoffs/2026-12-15-mathematician-SR-3.md`.
  - 2026-12-15, **backend** (the golden and the parity test): **PASS** —
    `games/synth-run/service/test/{golden.ts,golden.json,parity.test.ts}`,
    `games/synth-run/service/src/{spin,rng}.ts` comments only, checked by the lead: no code line
    changed, `docs/handoffs/2026-12-15-backend-SR-3.md`.
  - The project manager's call (this board update) is the lead session's to record.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md)): **Q41** (the hit frequency),
  **Q42** (wilds in view on reels 4 and 5, 6 of 11 stops) and **Q43** (`betLevels.json`'s stale
  ceiling text), the mathematician's, all **Answered** 2026-12-15, all "a"; Q43 a was applied in this
  step, so the maths hash moved once. **Q44** (the backend: a comment in
  `games/synth-run/service/src/math.ts` still quotes "50 × 50 = 2,500"), **Open**. It does not block
  the review: the figures stand whatever the answer.

#### For the owner, in plain words

**What you are reviewing.** Synth Run now pays a tenth of the stake for every three of a kind, wins
more often and swings less, and still keeps its RTP inside your band. The new figure was proved
exactly and by Monte Carlo through the real engine. Every run was local, on your machine, never
production or the Lambda (Q14).

- **RTP, exact:** **695,000 / 742,577 = 93.592988 %** (SR-2's was 100,901 / 108,000 = 93.426852 %),
  over all **742,577** stop combinations, by two methods that agree as fractions.
- **Monte Carlo through the real engine** (seed 20261213): **1,000,000 spins PASS** (−1.43 standard
  errors); the final **10,000,000 spins PASS**: 93.6040 %, 99 % interval 93.4152 %–93.7927 %
  (−0.15 standard errors). **The check can fail, and was shown failing:** 9 × 3 changed from 0.1 to
  0.2 in memory fails it by +25.73 standard errors.
- **Hit frequency:** **33.4854 %**, a win on about one spin in three (SR-2: 18.7685 %, one in 5.3).
  12.1962 % of spins win less than the stake, 0.9241 % exactly the stake, 20.3652 % more.
- **Volatility:** **2.3167** (SR-2: 3.1967). **Largest possible win:** **53.3×** the total bet (SR-2:
  144×).
- **New pays** (× the total bet, for three / four / five of a kind): PIC1 0.1 / 3 / 8; PIC2, PIC3,
  PIC4 0.1 / 1.5 / 4; the royals A, K, Q, 10, 9 0.1 / 0.5 / 1. PIC1 × 5 = 8 is the largest pay, so
  §9.3's ceiling is now 50 × 8 = 400 (was 2,500).
- **New reels:** 17 / 19 / 19 / 11 / 11 long, even (every paying symbol the same number of copies,
  PIC1 half as many on reels 1–3). Still no wild on reel 1, and two wilds on each of reels 2–5. Reels
  1–3 are built from the same four pairs, which sets the one-in-three hit frequency (your Q41 a). The
  cost you accepted (Q42 a): a wild shows on 6 of the 11 stops of reels 4 and 5, and the short strips
  repeat quickly.
- **`betLevels.json`:** one sentence added correcting its old ceiling text (your Q43 a); no bet value
  changed.
- **Golden hashes moved on purpose:** spin `a0531e79…b07a` → `bfa6abac…b382`, maths `6d1797ee…2bcc`
  → `4c1d4ed8…452c`. The spin hash moved for two reasons at once: the new strips and pays, and an
  event's multiplier now hashed in hundredths (0.1 → 10).
- **Parity (the backend):** **0 differences** between the real slot service and the simulator over
  100,000 forced and 100,000 rolled spins, and five hand-worked cases at all 10 bet levels. Shown it
  can fail: with 9 × 3 changed, it flags 656 of 10,000 spins. No line of the service's code changed
  (comments only).
- **The lead's own check** is recorded in
  [`docs/steps/86-sr-3-decimal-retune.md`](../steps/86-sr-3-decimal-retune.md).
- **Release:** the Synth Run Lambda must be **redeployed** with the new maths, at a moment with
  **nobody playing** (Q28 a, Q31 a); then reload any open browser. **Steps 85 and 86 ship together**:
  the 0.1 pays need step 85's engine and validator. Until then production plays SR-2's maths.
  **Nothing is committed.**
- **Gate results:** both **PASS** (above).

**What needs your word.** Q44 (above and in QUESTIONS.md), and the sign-off.

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves SR-3 to Done with it. The project manager does not.

- **Report:** [`tools/sim/reports/synth-run-rtp.md`](../../tools/sim/reports/synth-run-rtp.md)
- **Step records:** [`docs/steps/86-sr-3-decimal-retune.md`](../steps/86-sr-3-decimal-retune.md)
  (being written by the lead); the prerequisite,
  [`docs/steps/85-decimal-pays.md`](../steps/85-decimal-pays.md)
- **Handoffs:**
  - [the simulator's decimal pays (step 85, the prerequisite), mathematician, 2026-12-15](../handoffs/2026-12-15-mathematician-step-85.md)
  - [the retune, mathematician, 2026-12-15](../handoffs/2026-12-15-mathematician-SR-3.md)
  - [the golden and the parity test, backend, 2026-12-15](../handoffs/2026-12-15-backend-SR-3.md)
  - [opened in Lead Review, questions copied, project manager, 2026-12-15](../handoffs/2026-12-15-project-manager-SR-3.md)
- **Sign-off:** Signed off by the owner, 2026-12-20; docs/steps/87-housekeeping.md (the owner's instruction for run 87–90); the work: docs/steps/86-sr-3-decimal-retune.md and its prerequisite docs/steps/85-decimal-pays.md

### VR-1 · Viking Raid's Game Design Document

- **Owner:** product-manager (assigned 2026-12-11; the GDD was written 2026-12-11; reworked
  2026-12-12 with the owner's gate-1 answers; updated 2026-12-13, after the sign-off, with the
  owner's 2026-12-13 answers: a later update recorded as a link, not a new review)
- **Gate:** 1 — GDD sign-off. **Signed off 2026-12-12**; the line below and the move to Done were
  written by the lead session on the owner's instruction (the owner's ruling, step 78, amending T6;
  QUESTIONS.md PM-1).
- **Gate result:** first draft: `pnpm gate product-manager 79b7978` → **PASS** (run by the lead
  before commit `4936249`, and by the project manager on 2026-12-11). Since 2026-12-12, while
  several agents' work is uncommitted, **the lead session's per-agent snapshot check is the agent's
  gate result** (the owner's ruling, step 78; QUESTIONS.md PM-3). Each check looks up every file the
  agent's call changed with `tools/team-gate/ownership.ts`'s `ownersOf`:
  - 2026-12-12, step 76, **product-manager** (the gate-1 Rework): **PASS** —
    `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-12-product-manager-VR-1.md`, both
    product-manager's.
  - 2026-12-12, step 76, **project-manager** (the board session): **PASS** —
    `docs/board/BOARD.md`, `docs/handoffs/2026-12-12-project-manager-BOARD.md`, both
    project-manager's.
  - 2026-12-12, step 78, **product-manager** (the owner's answers): **PASS** —
    `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-12-product-manager-VR-1-answers.md`, both
    product-manager's.
  - 2026-12-12, step 78, **project-manager** (questions copied, gate results recorded): **PASS** —
    `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`,
    `docs/handoffs/2026-12-12-project-manager-VR-1.md`, all project-manager's. (Added by the lead
    session with the sign-off.)
  - 2026-12-13, **product-manager** (the owner's 2026-12-13 answers written into the GDD): **PASS** —
    `docs/gdd/viking-raid/GDD.md`, `docs/handoffs/2026-12-13-product-manager-VR-1.md`, both
    product-manager's.
- **Open questions on this ticket** (in [`QUESTIONS.md`](QUESTIONS.md)): Q6, Q7, Q9, Q10, Q11
  answered 2026-12-13 and written into the GDD; **open:** Q8 (D44, the horns behind or over the
  shield, for the art stage), **Q16** (D48, the scatter's trigger animation now or later) and
  **Q17** (D49, Stage B animation, for the later phase).

#### For the owner, in plain words

**Where it stands (2026-12-12, step 78).** You answered gate 1 on 2026-12-12 and sent VR-1 back
for a rework; the product manager wrote your answers into the GDD the same day (D1–D33 and
questions 34–36 "DECIDED (owner, gate 1, 2026-12-12)", GDD §11). You then answered D37–D41 and
PM-1–PM-4 (all recorded, verbatim, in [`QUESTIONS.md`](QUESTIONS.md)), and the product manager
wrote those answers into the GDD too (its `-answers` note). Every recorded gate result above is
**PASS**.

**Since the sign-off (2026-12-13).** You answered Q1 and Q6–Q11 on 2026-12-13, and the product
manager wrote them into the GDD as "DECIDED (owner, 2026-12-13)" (GDD §11, "Decided on
2026-12-13"). VR-1 stays in Done: this is a later update to its GDD, recorded below as a link, not a
new review. The lead's snapshot check of that call is **PASS** (above).

**Still open on this ticket:** Q8 (D44, the horns behind or over the shield: yours at the art
stage), **Q16** (D48: does the scatter's trigger animation come now, or in the later phase with the
sprite sheets? the product manager recommends now) and **Q17** (D49: in the later phase, do the
symbols also animate in the base game's Stage B? no answer needed now).

**Sign-off:** by your ruling of step 78, the lead session writes the `Sign-off` line below when you
say so, and moves VR-1 to Done with it. The project manager does not.

#### The ticket as commissioned
- **Delivers:** `docs/gdd/viking-raid/GDD.md`, which must:
  1. answer **all eight** questions under "QUESTIONS THE GDD MUST ANSWER" in
     `docs/phase-2/viking-raid-brief.md`, each under its own heading and number (1 grid and
     paylines · 2 symbols and the wild · 3 the scatter · 4 free games · 5 what the player sees ·
     6 autoplay, turbo and disconnect during free games · 7 the paytable pages · 8 the art list);
  2. write down as **decided** everything the owner's brief or rulings already decide, quoting his
     words;
  3. wherever the owner has **not** decided, give **2–3 options** (what each costs, what each
     gives) and **one recommendation**, marked "**owner decides at gate 1**", never a silent pick;
  4. write **no maths number** (no pay, RTP, reel strip, symbol weight, hit frequency or volatility
     figure): each one is written "**mathematician, gate 2**". The RTP target 93 %–94 % is the
     owner's, quoted only;
  5. leave the architect's open question (where free-games state lives) unanswered;
  6. add no second mechanic (P8).
- **Also delivers:** `docs/handoffs/<YYYY-MM-DD>-product-manager-VR-1.md`, from the template, with
  every open question for the owner numbered.
- **Needs:** the brief (exists); the product manager's role file (exists, step 74).
- **Then:** Lead Review (reached 2026-12-11; again after the 2026-12-12 rework). Done only after the
  owner's sign-off below; Rework if he sends it back.
- **Handoffs:**
  - [commission, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1.md)
  - [the GDD's handoff, product manager, 2026-12-11](../handoffs/2026-12-11-product-manager-VR-1.md)
  - [moved to Lead Review, project manager, 2026-12-11](../handoffs/2026-12-11-project-manager-VR-1-lead-review.md)
  - [rework with the gate-1 answers, product manager, 2026-12-12](../handoffs/2026-12-12-product-manager-VR-1.md)
  - [board update, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-BOARD.md)
  - [the owner's later answers written in, product manager, 2026-12-12](../handoffs/2026-12-12-product-manager-VR-1-answers.md)
  - [questions copied and gate results recorded, project manager, 2026-12-12](../handoffs/2026-12-12-project-manager-VR-1.md)
  - [the GDD updated with the owner's 2026-12-13 answers (after the sign-off), product manager, 2026-12-13](../handoffs/2026-12-13-product-manager-VR-1.md)
  - [questions Q16–Q17 copied and the update recorded, project manager, 2026-12-13](../handoffs/2026-12-13-project-manager-VR-1.md)
- **The owner's gate-1 answers:** [`docs/steps/76-gate-1.md`](../steps/76-gate-1.md); every
  question and his answers: [`QUESTIONS.md`](QUESTIONS.md)
- **The GDD:** [`docs/gdd/viking-raid/GDD.md`](../gdd/viking-raid/GDD.md) (§11: every decision on
  one page)
- **Sign-off:** gate 1 signed off by the owner, 2026-12-12 — answers in docs/steps/76-gate-1.md and docs/steps/78-answers-and-questions.md
