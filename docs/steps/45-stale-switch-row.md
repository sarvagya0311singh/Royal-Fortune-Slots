# Step 45 — A STOP pressed before the answer uses that answer's switch row

**§14 row 45** (added by this step): *"`ReelSpin.landOn` sets `#switchRow` from the answer for EVERY
landing, before choosing the profile or the slam (it was set inside `#scheduleProfile` only, so a
STOP-first spin read the previous spin's value), and `start`, `placeAt` and `#finish` reset it with
`#answeredAt`. The guard is unchanged. `pnpm drop-proxy` gains `/__delay?ms=N`, which holds every
`slot.spin` reply."* Done-when: ***"With a late answer (~950 ms) followed by a STOP-first spin
answered at ~550 ms, the old code throws the live error and sticks in `STOPPING`; with the fix,
twenty spins of mixed delays and STOP timings never throw and land on the payload; undoing the fix
brings the throw back; step 18's test D still throws; at the answer of a STOP-first spin no
on-screen symbol changes (before the fix 14 of 15 visible cells did)."***

**Branch:** `dev`, **not committed** (the owner commits). Nothing merged or pushed to `main`. By the
owner's ruling of 2026-11-30 (this step's first decisions line), the live game stays at `1d158bb`.
**Measured on:** Windows 11, Node 22.17.1. A local stack: `pnpm slot:debug` :4100, a platform on
:4002 (in memory, `SLOT_SERVICES=synth-run=http://localhost:4100`), `pnpm drop-proxy` :4201 in front
of it, and Vite :5174 built with `VITE_PLATFORM_URL=http://localhost:4201`, all in the in-app
browser. Proof (f) used the Compose production images (a separate project `rfs-step45`, removed
afterwards). **A platform on :4000 and a Vite on :5173 were already running when the step began.**
They were not started by this step and were left alone. The :4000 one did not send spins to
the local slot service; spin A of the first attempt took 2.3 s through it. That is why this step ran
its own platform on :4002.

---

## 1 · THE BUG, AS SEEN LIVE

On the live game (Railway client, `index-DLypz1x-.js`), seen by the owner:

```
Uncaught (in promise) Error: ReelSpin.slam: reel 1 has only 1 rows left to travel and the pool is
7 deep … answered at 583ms, lands at 1133ms (minSpin 1400, stopEase 350, slamSettle 200, pool fill
350) … at En.landOn …
```

## 2 · THE READING — and it held

**The architect's reading (an inference from the code):** `#switchRow`, the last whole row fed before
the answer, was assigned in ONE place, `#scheduleProfile`. A landing with `#wantsStop` set (STOP
pressed BEFORE the answer) goes to `#scheduleSlam` instead, which by design does not recompute it.
`start()` never reset it. So that spin's guard and `#rowFor` read the **previous spin's** value.

**The arithmetic of the live message, checked against it.** At 20 rows/s with a 250 ms spin-up, a
reel's free-run position is `0.02 × (t − 125)`. Answered at 583, the slam eases from 933 and lands
at 1133: `easeEnd = round(16.16 + 1.33) = 17`. "Only 1 row" means the switch row it used was **16**,
which a reel reaches at t ≈ 925–975 ms. **The previous spin was answered at about 950 ms**, which is
an ordinary Railway answer from Sydney. This spin's own switch row was `floor(0.02 × 458) = 9`, so it
had 8 rows of room and was legal.

**Why localhost never showed it.** Local answers take about 14 ms, so the stale value was 0. A
stale row that is too LOW passes the guard (`room = easeEnd − 0` is large). It is not harmless,
though; see §3.2.

## 3 · THE REPRODUCTION — before any change

**Instrument: step 27's drop-proxy, given one new setting.** None of the existing tools could make an
answer late: the drop-proxy only drops, and DevTools throttling does not reliably delay WebSocket
frames. `GET /__delay?ms=N` holds every `slot.spin` reply N ms before passing it on (§5).

**Harness note, said plainly.** The in-app browser pane was hidden for most of the run, and a
hidden page gets no animation frames. Pixi's ticker stalled (the reel clock sat at t = 274.9). Every run below
except the first pair was therefore driven with the game's own `motion.manual(true)` plus
`motion.step(dt)`, where `dt` is the real wall time since the last step, capped at 100 ms as Pixi's
ticker caps it, every ~8 ms. Steps 16–18 measured the same way. The answers still arrived over the
real socket at real wall-clock delays.

### 3.1 · The throw (stale row too HIGH)

```
spin A  delay 950 ms, no STOP            answer t=1041   → PRESENTING, landed = payload
spin B  delay 550 ms, STOP at t=0        answer t=599
  Uncaught (in promise) Error: ReelSpin.slam: reel 1 has only 0 rows left to travel and the pool
  is 7 deep, … answered at 599ms, lands at 1149ms (minSpin 1400, stopEase 350, slamSettle 200,
  pool fill 350). This is an arithmetic bug in the schedule, not a slow network …
```

(Spin A at 1041 → stale row `floor(18.32) = 18`; spin B `easeEnd = 18`; room 0.)

**What the player sees, and the machine's state, 10 s later:**

```
state STOPPING · reels at rest (motion.spinning() false), on the payload's stops
watchdog armed: false (it is disarmed at the answer) · wantsStop false
two taps on the button: STOP_PRESSED, STOPPING → STOPPING, both times; face stays "stop"
history ends: SPIN_PRESSED · STOP_PRESSED (SPINNING→SPINNING) · READY_TO_STOP — no REELS_LANDED
```

The reels come to rest. The throw happens after the schedule is written (debt 30), so the illegal
schedule runs to its end. **But `REELS_LANDED` is never sent**, because the throw left `landOn`
before its promise existed. The round is never evaluated, the win and the server's balance for
it are never shown, and every tap is a no-op. **The game is stuck until a reload.** (A reload
returned the page to `IDLE`.)

### 3.2 · The quiet case (stale row too LOW) — measured, not assumed

Spin A answered at once (stale row 0). Spin B: STOP at t = 0, then the clock stepped to t = 608 and
**held there** while the answer arrived (1.5 s delay), then redrawn at the same instant with
`step(0)`. The position cannot move, so any symbol change is a re-label and not a scroll.

```
clock at the answer   608      positions before  9.660 ×5     after  9.660 ×5
sprites whose symbol changed at the answer:   31 of 35
VISIBLE cells that changed:                   14 of 15
  e.g. reel 1  slot 2 (visible)  9 → A    slot 3 (visible)  K → 10    slot 4 (visible)  PIC3 → PIC1
grid at the end = payload: true   errors: none
```

**The reading's second half is confirmed.** On a STOP-first spin that followed a fast one, every
symbol on screen swapped in place at the moment the answer arrived, mid-spin and under blur. This is
the "arrival, not a snap" that step 16 was graded on, broken without any error.

## 4 · THE FIX — `client/src/game/ReelSpin.ts`, the smallest change

```ts
// landOn, after #target is set and BEFORE choosing the scheduler:
this.#switchRow = Math.floor(freePosition(answeredAt));
```

- **Moved, not added.** The same line left `#scheduleProfile`, so one place sets it, for every
  landing. It is a fact about the ANSWER, not about either schedule. At that point `#landAt` is
  still null, so `freePosition(answeredAt)` is exactly where every reel is.
- **Reset to 0 wherever `#answeredAt` is cleared: `start()`, `placeAt()` (which `snapBack` and the
  not-spinning `landOn` use), and `#finish()`.** Those are every place a spin begins, is abandoned or
  ends. `destroy()` is not one: it leaves the object dead. The resets are hygiene. `#rowFor` reads
  the row only once `#target` is set, and only `landOn` sets `#target`, together with the row.
  The live bug, though, was a value carried from one spin into the next, and those resets make that
  impossible rather than merely unused.
- **The guard is untouched.** It is not widened, softened or caught.
- **`#scheduleSlam`'s "`#switchRow` is NOT recomputed" stays, and is now true on both routes.** A STOP
  pressed AFTER the answer (`requestStop`) keeps the answer's row. A STOP pressed BEFORE it reaches
  the slam from `landOn`, which has just set the row from this answer. The note now says both.
- **Comments the fix made false, corrected (rule 3):** `start()`'s "CLEARED HERE AND NOWHERE ELSE".
  That stopped being true when the deadlock fix made `#finish` and `placeAt` clear them too, and it
  never listed `#switchRow`. Also `#scheduleProfile`'s inline note and the field's own doc, which
  now says who sets the row and who resets it.

## 5 · WHY STEPS 16–18 COULD NOT SEE IT

- **Step 16** had one scheduler. `#switchRow` was set on every landing because every landing was a
  profile.
- **Step 18** added the slam and, correctly, did not recompute the row there for a STOP pressed
  after the answer. It never said who sets it for a STOP pressed before the answer. **Test C**
  (STOP before a 3,000 ms answer) ran after localhost spins whose stale row was about 0, which is the quiet
  case: the guard passes, and test C checked the landed grid, not the frame at the answer. **Test E**
  and the **2026-09-25 amendment's** twenty spins ran against a stand-in with a CONSTANT latency
  (600 ms in E). With every answer at the same moment, the previous spin's row EQUALS this spin's,
  so the stale read was invisible by construction. **It takes two consecutive answers with
  different latencies**, which is exactly what a real network over the Pacific produces.
- **Test D** checks the guard against a schedule; it never varies the previous spin.

## 6 · THE PROOFS — raw output

### (a) The sequence no longer throws, and twenty mixed spins

```
step-1 pair:  A 950 ms no STOP → answer t=1066 IDLE match · B 550 ms STOP t=0 → answer t=600 IDLE match · no error

served module contains the fix: true
1050ms  no STOP                          answer t=1074  PRESENTING  match=true  no error
500ms   STOP t=0    in SPINNING          answer t=517   IDLE        match=true  no error
1100ms  no STOP                          answer t=1113  PRESENTING  match=true  no error
600ms   STOP t=0    in SPINNING          answer t=629   IDLE        match=true  no error
0ms     no STOP                          answer t=10    PRESENTING  match=true  no error
700ms   STOP t=0    in SPINNING          answer t=731   IDLE        match=true  no error
900ms   STOP t=0    in SPINNING          answer t=921   IDLE        match=true  no error
300ms   STOP t=0    in SPINNING          answer t=338   PRESENTING  match=true  no error
1000ms  no STOP                          answer t=1020  PRESENTING  match=true  no error
550ms   STOP t=31   in SPINNING          answer t=606   PRESENTING  match=true  no error
400ms   STOP t=470  in STOPPING          answer t=423   IDLE        match=true  no error   ← just after
800ms   STOP t=889  in STOPPING          answer t=829   PRESENTING  match=true  no error   ← just after
0ms     STOP t=40   in STOPPING          answer t=21    IDLE        match=true  no error   ← just after
0ms     STOP t=1208 in STOPPING          answer t=20    PRESENTING  match=true  no error   ← mid-ease, reel 1
0ms     STOP t=1604 in STOPPING          answer t=11    IDLE        match=true  no error   ← mid-ease, reel 2
600ms   STOP t=1257 in STOPPING          answer t=624   IDLE        match=true  no error   ← mid-ease
1100ms  STOP t=0    in SPINNING          answer t=1127  IDLE        match=true  no error
200ms   STOP t=0    in SPINNING          answer t=215   IDLE        match=true  no error
1050ms  STOP t=1707 in STOPPING          answer t=1064  PRESENTING  match=true  no error   ← mid-ease
500ms   no STOP                          answer t=522   PRESENTING  match=true  no error

runs 20 · throws 0 · grid≠payload 0 · stuck 0 · STOP before the answer 8 · after it 7 · never 5
```

`match` = the landed offsets equal the server payload's `reelStops`. `answer t` is when the
landing schedule first appeared, which is within one ~8 ms step of the answer.

### (b) Break it on purpose: undo the fix

`ReelSpin.ts` replaced with `HEAD`'s copy (the served module checked: no fix); the same pair:

```
A 950 ms no STOP   answer t=1003  PRESENTING
B 550 ms STOP t=0  answer t=620   STOPPING
  ReelSpin.slam: reel 1 has only 1 rows left to travel and the pool is 7 deep, … answered at
  607ms, lands at 1157ms (minSpin 1400, stopEase 350, slamSettle 200, pool fill 350) …
```

**The live message, almost to the millisecond.** The fixed file was then copied back byte for byte.

### (c) Step 18's test D still bites

```
answered at t=1 · controls.slamByRuling() → guardThrew: true
ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, … answered at 1ms,
lands at 351ms (minSpin 1400, stopEase 350, slamSettle 200, pool fill 350) …
```

Identical to step 18's case 3 ("only 2 rows").

### (d) The quiet case, after the fix

```
clock at the answer 608 · positions 9.660 ×5 before and after
sprites whose symbol changed at the answer:  0 of 35   (before the fix: 31)
visible cells that changed:                  0 of 15   (before the fix: 14)
grid at the end = payload: true
```

### (e) The gates

```
pnpm -r build EXIT=0 · lint EXIT=0 · test EXIT=0 (platform 8/8, math-engine 58/58, synth-run service 3/3)
math:validate EXIT=0 · chars EXIT=0 (236 tracked text files)
golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same
git ls-files --eol: no w/mixed (one was found in docs/decisions.md from this step's own append, and
normalised to CRLF like the rest of the file) · no secret in the diff
```

**No test was added.** The house pattern has no client test: `client/package.json` has no `test`
script and no runner, and `ReelSpin.ts` reads `import.meta.env.DEV`, which exists only under Vite.
Adding a runner is a dependency the owner decides (debt 127).

### (f) Compose smoke, production build, answers delayed through the drop-proxy

`docker compose -p rfs-step45 -f compose.yaml -f <scratch override> up --build -d`. The override,
not committed, published the platform on :4003 (something else held :4000) and built the client with
`VITE_PLATFORM_URL=http://localhost:4201`; `UPSTREAM=ws://localhost:4003/socket pnpm drop-proxy`.

```
950ms  no STOP     answer t=1199  PRESENTING  match=true  no error
550ms  STOP t=0    answer t=712   PRESENTING  match=true  no error   ← old code: room −1, would throw
1050ms no STOP     answer t=1107  PRESENTING  match=true  no error
600ms  STOP t=0    answer t=683   IDLE        match=true  no error
0ms    no STOP     answer t=88    PRESENTING  match=true  no error
700ms  STOP t=0    answer t=817   IDLE        match=true  no error
500ms  STOP t=605  answer t=522   IDLE        match=true  no error
0ms    STOP t=1208 answer t=48    PRESENTING  match=true  no error
drop-proxy: 6 replies HELD (the two at 0 ms passed straight through) · page errors 0
```

Then `down -v --rmi local`: the project's containers, volume, network and three images were removed.
The project's own `db-data` volume was never touched.

## 7 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/steps/45-stale-switch-row.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `client/src/game/ReelSpin.ts` | `landOn` sets `#switchRow` from the answer before choosing a scheduler (moved out of `#scheduleProfile`); `start`, `placeAt` and `#finish` reset it; the field's doc, `start`'s note and `#scheduleSlam`'s "not recomputed" note corrected | a STOP pressed before a fast answer that followed a slow one threw out of `landOn` and stuck the game in `STOPPING` (live); after a fast one, every on-screen symbol swapped at the answer |
| `tools/drop-proxy/index.ts` | `GET /__delay?ms=N` holds every `slot.spin` reply N ms (persistent; 0 = off); the header and usage say so, with `UPSTREAM` | nothing local could make an answer late, and the bug needs two answers of different latency |
| `package.json` | the `//drop-proxy` note names `/__delay` | the note lists what the tool does |
| `ARCHITECTURE.md` | §14 row 45 | rule |
| `docs/decisions.md` | the owner's `main` ruling (first), then step 45's lines | rule 4 |

## 8 · THE DEBT LIST

**Added:**

| # | item | who owns it |
|---|---|---|
| **127** | **No client test runner, so the stale-switch-row case has no automated test.** It was proved in the browser with a scratch harness (not committed), like steps 25–27 (debt 75). A runner is a new dependency and the owner's call. | the owner |
| **128** | **Any throw out of `landOn` leaves the game stuck in `STOPPING` until a reload.** The watchdog is disarmed at the answer, `REELS_LANDED` is never sent and the button's STOP is a no-op. This step removed the throw that reached players; it did not make the machine survive a throw. The guard must keep throwing (step 18), so the open question is what the SCREEN does when it does. | a later step |

Still open: **30** (a thrown schedule is left half-applied, which is why the reels still came to rest
in §3.1).

## WHAT WAS PROVED

- The architect's reading, measured both ways: too high throws the live error and sticks the game;
  too low swaps 14 of 15 visible symbols in place at the answer.
- With the fix, 20 + 8 spins with mixed delays and STOP before, just after and mid-ease, and never,
  in dev and in the Compose production build: no throw, every grid equal to the server's stops.
- Undoing the fix brings the throw back; test D still throws; nothing on screen changes at the answer.

## WHAT WAS NOT

- **Railway.** By the owner's ruling nothing goes to `main`, so the live game still has the bug
  until a future merge.
- **Real animation frames for the 20 runs.** The pane was hidden, so the clock was stepped from wall
  time (§3). The arithmetic is the same; the frame cadence was not Pixi's.
- **Turbo.** `#switchRow` is on the spin clock, like everything it is compared with, but turbo was not run.
- **A player's hand on the button** (rule 5), and debt 128's question.

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Five terminals (PowerShell), from the repository root. `pnpm -r build` first. Nothing else may be on
:4000, :4100, :4201 or :5173.

```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm drop-proxy
```
```powershell
$env:VITE_PLATFORM_URL='http://localhost:4201'; pnpm dev
```

Open `http://localhost:5173/synth-run`, with DevTools' console open. In the fifth terminal you make
the answers slow (`curl.exe`, not `curl`, which in Windows PowerShell is a different command):

| try this | what should happen |
|---|---|
| `curl.exe "localhost:4201/__delay?ms=950"`, then press SPIN **once** and let it land | a normal spin, about a second slower to settle; the drop-proxy prints `HELD 950 ms` |
| `curl.exe "localhost:4201/__delay?ms=550"`, then press SPIN and **immediately** press it again (STOP) | the reels keep turning until the answer, then slam together and land; **no red error in the console**; you can spin again |
| repeat those two rows a few times, varying the numbers (try 1100 then 300) | always lands, always lets you spin again |
| **break it:** `git stash push client/src/game/ReelSpin.ts`, let Vite reload, then the two rows above | the second spin throws `ReelSpin.slam: reel 1 has only … rows left to travel`; the button stays on STOP and does nothing; only a reload gets you out |
| `git stash pop` | the fix is back; the two rows work again |
| **the quiet one:** `curl.exe "localhost:4201/__delay?ms=0"`, spin once; then `ms=1500`, SPIN and STOP at once, and watch the reels closely around the moment the answer arrives | with the fix, nothing changes on screen at that moment; with the fix stashed, the blurred symbols all change in place at once, which is hard to see at speed (that is why it hid) |
| `curl.exe "localhost:4201/__delay?ms=0"` | back to localhost speed |
