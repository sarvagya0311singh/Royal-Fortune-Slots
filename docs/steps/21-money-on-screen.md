# Step 21 — Money on screen

**§13 row 21:** *"One formatter with full comma separators everywhere, `fitText` shrinking to the
box, tabular figures, the credit/debit counters and their flashes."* Done-when:
***"`100,000,000,000,000` shrinks inside the pill without reflowing the bar; a second win arriving
mid-rollup jumps to the target instead of queueing."***

**Both clauses are met, and the second one was measured on the FLASH as well as the number.**

**No bet stepper, no optimistic debit, no session bankroll, no §9.3 ceiling, no `spinTimeout`, no
big-win tiers, no handler registry, no new rows in `transitions.ts`, no `Graphics` glow.**

---

## 0 · THE FOUR REPORTS, BEFORE ANY CODE

### (a) Is there glow or pop art? **No.**

The shell manifest's 29 ids and the game manifest's 24 were listed in step 20's report and are
unchanged: `topbar.*` (bg, home, menu, profile.ring, avatar.default, coin, **balancePill** —
"FIXED SIZE - text shrinks to fit, box never grows", store, store.icon, levelBadge, levelTrack,
levelFill), `bar.*` (bg, info, betMinus, betPlus, betValue, winBox, turbo.off/on,
spin.idle/stop/auto/holdFill), `overlay.winFrame`, `lobby.*`, `symbol.*`, `symbol.blur.*`,
`game.bg`, `game.frame`, `jackpot.strip`, `lobby.hero.dragon-run`. **Nothing is a glow, a halo, a
lit pill or a pop.** That decides ruling 3: the credit glow is a tint on the existing
`topbar.balancePill`, the pop is a scale pulse on it, and a real glow layer is debt 40.

### (b) Debt 6, head-on — **width is exact; the displacement is Y only.**

`node_modules/pixi.js/lib/scene/text-bitmap/BitmapText.mjs`, `updateBounds()`:

```js
42    bounds.minX = -anchor._x * width;
43    bounds.maxX = bounds.minX + width;
44    bounds.minY = -anchor._y * (height + offset);   // offset = lineHeight − base = 91 − 68
45    bounds.maxY = bounds.minY + height;
```

The `offset` term is in `minY` only; there is no X term. Measured on ten strings in both
families at anchor 0: `.width`, `getBounds().width` and `getLocalBounds().width` all equal the `.fnt`
advance sum (Σ `xadvance` × size / 64) **exactly**, with the bounds starting at x 0:

```
bold    "0000000000"            134.375   "1111111111" 134.375   "50,000,000" 118.750
        "100,000,000,000,000"   224.063   "PRESS SPIN TO PLAY"   197.500
medium  "0000000000"            128.125   "1111111111" 128.125   "50,000,000" 111.250
        "100,000,000,000,000"   209.688   "PRESS SPIN TO PLAY"   192.813
```

On the live balance text (anchor 0.5, 0.5, at (301, 33), size 20) the bounds' centre x is exactly
**301.000**, and the centre y is **29.406**: displaced upward 3.594 = 0.5 × 23 × 20/64, exactly
step 08's formula. **`fitText` can measure width with `BitmapText.width`**, and it does; test C
proves it.

### (c) Are the digits already tabular? **Yes, and nothing breaks it.**

```
poppins-bold-64.fnt    xadvance of '0'..'9':  43 43 43 43 43 43 43 43 43 43     ',' 18
poppins-medium-64.fnt  xadvance of '0'..'9':  41 41 41 41 41 41 41 41 41 41     ',' 14
kernings count=0 in both files — no pair can shift a digit
```

All twenty are equal within each file, so tabular figures come free, and the check is real (test
D measures it on screen). The value is the **Linux** 43, as the committed file has it. Step 03's
`xadvance` surprise (43 on Linux, 44 on macOS) is still the owner's open ruling. `fonts.py` was not
re-run, and nothing here depends on which value it is, only that the ten are equal.

### (d) Debt 4's relevance — **it does not affect the metrics read.**

Both files declare `info face="Poppins"`, but step 08 registers each font under its manifest id
(`bitmapfont.bold`, `bitmapfont.medium`). The bold family renders digits at 43 and the medium at
41, each matching its own file (the table in (b)). The collision is not what supplies either
ruler, so it was not touched and debt 4 stays open.

### Rulings asked for during the report

1. **The win box's text room.** No document gives it. **Owner's ruling: 280** = 320 − 2 × 20,
   borrowing the brief's only bottom-bar text padding (§1.5 item 2, the bet value's "padding
   0 20"). It is written into `core/layout.ts` as `game.winBoxTextInset: 20`, a padding, and not as
   the box's size.
2. **The lobby's DOM bar.** **Owner's ruling: fit both bars**: one `fitText`, a different ruler
   per renderer.
3. **The balance box was wrong** — found by test A, not the report. See §3 · A.

**The bet value is not drawn yet.** It is part of the bet stepper, which is step 22. So `fitText`
exists for it but has nothing to apply to this step; step 22 applies it with the brief's
"padding 0 20".

---

## 1 · WHAT WAS BUILT

**No new files.** `fitText` lives in `core/money.ts` beside `formatCoins` (§9.5: one formatter,
so one fitter). The pill's counter uses step 20's `core/counter.ts` unchanged.

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/money.ts` | **`fitText(text, maxWidth, fullSize, measure)`**: the largest size ≤ `fullSize` at which the text fits, never wider. Its proportional first guess is exact for a bitmap font, with a bounded quarter-pixel step-down for web fonts. **`createTextFitter`**: `fitText` cached by string SHAPE (digits → `0`) when it verifies the digits are tabular (`0123456789` and `0000000000` measure the same), and by the plain string otherwise. Debug `fitTextCalls()`. `formatCoins` is unchanged. | Nothing fitted: `100,000,000,000,000` ran past the pill and 10²¹ past the win box (debt 33). |
| `client/src/ui/topbar/TopBarPixiView.ts` | **Step 20's `holdBalance` is gone** (debt 38). The balance is now a **counter**: created at the first render's balance (it snaps on entry), and after that every model change is its target. Up is a **credit** (`rollup.credit`, gold tint on the pill), down a **debit** (`rollup.debit`, scale pop on the pill). Durations come from `timing.flash`; a new flash **replaces** the old one, never queues. `advance(scaledMs)`: counter + flash. The text is fitted by a cached fitter against `topBar.balanceText.maxWidth`, measured by an off-stage `BitmapText` ruler, formatting and fitting only on change. Debug `money()`. | The balance couldn't count at all without the stopgap; with it, the model's discipline depended on a second writer of the text. |
| `client/src/ui/topbar/TopBarDomView.ts` | The balance is fitted too: the same `fitText`, with a canvas `measureText` ruler in the same web font. It re-fits once when `document.fonts` settles, because a canvas measures whatever font is loaded, and before Poppins that is the fallback. There is no counter: money never moves in the lobby. | The lobby's pill would overflow at `100,000,000,000,000` while the game's passed. |
| `client/src/core/layout.ts` | **`topBar.balanceText.maxWidth` 186 → 170** (the owner's ruling, test A), with the old value and its reason kept in the comment. **`game.winBoxTextInset: 20`** (ruling 1 of the report). | Fitted text ran 7.98 px off the pill's right end; the win box had no text room to fit to. |
| `client/src/game/GameScene.ts` | The win box's text goes through `setWinText` → a cached fitter (room = the box's manifest width − 2 × inset, ruler = an off-stage `BitmapText`). The presentation tick and `step` now also call `bar.advance(scaled)` with the **same scaled delta**. `holdBalance` was removed from the surface. Debug `money()`. The ruler is destroyed with the scene. | The pill's counter would have had no clock; the win box would have overflowed. |
| `client/src/game/WinPresentation.ts` | Its own balance counter and the display hold are gone. It now only **commits** the server's `balance` into the model at Stage A's start; the pill sees the higher target and credits toward it, in the same synchronous block as the box's count-up, on the same tick. | Two counters would have been writing one balance text. |
| `client/src/game/GameScreen.ts` | The `EVALUATING` comment records ruling 1 (the transition to `balanceAfterBet` is now the visible debit, and §12.2's "snaps" describes the world after step 22). `window.slotStats()` gained `fitTextCalls`. **No behaviour change.** | — |

### Where the turbo multiplier lives, still once

`ReelSpin.#timeScale`. The scene's one presentation tick computes
`scaled = app.ticker.deltaMS / motion.timeScale()` and hands that same number to the presentation
AND the bar. There is no new ticker listener (it stays at 4) and no copy of the multiplier.

---

## 2 · THE THREE RULINGS

**1 · The debit animates now, at `EVALUATING`.** There is no optimistic debit yet, so the model's
move to `balanceAfterBet` IS the bet leaving: the pill counts it down in `rollup.debit` (250 ms)
with the pop. On a **loss** it plays in full. On a **win**, Stage A's credit starts in the same tick
and §9.6 rule 2 lands the debit on its target and rolls up from there, so the bet is visible for
**0 ms** (test F). §12.2 calls this moment a *snap*, and that word describes the world **after step
22**: once the client has predicted `balanceAfterBet` on the press, this assignment carries the
number already on screen, and it becomes the invisible reconciliation §12.2 means. Step 22 moves
the visible debit to the press.

**2 · `holdBalance` goes.** It is replaced by the pill's own counter. **The model still only ever
holds server numbers**: the counter's target IS the model's latest number, and in-between values
exist only in the text. Grep: 0 (test J).

**3 · The glow and the pop, only what the art allows.** No glow art exists (report (a)), so the credit
glow is a **tint** on `topbar.balancePill` (white → gold `0xffd24a` → white, one sine hump) and the
debit pop is a **scale** on the same sprite (1 → 1.06 → 1, one hump). **Argued against §1.5's
"nothing stretches"**: that rule is about sizing a box to its content, so a long number grows the
box and the bar reflows. The pop is a uniform scale about the pill's own centre for 250 ms,
independent of what the pill holds; nothing is laid out against it, and the text and coin don't
move. **It returns to exactly 1** (assigned, not computed; test F reads `=== 1`). A glow LAYER is
art, and is debt 40, not a `Graphics` rectangle.

---

## 3 · ACCEPTANCE — raw output

**The harness.** The Browser pane was hidden, so the clock was driven by `window.motion.step`, which
advances the reels, the presentation and the pill by one scaled delta. Model changes were made
through `window.topBar.model.balance`, the one field every server balance is written into.

### A · The headline — `100,000,000,000,000` in the 250 × 52 pill

**First run, and what it found.** The game bar fitted the string to **16.6 px, 185.97 wide**, within
the layout's `maxWidth` of 186. All 15 other bar elements were identical, so it passed as
specified. But the text spanned **208.01–393.98, and the pill ends at 386: 7.98 px outside the
pill.** `maxWidth` 186 was step 02's number, centred on the mock's x 301, and it reaches x 394. No
check could have seen that before this step, because nothing had ever shrunk to it. **Raised, not
patched quietly. Owner's ruling: `maxWidth` 170** = 2 × (386 − 301), the widest box centred on 301
that stays inside the pill (39 px clear of the coin).

**After the correction — the game's Pixi bar:**

```
100,000,000,000,000   size 15.17   width 169.951   spans 216.02–385.97        pill spans 136–386
rightmost text edge across every magnitude tested (10^8 … 10^15): 385.99  → inside the pill
the other 15 bar elements, before (50,000,000) vs after (every size):  IDENTICAL
```

**The lobby's DOM bar:**

```
100,000,000,000,000   DOM size 15.95px   spans 216.05–385.95
the other 15 DOM bar elements, 50,000,000 vs 100,000,000,000,000:  IDENTICAL
```

§9.5 predicted "roughly 17px from 20px". The actual sizes are **15.17 px** (Pixi, bitmap font)
and **15.95 px** (DOM, web font) in the corrected 170 box. Against the old 186 they were 16.6 and
17.46, so the prediction matched the web font in the old box.

**Screenshots.** The "before" was captured: the game bar reading `50,000,000`. The only "after"
the pane produced was badly scaled and taken against the old 186 box. After the correction the pane
stopped compositing ("the Browser pane is not displayed"), so there is **no screenshot of the
corrected pill**. The measurements above are the evidence, and "what to run" below is where to
look.

### B · `fitText` can fail — and the real crossover

Through the real Pixi pill, after the correction:

```
             99,999,999  size 20     width 118.750
            999,999,999  size 20     width 132.188
          9,999,999,999  size 20     width 151.250
         99,999,999,999  size 20     width 164.688        ← MUST NOT shrink, and did not
        100,000,000,000  size 19.08  width 169.931  SHRUNK ← MUST shrink, and did
        999,999,999,999  size 19.08  width 169.931  SHRUNK
      1,000,000,000,000  size 17.24  width 169.976  SHRUNK
     10,000,000,000,000  size 16.14  width 169.974  SHRUNK
    100,000,000,000,000  size 15.17  width 169.951  SHRUNK
  1,000,000,000,000,000  size 13.98  width 169.944  SHRUNK
```

**The crossover is exactly 100,000,000,000**, the first string to shrink. §9.5 says "everything
below about 100 billion fits at full size", which **matches exactly** in the Pixi bar. (Against the
old 186 box the crossover was one trillion, and that mismatch was the first sign the box was
wrong.) The web font is narrower: in the DOM bar `100,000,000,000` still fits at 20 px (spanning
216.91–385.09), so the two bars cross over one digit-group apart. Recorded as debt 41.

### C · Debt 6 — the ruler `fitText` uses, proved

```
string                 size anchor  known(Σxadvance)  .width     getBounds().width  diff    | centreY off by
50,000,000             20   0.5     118.7500          118.7500   118.7500           0.0000  | 3.594
100,000,000,000,000    16.6 0.5     185.9719          185.9719   185.9719           0.0000  | 2.983
940,000                20   0.5      86.2500           86.2500    86.2500           0.0000  | 3.594
GOOD LUCK NEXT SPIN    20   0.5     225.3125          225.3125   225.3125           0.0000  | 3.594
100,000,000,000,000    20   0       224.0625          224.0625   224.0625           0.0000  | 3.594
```

**Width: correct to four decimals, at every size and anchor.** Y: off by exactly
0.5 × 23 × size/64 (3.594 at 20, 2.983 at 16.6). **Debt 6 is closed**: it is a Y-only defect in
Pixi's bounds, and it doesn't touch anything this step measures.

One finding it exposed: the **ink** extent is not the advance box. The first glyph's negative
`xoffset` and the last glyph's overhang can put ink up to ~1.3 px outside it (`50,000,000`: ink
119.69 against advance 118.75), or inside it (`100,000,000,000,000`: ink 184.42 against 185.97).
`fitText` fits the advance box, which is what Pixi lays out. Debt 42.

### D · Tabular figures — width constant while the digit count is constant

Across a real 940,000 rollup, sampled every 16 ms:

```
win box  "#"         → 13.4375                    (1 frame)
         "##,###"    → 72.8125                    (1 frame)
         "###,###"   → 86.2500                    (31 frames)   ← one width for every value
pill     "##,###,###" → 118.7500                  (33 frames)   ← 49,980,000 … 50,920,000, one width
sample:  0=13.44  87,383=72.81  169,176=86.25  245,563=86.25  316,728=86.25  382,858=86.25 …
```

### E · Debt 37 — rule 2, re-measured WITH the flashes

A credit from 50,000,000 to 60,000,000, and a second win (to 70,000,000) arriving 200 ms in:

```
    0 ms  shown 50,000,000  target 60,000,000  flash credit 0/500    tint ffffff
  150 ms  shown 56,570,000  target 60,000,000  flash credit 150/500  tint ffdb6d
  200 ms  shown 60,000,000  target 70,000,000  flash credit 0/500    tint ffffff   ← NUMBER jumped to the current
                                                                                    target; FLASH restarted
  450 ms  shown 68,750,000  target 70,000,000  flash credit 250/500  tint ffd24a
  650 ms  shown 69,990,000  target 70,000,000  flash credit 450/500  tint fff1c7
  700 ms  shown 70,000,000  target 70,000,000  flash none            tint ffffff   ← number and flash end TOGETHER
```

**Two measurements.** The number jumped to 60,000,000 at the moment of interruption and rolled on
from there, finishing at 700 ms. The flash restarted at 200 ms and ended at 700 ms. Neither queued.

**Broken on purpose.** `startFlash` was temporarily made to queue (a second flash waits for the
first):

```
  200 ms  shown 60,000,000  target 70,000,000  flash credit 200/500     ← NOT restarted
  700 ms  shown 70,000,000  target 70,000,000  flash credit 200/500     ← the number has stopped …
 1000 ms  shown 70,000,000  target 70,000,000  flash none               ← … and the glow ran 300 ms longer
```

**The number passed and the flash failed.** A test of the number alone would have passed this
broken build, which is exactly why row 21's clause wasn't met until the flash was measured. It
was restored from a saved copy; `TEMPORARY` markers: 0. **Debt 37 is closed.**

### F · The debit, per ruling 1

**On a loss** (`[5,4,7,6,2]`: `balanceAfterBet` = `balance` = 49,980,000), sampled every 5 ms from
`EVALUATING`:

```
   0 ms  50,000,000  flash debit 0/250    scale 1.0000
  50 ms  49,990,240  flash debit 50/250   scale 1.0353
 125 ms  49,982,500  flash debit 125/250  scale 1.0600   ← peak
 200 ms  49,980,160  flash debit 200/250  scale 1.0353
 250 ms  49,980,000  flash none           scale 1.0000
count-down: 250 ms (its last visible integer change at 245 — the eased value rounds onto the target early)
pop: 250 ms, peak 1.0600 at 125 ms, final scale === 1 (exactly), tint ffffff
```

**On a win** (`[25,23,26,19,18]`), the pill captured at each notification:

```
STOPPING -REELS_LANDED-> EVALUATING | shown 49,980,000  target 49,960,000  flash debit 0/250   scale 1
EVALUATING -WINS_FOUND-> PRESENTING | shown 49,960,000  target 50,900,000  flash credit 0/500  scale 1
payload balanceAfterBet 49,960,000 · balance 50,900,000 · totalWin 940,000
final: text 50,900,000 · model 50,900,000 · endsOnPayloadBalance true · scale 1 · tint ffffff
```

The credit interrupts the debit **in the same tick**: the number jumps to the debit's target
(`balanceAfterBet`), the pop is cleared to scale 1, and the credit rolls to the payload's
`balance`. The bet leaving is on screen for 0 ms, which is §9.6's "not an event".

### G · The glow lasts exactly as long as the number moves

At 1 ms steps:

```
credit  counter stops rolling at 500 ms · glow ends at 500 ms   → equal   (last visible integer change 496)
debit   counter stops rolling at 250 ms · pop  ends at 250 ms   → equal   (last visible integer change 243)
```

As two numbers, not "about the same": **500 = 500** and **250 = 250**. They are equal by
construction (`flash.credit` = `rollup.credit` in `timing`, the two start in the same call, and
they are advanced by the same delta), and they were measured anyway.

### H · Turbo, one source

```
                1.0    0.71 (ratio)     0.5 set directly on the one multiplier (ratio)
creditRollup    500    356 (0.712)      250 (0.500)
glow            500    356 (0.712)      250 (0.500)
debitRollup     250    178 (0.712)      125 (0.500)
pop             250    178 (0.712)      125 (0.500)
reel 5 lands   3408   2416 (0.709)     1712 (0.502)
box rollup      496    353 (0.712)      248 (0.500)
Stage A         900    640 (0.711)      450 (0.500)
Stage B/line    900    638 (0.709)      450 (0.500)
autoPause       600    426 (0.710)      300 (0.500)
```

The last column is the one-source proof: the turbo **flag** was not touched, the one multiplier was
set to a value turbo never uses, and the reels, the presentation and the counters all moved
together.

### I · Nothing formatted or measured in the ticker

On a fresh page (empty fitter caches), a real 940,000 win, counted over the 500 ms rollup at 16 ms
ticks:

```
first rollup:   32 ticks · formatCoins 62 · fitText measurements 2   (box shapes seen: ##,###  ###,###)
second rollup:  32 ticks · formatCoins 62 · fitText measurements 0
```

**62 formats**: the box and the pill each change their displayed integer on 31 of the 32 ticks
(the last is already on the target), so 31 + 31. **2 measurements** on the first rollup: one for
each string SHAPE the box passed through that the cache had not seen (`##,###` on the first tick,
`###,###` for the rest). The box's `0` and the pill's `##,###,###` were measured earlier, at
Stage A's start and at the bar's first render. **0 measurements** on the second, identical rollup,
because every shape was cached. Measuring by shape rather than by string is stronger than "measure
when the string changes", and (c)'s finding is what makes it valid; the fitter checks tabularity
itself rather than assuming it.

### J · `holdBalance` is gone, and the model still holds only server numbers

```
$ grep -rn "holdBalance" client/src
(exit 1, 0 matches)
```

Step 20's test C, re-run: `totalWin 777,777 · balanceAfterBet 10,000,000 · balance 12,345,678`
(the sum would be 10,777,777). The model read **12,345,678 immediately** after `present`, and the
text ended on **12,345,678**. `endsOnPayloadBalance: true`.

### K · Teardown — ten laps

```
lap  1 mid-Stage-B   | left in cycling                  scale 1.000 | pool 15/1 | ticker 4 | shared 7/7 | model = payload balance | after exit: transitions 0, posts 0
   …   (laps 2–3 identical in shape)
lap  4 mid-rollup    | left in rolling +credit 250/500  scale 1.000 | pool 15/1 | ticker 4 | shared 7/7 | text at exit 57,242,500 | model = payload balance | after exit: transitions 0, posts 0
   …   (laps 5–6: mid-rollup AND mid-glow, identical in shape)
lap  7 mid-pop       | left in none +debit 100/250      scale 1.057 | pool 15/1 | ticker 4 | shared 7/7 | text at exit 59,184,320 | model = payload balance | after exit: transitions 0, posts 0 | re-entry showed 59,200,000 (= model)
lap  8 mid-pop       | left in none +debit 100/250      scale 1.057 | …
lap  9 mid-autoPause | left in autoPause                scale 1.000 | pool 15/1 | ticker 4 | shared 7/7 | model = payload balance | after exit: transitions 0, posts 0
lap 10 mid-autoPause | …
every re-entry (laps 2–10) showed exactly the model's balance
```

Exits mid-rollup, mid-glow and mid-pop leave nothing running, and the next entry builds a fresh
pill at scale 1 showing the model's number. `ticker 4`: the pill rides the existing presentation
tick, so no listener was added.

### L · Still true

```
pnpm -r build        exit 0
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    0 changes
TEMPORARY markers    0

THE CHUNK SPLIT: entry 38,840 bytes · 25 chunks
  entry:     "pixi" FALSE · "holdFill" FALSE · "rfs-debug-fsm" FALSE · "evaluateSpin" FALSE · "winOverlay.frame" FALSE
             "fitText" TRUE · "measureText" TRUE      (the kernel fitter and the DOM bar's ruler: Pixi-free)
  GameScene: the cached fitter, the pill's counter and flash, "holdFill", "winOverlay.frame"

regions                 lobby 7 · game 21 · window.sessionOpens() === 1
7 × 11 matrix           13 accepted / 64 ignored
assertIsRow             0 fires
autoplay through wins   20 SPIN_PRESSED → 20 HTTP POSTs → 20 rounds SETTLED (platform log 33 → 53)
                        platform WLLLLLLLWLLLWLLLLWWL = client WLLLLLLLWLLLWLLLLWWL · 5 wins, 5 PRESENTATION_DONE
step 19's test A        box 777,777 (not the 3,000 sum); Stage B line 1 frames on the scatter cells
STOP / slam case 1      STOP_PRESSED in STOPPING; all five land at STOP + 200 (slamSettle); grid == payload
slam case 2             spread 0; grid == payload
slam case 3             the guard still bites: "ReelSpin.slam: reel 1 has only 2 rows left to travel …"
hold boundaries         599 ms → a tap (autoplay false); hold seen by 608 ms → autoplay true, the release adds no post
win box (debt 33's display half)
                        940,000 → 20 px (86.25 / 280) · 999,999,999,999,999 → 20 px (224.06)
                        10^20 → 17.72 px (279.92) · 10^21 → 16.71 px (279.89) · 10^22 → 16.07 px (279.97)
```

---

## 4 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **6** | Pixi 8.20.1's `BitmapText` bounds are displaced upward. | Settled head-on: the displacement is Y only (`BitmapText.mjs:44`); width is exact to four decimals at every size and anchor (test C). `fitText`'s ruler is `BitmapText.width`. |
| **37** | Row 21's second clause was pre-satisfied by the number alone. | Re-measured with the flash attached: the flash restarts with the number (test E), and a queued flash was shown to fail it. |
| **38** | `holdBalance` was a stopgap. | Replaced by the pill's own counter; grep 0; the model still holds only server numbers (test J). |

**Changed by this step:**

| # | item |
|---|---|
| **33** | **Display half closed, the other half open.** The win box fits its text now (10²¹ → 16.71 px, inside 280). What stays open, as ruled: `formatCoins` accepts integers above 2⁵³, which are not exact coin counts. |

**Carried forward, unchanged:** 1, 2, 3, 4 (the face collision; it does not affect the metrics read,
report (d)), 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 23, 24, 25, 28, 29, 30, 31, 34, 35, 36, 39.
Their text is as in `docs/steps/20-win-presentation.md` §4.

**Added by this step:**

| # | item |
|---|---|
| **40** | **THE CREDIT GLOW IS A TINT, NOT ART.** There is no glow asset, so the pill is tinted toward gold (`0xffd24a`) for the rollup's duration. A real glow layer (or a lit pill variant) is art to be drawn, and when it exists the tint becomes an id swap or an alpha on that layer. The pop's 1.06 and the gold are feel numbers, placeholders for tuning. |
| **41** | **THE TWO BARS CROSS OVER AT DIFFERENT MAGNITUDES.** The web font is narrower than the bitmap font, so `100,000,000,000` fits at 20 px in the lobby but shrinks to 19.08 px in the game. The same balance can be shown at two type sizes on the two screens. Not required to match (step 08: the widths "are NOT the same and are not required to be"), but now visible. |
| **42** | **`fitText` FITS THE ADVANCE BOX, NOT THE INK.** A glyph's negative `xoffset` or overhang can put ink up to ~1.3 px outside the box `fitText` fitted, so a string fitted to exactly 170 can touch the pill's right end. That is inside the art's rounded end today; a tighter box or a font with more overhang would need an ink-aware ruler. |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

Open `http://localhost:5173/dragon-run`. Stop everything with `lsof -ti:4000,4100,5173 | xargs kill`.

### 1 · The headline
In the console: `window.topBar.model.balance = 100_000_000_000_000`. The balance counts up with a
gold glow on the pill, and the number arrives smaller (about 15 px), inside the pill, with nothing
else on the bar moving. Go to the lobby: the same number fits the DOM pill too.

### 2 · The debit and the pop
`window.spinSource.debugForceOffsets([5,4,7,6,2])`, then SPIN. When the reels land, the balance
counts down by the bet in a quarter of a second and the pill gives one small pop.

### 3 · A win
`window.spinSource.debugForceOffsets([25,23,26,19,18])`, then SPIN. You shouldn't see the bet leave:
the count-up starts at once, the box and the balance rise together, and the glow stops the moment
the number does.

### Things worth trying to break

| try this | what should happen |
|---|---|
| `window.topBar.model.balance = 60_000_000`, then within half a second `= 70_000_000` | The number jumps to 60,000,000 and rolls on to 70,000,000; the glow restarts and ends with it. Nothing queues. |
| Make `startFlash` in `TopBarPixiView.ts` wait for the current flash before starting the next | The number still behaves, but the glow outlives it by up to 500 ms. That's what test E catches. |
| `window.topBar.model.balance = 99_999_999_999` then `= 100_000_000_000` | 20 px, then 19.08 px: the crossover. |
| Turn turbo on and repeat 2 and 3 | The count-down, count-up, pop and glow are all about 0.71× as long. |
| `window.motion.timeScale(0.5)` | Everything, the counters included, runs at half length. Put it back with `window.motion.timeScale(1)`. |
| Change `topBar.balanceText.maxWidth` back to 186 and repeat 1 | The number fits "its box" and still spills 8 px off the pill's end. |
| `window.slotStats()` before and after a win | About 62 more `formatCoinsCalls`, and 0–2 more `fitTextCalls`. |

---

## NOT DONE HERE

No bet stepper, no optimistic debit on the press, no session default bankroll, no §9.3 ceiling
(step 22). No `spinTimeout` (step 23). No big-win tiers. No handler registry. No new rows in
`transitions.ts`. No `Graphics` glow. Debt 33's second half, and debt 31, 34, 35, 36 and 39, untouched. No
edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON or the asset manifests.

**Step 22 is the next session.**
