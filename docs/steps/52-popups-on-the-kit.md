# Step 52 — The platform's popups on the kit (debts 67, 84, 92, 40)

**§14 row 52** (unit 3 of the run 50–53, from the owner's brief): *"CONNECTION LOST and OUT OF
COINS rebuilt on the kit; LEVEL UP on the `levelUp` event, with the burst, at the next idle moment;
the credit glow art in both top bars."*

**Branch:** `dev`, committed as "Step 52: the platform's popups on the kit". **Not pushed; `main`
untouched.** No money behaviour changed: every popup only shows what the server already decided.

**Measured on:** Windows 11, Node 22.17.1; the installed Chrome, headless, over the DevTools
protocol, at device scale 2. Scratch `postgres:17` on :55450, platform :5051, slot service :5052,
Vite :5574.

---

## 1 · CONNECTION LOST, ON THE KIT (debt 67)

`ui/ConnectionOverlay.ts` is now built on `createModal` (the kit's plate on the shared cover) instead
of step 31's `bar.winBox` boxes. **The modes, the copy (`OVERLAY_COPY`) and `read()` are unchanged**
— step 26's states, word for word. Only how the copy is laid out is new:

| mode | title (before " · ") | lines | icon | button (wide primary) |
|---|---|---|---|---|
| lost, expired | CONNECTION LOST, … | the rest of the message; the action | `ui.icon.disconnected` | RECONNECT |
| connecting | the same | the same | `ui.icon.disconnected` | RECONNECT, disabled |
| a notice (CONNECTION RESTORED, …) | the notice | the balance line | `ui.icon.success` | CONTINUE |
| SESSION ENDED | SESSION ENDED | the reason | `ui.icon.warning` | RECONNECT |

## 2 · OUT OF COINS, ON THE KIT (debt 84's art half)

`ui/OutOfCoinsPopup.ts` on `createModal`: title OUT OF COINS, `ui.icon.coins.empty`, the same
balance and bet line (`BALANCE 1,000 · BET 20,000`, full commas), and a small primary **OK** that
closes it. **SHOP · COMING SOON and BACK TO LOBBY are removed** — the brief's popup has one OK, and
the top bar's home button is the way back. **The shop stays later** (debt 84 stays open for it).
`createOutOfCoinsPopup(mount, assets)` no longer takes the router's `backToLobby`.

## 3 · LEVEL UP (debt 92)

New `ui/LevelUpPopup.ts`. The game screen hands it every `levelUp` event (step 30) with the bet rungs
the level opened (a rung whose `minPlayerLevel` is in `(from, to]`).

- **Content:** "LEVEL UP!", `ui.icon.levelup`, the new level large in RFS Display (Orbitron), the line
  "You reached level N. Keep spinning!", a second line when a rung opened (`New bet unlocked:
  100,000`, or `New bets unlocked: 100,000 · 500,000`), and a small primary OK.
- **The burst** (`ui.levelup.burst`, 880 × 630) is a child of the cover placed BEFORE the plate:
  above the cover (so its rays are not dimmed), behind the plate, centred on it (`modal.burst`).
- **When:** at the next moment a popup may open — `model.profileEnabled`: the connection READY, the
  bet live, IDLE or PRESENTING, autoplay OFF. Never over a round in flight; during autoplay it
  waits.
- **Several level-ups become one popup**: queued ones merge (lowest `from`, highest `to`, every
  unlocked rung), so the popup names the final level.

## 4 · THE CREDIT GLOW (debt 40)

`topbar.balance.glow` (290 × 92, `topBar.balanceGlow`, centred on the pill) fades in and out ONCE
over `timing.flash.credit` (500 ms) on a credit, in both views. Under `prefers-reduced-motion:
reduce` it is shown still, at full strength, for **`timing.creditGlowStill` (600 ms, new)**, then
hidden.

**EXACTLY WHAT WAS REMOVED** (`TopBarPixiView.ts`): the constant `GLOW_TINT` (`0xffd24a`), the
function `mixTint`, and the line in `advance` that tinted the pill toward gold
(`pill.tint = mixTint(REST_TINT, GLOW_TINT, k)`). The pill is no longer tinted at all; `REST_TINT`
stays only to reset it. The debit's pop (scale 1 → 1.06 → 1) is unchanged.

**The lobby's DOM bar had no credit flash before**; it now has the same glow, by the same rule as the
Pixi bar: the balance rose, and not because a prediction was withdrawn (step 23, debt 44).

## 5 · THE PROOFS

```
LEVEL UP, one level (game): shown · big "2" · burst true · OK small primary · cover rgba(0, 0, 0, 0.8)
a rung unlocked: line 2 "New bet unlocked: 100,000"
DURING AUTOPLAY: pending {3 → 4}, shown false · autoplay stopped → shown, level 4
queued during autoplay, then HOME → shown over the LOBBY: level 5 · "New bet unlocked: 500,000"
SEVERAL LEVELS IN ONE ROUND (scratch levels.json: levels 1–4 cost 5,000; one 20,000 bet):
  {"shown":true,"big":"5","lines":["You reached level 5. Keep spinning!","New bets unlocked: 100,000 · 500,000"],"badge":5}
  popups on the page with level-up content: 1          (levels.json restored: git shows it clean)
GLOW, game (Pixi): alpha peaked 0.74 mid-fade, 0 after · pill tint ffffff (no tint)
GLOW, lobby (DOM): opacity peaked 0.61, 0 after
GLOW under reduced motion: held at 1 for ~600 ms, then 0, no fade
OUT OF COINS (game): "OUT OF COINS" · "BALANCE 1,000 · BET 20,000" · OK hides it · cover
CONNECTION LOST (lobby, game; the platform stopped): CONNECTION LOST · TAP TO START A NEW SESSION · cover
every popup: the shared cover (pnpm covers passes; createModal's root is createCover)
build, lint, test, math:validate, chars, golden (unchanged) · no w/mixed · no secret
```

**Several levels in one round cannot happen on the real level table** — each level costs more than
any open bet earns — so it was forced with a scratch edit of `services/platform/config/levels.json`,
restored afterwards.

**Out of coins appears only on a spin press**, so never over the lobby; the brief's "over the lobby"
is met by the other three.

**Screenshots sent to the owner**, each beside the kit's mock: level-up (one level, a rung, several
levels, over the lobby, after autoplay) beside `mock.levelup.over-game.png`; the glow (game, lobby,
reduced motion) beside `mock.topbar.balance-glow.png`. **Kit 2 has no mock for CONNECTION LOST or
OUT OF COINS**: those are shown beside the kit's popup style (the delete popup's mock).

## DECIDED WITHOUT THE OWNER

- **"The next IDLE moment" = `model.profileEnabled`** (IDLE or PRESENTING, bet live, autoplay off,
  connection READY). After a win the machine stays in PRESENTING until the next press, so IDLE alone
  would hold the popup until the player spins again.
- **Merged, not stacked:** several level-ups become one popup with the final level and every rung.
- **Connection overlay mapping:** the title is the copy before " · ", the lines the rest and the
  action; the icon per mode (disconnected / success / warning); RECONNECT or CONTINUE on a wide
  primary.
- **Out of coins loses SHOP and BACK TO LOBBY** (one OK, as the brief's popup).
- **`timing.creditGlowStill` = 600 ms** under reduced motion.
- **The second line's wording:** "New bet unlocked: X" / "New bets unlocked: X · Y".
- **No new mock** for connection lost and out of coins: they follow the kit's popup style.

## DEBTS

**Closed:** 67 (connection overlay art), 92 (no level-up celebration), 40 (the credit glow was a
tint). **84: its art half closed; the shop stays open.** No new debt.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/LevelUpPopup.ts` | **LEVEL UP!** — queues level-ups, merges them, and shows one popup on the kit when a popup may open. Its own file: the waiting rule is its own, and it is the kit's third reuse. |
| `docs/steps/52-popups-on-the-kit.md` | This document. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/ui/Modal.ts` | `ModalView` gains `lines`, `big`, `burst`; a small single button (`modal.singleSmall`); the burst behind the plate | the three popups could not be drawn on the kit |
| `client/src/ui/ConnectionOverlay.ts` | on `createModal`; same modes and copy | debt 67: win boxes over a scrim |
| `client/src/ui/OutOfCoinsPopup.ts` | on `createModal`; one OK; SHOP and BACK TO LOBBY removed | debt 84's art half |
| `client/src/game/GameScreen.ts` | hands each `levelUp` (and the rungs it opened) to `onLevelUp` | no celebration (debt 92) |
| `client/src/main.ts` | creates the level-up popup, releases it on `model.profileEnabled`; the new out-of-coins call | — |
| `client/src/ui/topbar/TopBarPixiView.ts` | the glow sprite; the tint removed (above) | debt 40 |
| `client/src/ui/topbar/TopBarDomView.ts` | the glow element and its fade | the lobby showed no credit at all |
| `client/src/core/layout.ts` | `topBar.balanceGlow`, `modal.singleSmall`, `modal.lines`, `modal.levelUp`, `modal.burst`; the old `connectionOverlay` and `outOfCoinsPopup` boxes removed | coordinates outside `layout.ts` |
| `client/src/core/timing.ts` | `creditGlowStill` | a duration outside `timing.ts` |
| `client/src/core/assets.ts` | loads the `kit2` atlas | kit 2's frames not found |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 52 · step 52's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, `pnpm -r build` first. Nothing else on :4000, :4100, :5173.

```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

| try this | what should happen |
|---|---|
| win a spin | the gold glow fades in and out once around the balance pill; the pill itself never turns gold |
| Windows Settings → Accessibility → Visual effects → Animation effects OFF, reload, win | the glow appears still for about half a second, then disappears; no fade |
| play until the badge moves | LEVEL UP! with the burst's rays around the plate, after the reels stop |
| start autoplay and level up during it | nothing until you stop autoplay; then one popup |
| set the bet above your balance and press SPIN | OUT OF COINS, BALANCE and BET with full commas, one OK |
| stop `pnpm platform` | CONNECTION LOST with the broken-link icon and RECONNECT; start it again and press RECONNECT |
| **break it:** in `services\platform\config\levels.json` make levels 1–4 cost 5,000, restart the platform, spin once at 20,000 | ONE popup, level 5, "New bets unlocked: 100,000 · 500,000". `git checkout -- services/platform/config/levels.json` |
| **break it:** in `client\src\main.ts` replace `levelUp.release(model.profileEnabled)` with `levelUp.release(true)` | the popup appears over spinning reels and during autoplay. Undo it |
| in the console (dev), `net.levelUp()` during autoplay after a level-up | `pending` holds the level-up, `shown` false |
