# Step 31 — The profile panel

**§14 row 31** (as unit M wrote it, from the owner's brief): *"The profile panel: the level, a name,
the avatar, and reserved space for what comes later."* Done-when: *"Pressing the profile button opens
a pop-up showing the current level, a name and an avatar, and the name survives a browser close."*

**What the owner asked for, in substance:** pressing the profile button opens a pop-up with the
current level, a name and an avatar picture, **with space deliberately left for many more features
later.** This was built in the authorised four-unit run, with no owner to ask; decisions taken
without him are marked **DECIDED WITHOUT THE OWNER**.

**The done-when is met, and the tests that can fail were each shown failing:**

| test | result | broken on purpose |
|---|---|---|
| **A** the panel opens and closes from the button, on the lobby and in the game | real mouse events (CDP) at the ring's screen point: lobby (DOM ring) and game (Pixi ring), open, then CLOSE | — |
| **B** the level it shows = the model's, after a level-up, without a reload | `LEVEL 2 · 1% TO LEVEL 3` = the bar's `2 · 1% TO LEVEL 3` | — (the panel reads `readLevel`, the bars' one derivation) |
| **C** the name survives a browser close | Chrome quit (0 processes), relaunched on the same profile → `Run 31 Tester` | — |
| **D** the control-character guard rejects, shown | U+0000, U+0007, U+202E, a trailing LF → 400 at the platform; the database refuses `E'AB\x01CD'`; the field refuses a NUL before sending; **`pnpm chars` caught a real one in this run's own code** | the guard neutered: memory stored `AB\u0007CD`; Postgres's own check still refused it |
| **E** reserved regions outlined under `?debug=layout`, and counted | **11 regions, 5 reserved**; `all 11 regions agree with their art` | the avatar slot made 64 × 64 → `STALE ASSET … reserved 64×64, but 'topbar.avatar.default' is 56×56`; two regions overlapped → the page refuses to load |
| **F** all three overlays on one panel component — the duplication removed | `ConnectionOverlay.ts` and `OutOfCoinsPopup.ts`: **−151 / +43**; `const SCRIM` and the ruler now exist only in `Panel.ts`; node counts 5 and 7, as at step 29 | — |
| **G** the ring does nothing while the connection overlay is up | the overlay's scrim takes the real click; the model holds the ring dark; the intent is refused | enablement ignoring the connection → the intent opened the panel **behind** the overlay |
| **H** teardown over ten laps, the panel opened in each | every count identical in and out, all ten laps | — |

---

## 0 · DECISIONS, AND THE ONE THING THE BRIEF HAD WRONG

### Debt 16 was a SOURCE-FILE guard, not an input validator (standing rule 3)

- **What the debt actually is.** Step 15 recorded it: *"Step 14 found two raw NUL bytes in
  `spinProxy.ts` … invisible to the code, the diff, the typecheck and the lint … A ~3-line check in
  `tools/`."* A tool over the repository's files.
- **What the brief says.** It calls debt 16 *"the control-character guard … with no caller"* and
  gives it the name as its caller.
- **The least surprising path:** build **one** guard with **both** callers.
  - The guard is `controlCharactersIn` in `@rfs/contracts`, a pure function.
  - The name runs through it (`checkPlayerName`): the client predicts with it, the platform
    enforces with it, and the database applies the same rule a third time.
  - The tool `pnpm chars` runs it over every text file git tracks or would track.
- That closes debt 16 as it was written **and** as the brief describes it.
- **It paid for itself inside this run.** Its first run flagged `004_names.sql:25`:
  - I had written the escapes `\u202A-\u202E\u2066-\u2069`;
  - the file writer stored the four **raw** bidirectional control characters instead (`od -c`:
    `342 200 252` …);
  - that is step 14's defect class, in a migration, invisible in every editor.
- **Fixed**, and the escaped regex re-checked in Postgres (it still matches U+202E). The copy of the
  owner's data, `rfs_run`, had already applied the raw-character version, which is functionally
  identical. The owner's `rfs` will get the corrected file.

### The decisions (DECIDED WITHOUT THE OWNER, each reversible)

| decision | why | how to reverse |
|---|---|---|
| **The name is 1–16 characters** (code points, after trimming surrounding spaces); case kept as typed; **no uniqueness, no profanity list** (the brief) | 16 fits the 320 × 50 box at a readable size; `PLAYER 4F2A` is 11 | `PLAYER_NAME_MAX` in `@rfs/contracts` and the `004` CHECK |
| **The guard refuses** C0 (U+0000–U+001F), DEL, C1 (U+0080–U+009F) and the bidi controls (U+202A–U+202E, U+2066–U+2069) | the characters nobody can see, and the ones that reorder text ("Trojan Source") | `controlCharactersIn` |
| **The guard runs on the RAW text, before the trim** | a name that ends in a newline is refused for the newline, not silently trimmed of it | the order in `checkPlayerName` |
| **The default name is derived on read** (`PLAYER` + the id's first 4 characters); the row holds `NULL` until the player chooses | no backfill; no row edit for a player who never opens the panel | `defaultPlayerName` in `player/name.ts` |
| **Save on `change`** (Enter, or leaving the field after an edit); **no save button**; no `maxLength` on the field | one fewer box; a too-long name is *refused and said*, not silently truncated | the field's listener in `ProfilePanel.ts` |
| **A refusal puts the stored name back** in the field | a refused name with an invisible character in it cannot be corrected by eye | `putName(name)` on refusal |
| **The panel closes on every navigation**, including RECONNECT's remount | a modal left over a screen it was not opened on is a surprise | one line in `main.ts`'s router callback |
| **The ring's enablement** = connection `READY` AND the screen allows a modal. The game allows one when §10.3's `bet` is live (IDLE or PRESENTING, no STOP pending) **and autoplay is off**. The lobby always allows it. | a modal over a round in flight hides the landing; over autoplay it hides spins the player can no longer stop (the scrim covers the button that stops them) | `GameScreen`'s `applyEnablement` |
| **The rename goes through `LobbySource`** (`setPlayerName`) — a seventh question: `POST /player/name` and the frame `player.name` | the name is the player's, the scope of the session this seam already opens; a new seam for one call would be speculative | — |
| **Eleven regions, five of them reserved:** `avatarChoices`, `stats`, `achievements`, `settings`, `history` | what a profile in a game like this grows into; each is an empty element a feature mounts into | `profilePanel.reserved` in `core/layout.ts` |
| **Layering:** connection 1000 > out-of-coins 999 > profile 998 | a dropped connection must be what the player sees; the pop-up appears only on a spin press, which the panel's scrim covers anyway | `Z_INDEX` in each file |

---

## 1 · THE RULINGS, AS BUILT

### Ruling 1 · One panel component — `ui/Panel.ts`
- **The third case earned it.** `ConnectionOverlay.ts` (step 26) and the ROC pop-up (step 29) each
  built:
  - a full-stage scrim;
  - the same font constants;
  - a canvas ruler;
  - a `bar.winBox` box at a layout point;
  - a `write` that fits one line with `fitText`.

  Debt 84 said the second copy was deliberate. The profile panel would have been the third.
- **What `Panel.ts` holds:** exactly those five things, and nothing that decides. Each caller keeps
  its own copy, modes and buttons.
- **When art arrives,** `BOX_ID` and the scrim change in **one** file instead of three.
- **Evidence that nothing changed in the DOM:** the overlay's node count is 5 and the pop-up's is 7,
  the counts step 29 measured. Both were exercised after the move:
  - the overlay through LOST → RECONNECT → `CONNECTION RESTORED` → continue;
  - the pop-up through `OUT OF COINS · BALANCE 1,000 · BET 20,000`, an inert SHOP press (counted),
    and BACK TO LOBBY (`/`).

### Ruling 2 · Reserved space is built, not left out
- `core/layout.ts`'s `profilePanel` declares:
  - the body, 800 × 600, centred;
  - five element positions;
  - the avatar's **slot** (a declared 56 × 56, so the audit has a size to hold the art to);
  - **five reserved rectangles**.
- At load, `rectsClose` throws if a reserved region leaves the body or two overlap.
- `ui/profileRegions.ts` lists the **eleven** regions, audited the way `gameRegions.ts` audits the
  game screen's 21. At build, `assertProfilePanelCloses` re-checks containment and overlap with the
  boxes' **art** sizes, which the layout file cannot know.
- **Each reserved region is a real, empty element** (`data-reserved="true"`) in the panel.
- `?debug=layout` outlines all eleven through `debugOutline.installPanelOutlines`.

**The eleven, and what each is for:**

| region | size | for |
|---|---|---|
| body | 800 × 600 | the panel; no art yet |
| avatar | 56 × 56 | the picture, audited against `topbar.avatar.default` |
| avatarChoices | 320 × 64 | **RESERVED**: a chooser's other pictures |
| name | 320 × 50 | the editable name |
| level | 320 × 50 | `LEVEL n · …`, the bars' derivation |
| message | 320 × 50 | what happened to the last edit |
| close | 320 × 50 | the way out |
| stats | 350 × 120 | **RESERVED**: lifetime numbers |
| achievements | 350 × 120 | **RESERVED**: badges and milestones |
| settings | 350 × 120 | **RESERVED**: the player's own settings |
| history | 350 × 120 | **RESERVED**: recent rounds |

### Ruling 3 · The name, and debt 16
See §0.
- **Stored on the player row:** `004_names.sql` adds `players.name` with a CHECK that is the
  contract's rule a third time.
- **The answers:** `SessionOpenResponse.name` (always present: chosen or derived) and
  `PlayerNameResponse` (the stored, trimmed name). The client shows **the server's** name.

### Ruling 4 · The avatar has one picture
- `topbar.avatar.default` is drawn at its native 56 × 56, in its slot.
- `avatarChoices` is reserved for the choices.
- **No chooser is built**: a chooser with one choice is a control that does nothing. Debt 95 records
  the gap, with 67 and 84.

### Ruling 5 · The ring is pressable, with the same discipline as every other control
- **`TopBarModel.profileEnabled` is a getter** over two facts:
  - `connectionReady` — written by `main.ts` from the connection machine;
  - `screenAllowsProfile` — written by the game screen's `applyEnablement`; the lobby never
    objects.
- **Both views draw it** with home's placeholder disabled look.
- **The controller refuses the intent while it is false**, so the console cannot do what the dark
  ring cannot.
- **Two lines of defence while the overlay is up**, shown separately in test G:
  - the overlay's scrim (the real click lands on it);
  - the model.

---

## 2 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `client/src/ui/Panel.ts` | **The one scrim-and-boxes component.** **Today:** the scrim root, the `bar.winBox` box at a layout point, the fitted `write`, show/hide, the node count — for the connection overlay, the ROC pop-up and the profile panel. **Later:** the art pass swaps the box and the scrim here, once. **Why its own file:** three callers built the same five things. |
| `client/src/ui/ProfilePanel.ts` | **The profile pop-up.** **Today:** the avatar in its slot; the name field (save on Enter, the contract's check first, the server's name after); the level line (follows the model); the message line; CLOSE; five empty reserved regions; outlines under `?debug=layout`. **Later:** reserved regions fill; a chooser fills the avatar slot. **Why its own file:** a page-lifetime DOM layer, like the other two. |
| `client/src/ui/profileRegions.ts` | **The panel's eleven regions and its fit check.** **Today:** `profileRegions(shell)` for the audit and the outlines; `assertProfilePanelCloses` (boxes inside the body, none overlapping, with art sizes). **Later:** a filled region gets its `artId`. **Why its own file:** `gameRegions.ts`'s twin. |
| `services/platform/src/player/name.ts` | **The name's decider.** **Today:** `defaultPlayerName`; `updateName` behind `POST /player/name` and `player.name` (401s, the contract's 400s, the stored name). **Later:** a chosen avatar would be its sibling. **Why its own file:** `wallet/balanceQuery.ts`'s shape, so both transports share it. |
| `services/platform/src/storage/migrations/004_names.sql` | **Migration 004.** `players.name` (NULL until chosen) with the CHECK. |
| `tools/control-chars/index.ts` | **Debt 16's tool (`pnpm chars`).** **Today:** every text file git tracks or would track, through `controlCharactersIn`, TAB / LF / CR allowed; names file, line, column, code point; exit 1. **Later:** a hook or CI could run it. **Why a tool:** it reads the repository, not a request. |
| `docs/steps/31-profile-panel.md` | This document. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | `SessionOpenResponse.name`; `PLAYER_NAME_MAX`, `PlayerNameRequest/Response`, `ControlCharacter`, **`controlCharactersIn`** (the guard), `codePointName`, **`checkPlayerName`** (with `PlayerNameRefusal` reasons); `player.name` in `SocketRequestPayloads`; "seven questions". | One rule in three places, free to drift. |
| `client/src/ui/ConnectionOverlay.ts`, `client/src/ui/OutOfCoinsPopup.ts` | **The scrim, the constants, the ruler, the box builder and the write — removed; `createPanel` instead.** Copy, modes, buttons and `read()` unchanged. | The third copy. |
| `client/src/core/layout.ts` | `profilePanel` (body, positions, avatar slot, five reserved) and `rectsClose`, run at load. | Coordinates in a UI file; reserved space unchecked. |
| `client/src/ui/debugOutline.ts` | `installPanelOutlines` (the stage version prints the game grid's arithmetic). | No outlines for the panel. |
| `client/src/ui/topbar/TopBarModel.ts` | `connectionReady`, `screenAllowsProfile`, the **`profileEnabled` getter**, in the state. | The ring could not be dark for a reason. |
| `client/src/ui/topbar/TopBarController.ts` | `onProfile` (a 4th constructor argument, like `onHome`); `profile()` refuses while disabled. | The ring was inert ("in v1"). |
| `client/src/ui/topbar/TopBarDomView.ts`, `TopBarPixiView.ts` | The ring is kept as a handle and drawn enabled / disabled like home. | No visible enablement. |
| `client/src/game/GameScreen.ts` | `onProfileAllowed`, from `applyEnablement` (`bet && !autoplay`); `true` on teardown. | A modal over a spin; a ring dark after leaving mid-spin. |
| `client/src/core/LobbySource.ts`, `net/HttpLobbySource.ts`, `net/SocketLobbySource.ts` | `setPlayerName`; HTTP keeps the session it opened, for the header. | No way to rename through the seam. |
| `client/src/main.ts` | Builds the panel; `onProfile`; the connection's half of enablement; closes the panel on navigation; writes `opened.name` (load and RECONNECT); `window.net.profile` / `profileNodes`. | — the wiring. |
| `services/platform/src/storage/Repository.ts`, `PostgresRepository.ts`, `InMemoryRepository.ts` | `Player.name`; `players.rename`. | — |
| `services/platform/src/answers.ts` | The seventh answer; `name` on session open. | — |
| `services/platform/src/index.ts`, `socket.ts` | `POST /player/name`; the `player.name` frame. | — |
| `package.json` | `pnpm chars` (with a `//chars` note). | — |

---

## 3 · ACCEPTANCE — raw output

**The stack:**
- the platform on :4300 against `rfs_run` (migration 004 applied there, 25 players named `NULL`), the
  slot service on :4400, the client on :5273;
- the installed **Chrome, headless**, on a throwaway profile, driven over the DevTools protocol;
- **every press is a real `Input.dispatchMouseEvent`** at the element's screen point, so Chrome
  hit-tests it like a finger (step 18's lesson: a harness must not be able to press what a finger
  cannot).

```
[platform] boot   migration 004 · players   25 existing player(s) have no chosen name — each is shown as PLAYER + the first four characters of its id until it chooses one
[platform] boot   storage: postgres postgres://localhost/rfs_run · migrations 001, 002, 003, 004 · …
```

### A · open and close, lobby and game (real clicks)

```
player                             f54c08e8 · server name "PLAYER F54C"
LOBBY ring under the pointer       Profile
LOBBY after a real click           {"shown":true,"name":"PLAYER F54C","level":"LEVEL 1 · 0% TO LEVEL 2","message":"EDIT YOUR NAME, THEN PRESS ENTER","avatar":"topbar.avatar.default","reserved":5}
LOBBY after CLOSE (a real click)   {"shown":false, …}
GAME ring under the pointer        CANVAS (the Pixi canvas — the ring is a sprite in it)
GAME after a real click            {"shown":true, …}
GAME after CLOSE                   {"shown":false, …}
MID-SPIN state / profileEnabled    ["STOPPING",false]
MID-SPIN after a real click        {"shown":false, …}
MID-SPIN after the intent itself   {"shown":false, …}
after the spin: state / enabled    ["IDLE",true]
```

### B · the level after a level-up, no reload

```
fixture (psql)                     xp 390000 of 400000 at level 1
model after the spin               {"level":2,"xp":10000,"xpToNext":600000}
panel level line (no reload)       LEVEL 2 · 1% TO LEVEL 3
the bar says                       2 · 1% TO LEVEL 3
```

### C · the name, edited in the field, survives a browser close

```
typed "Run 31 Tester" + Enter      {"name":"Run 31 Tester","field":"Run 31 Tester","message":"NAME SAVED"}
row                                f54c08e8-…|Run 31 Tester
chrome before: pid 58258 · processes 4
after Browser.close: processes on :9444 0
relaunched: pid 58521 (same profile directory)
{"player":"f54c08e8","shown":true,"name":"Run 31 Tester","field":"Run 31 Tester","level":"LEVEL 2 · 1% TO LEVEL 3"}
```

**Said rather than smoothed over:** the first run of the typing test did not save. The cause was the
**harness**, not the product. CDP's `keyDown` for Enter had no `text: "\r"`, which a physical Enter
always carries, so Chrome committed nothing. With the real key event shape it saved first time.

### D · the guard rejects — at every layer

**The platform, by `curl`:**

```
rename '  Dragon Hunter  '         {"schemaVersion":1,"name":"Dragon Hunter"} 200              ← trimmed
NUL                                {"error":"the name contains a control character (U+0000 at position 3) — characters nobody can see are refused", …} 400
BEL                                … (U+0007 at position 3) … 400
RLO (Trojan Source)                … (U+202E at position 4) … 400
trailing newline                   … (U+000A at position 7) … 400                              ← the guard runs before the trim
17 chars                           {"error":"the name is 17 characters; at most 16", …} 400
16 dragons                         {"schemaVersion":1,"name":"🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉"} 200   ← code points, not UTF-16 units
spaces only                        {"error":"the name is empty", …} 400
no session                         {"error":"no session: this request carried no x-session-id header", …} 401
a new session for the same player → name 🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉🐉
```

**The database, by `psql`, bypassing the platform:**

```
update … name = E'AB\x01CD'   ERROR:  new row for relation "players" violates check constraint "players_name_shape"
                              DETAIL:  Failing row contains (…, 1, 0, ABCD).        ← the \x01 is invisible even here
update … name = ' padded'     ERROR:  … violates check constraint "players_name_shape"
update … name = repeat('x',17) ERROR: … violates check constraint "players_name_shape"
```

**The field (the client's prediction; nothing is sent):**

```
NUL in the field              {"name":"PLAYER F54C","message":"NOT SAVED · U+0000 IS A CONTROL CHARACTER"}   (field restored)
17 characters in the field    {"message":"NOT SAVED · AT MOST 16 CHARACTERS"}
row after both refusals       (unchanged: NULL)
```

**The tool (`pnpm chars`), with a NUL planted in an untracked file:**

```
what a reviewer sees:   export const SEPARATOR = "a b"; // looks like "ab"
what git diff shows:    Binary files /dev/null and b/client/src/planted-nul.ts differ
control-chars · 5 character(s) nobody can see, in 209 tracked text files:
  client/src/planted-nul.ts:1:28  U+0000
  services/platform/src/storage/migrations/004_names.sql:25:45  U+202A      ← REAL, this run's own (see §0)
  services/platform/src/storage/migrations/004_names.sql:25:47  U+202E
  services/platform/src/storage/migrations/004_names.sql:25:48  U+2066
  services/platform/src/storage/migrations/004_names.sql:25:50  U+2069
exit 1
… after the planted file was removed and line 25 rewritten with escapes:
control-chars · 208 tracked text files read · no character nobody can see (TAB, LF and CR allowed)   exit 0
```

**Broken on purpose** (`controlCharactersIn` made to return nothing):

```
POSTGRES  BEL → {"error":"could not store that name"} 500
          [platform] /player/name failed: error: new row for relation "players" violates check constraint "players_name_shape"
MEMORY    BEL → {"schemaVersion":1,"name":"AB\u0007CD"}            ← stored; the server's log: name → "AB\u0007CD"
```

So in the memory column the guard is the only line; under Postgres the database is a second. Reverted:
BEL → 400 again.

### E · the reserved regions, outlined and counted (`?debug=layout`)

```
outline divs in the panel          11
reserved elements in the panel     ["avatarChoices 320px×64px","stats 350px×120px","achievements 350px×120px","settings 350px×120px","history 350px×120px"]
[debug] layout outlines on — 11 regions. | profile panel: 11 regions, 5 of them RESERVED for later; every region inside the body, none overlapping (checked at build).
[debug] region sizes: all 11 regions agree with their art (or have none, or have art this manifest does not carry).
```

The screenshot (kept in the scratchpad, not committed) shows:
- the avatar in its slot;
- `PLAYER A10A`, `LEVEL 1 · 0% TO LEVEL 2`, `EDIT YOUR NAME, THEN PRESS ENTER`, CLOSE;
- the five reserved rectangles outlined and labelled;
- the body empty.

**Broken on purpose:**

```
avatar slot declared 64 × 64   [debug] STALE ASSET — 1 reserved region(s) do not match their art:
                                       avatar: reserved 64×64, but 'topbar.avatar.default' is 56×56 in the manifest
'stats' moved 30 px down       REFUSED AT LOAD: layout: the profile panel's 'stats' and 'achievements' overlap — reserved space that collides is not reserved.
                               (the page did not boot)
```

### F · one component for three layers

```
git diff --stat client/src/ui/ConnectionOverlay.ts client/src/ui/OutOfCoinsPopup.ts
 2 files changed, 43 insertions(+), 151 deletions(-)
grep -ln "const SCRIM\|function measure(text" client/src/ui/*.ts
client/src/ui/Panel.ts
```

The removed half of `OutOfCoinsPopup.ts`, verbatim from the diff:

```diff
-const SCRIM = 'rgba(8, 6, 20, 0.66)';
-const Z_INDEX = '999';
-const FONT_STACK = "Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif";
-const WEIGHT = 700;
-const FULL_SIZE = 20;
-const BOX_ID = 'bar.winBox';
-let ruler: CanvasRenderingContext2D | null = null;
-function measure(text: string, size: number): number { … }
-  const root = document.createElement('div');  … the scrim's eleven style lines …
-  const box = (tag, at, copy) => { … applySprite(el, assets, BOX_ID); … twelve style lines … };
-  const write = (text, copy) => { … fitText(copy, textRoom, FULL_SIZE, measure) … };
+  const panel = createPanel(mount, assets, { name: 'out-of-coins', zIndex: Z_INDEX, textInset: outOfCoinsPopup.textInset });
+  const message = panel.box('div', outOfCoinsPopup.message, '');
+  const shop = panel.box('button', outOfCoinsPopup.shop, OUT_OF_COINS_COPY.shop);
+  const lobby = panel.box('button', outOfCoinsPopup.lobby, OUT_OF_COINS_COPY.lobby);
```

`ConnectionOverlay.ts` lost the same block.

**Both still work on the panel:**
- the overlay: LOST → RECONNECT → `["READY","notice"]` → continue → `["READY","hidden"]`;
- the pop-up: `OUT OF COINS · BALANCE 1,000 · BET 20,000`, `shopPresses 1`, BACK TO LOBBY → `/`.

### G · the ring while the connection overlay is up

The test platform was stopped, so the socket dropped:

```
connection LOST · overlay {"mode":"lost","message":"CONNECTION LOST","action":"TAP TO START A NEW SESSION","blocking":true}
under the pointer at the ring: connection
model: connectionReady false · profileEnabled false · ring disabled true
after a REAL click at the ring: panel shown false
after the intent itself:         panel shown false
opens so far 1
```

**Broken** (`profileEnabled` made to ignore the connection):

```
model: connectionReady false · profileEnabled true · ring disabled false
after a REAL click at the ring: panel shown false        ← the scrim, the first line, still holds
after the intent itself:         panel shown true         ← the second line gone: the panel opened BEHIND the overlay
```

Reverted.

**Said rather than smoothed over:** the first run of this test was **inconclusive**. The panel was
still open from the browser-close test, so "shown true" proved nothing (only `opens` staying at 1
did). It was repeated from a closed panel: restart, RECONNECT, CLOSE by a real click, then drop.

### H · teardown, ten laps, the panel opened in each (all real clicks: tile, ring, CLOSE, home)

```
start (lobby) {"nodes":66,"profile":16,"overlay":5,"roc":7,"canvas":0,"connL":3,"fsmL":"-","live":0}
lap  1 · panel opened true · in: {"nodes":57,"profile":16,"overlay":5,"roc":7,"canvas":1,"connL":4,"fsmL":2,"live":1} · out: {"nodes":66,"profile":16,"overlay":5,"roc":7,"canvas":0,"connL":3,"fsmL":"-","live":0} · path /
lap  2–10 · identical, every lap
opens 10 · panels on the page 1
```

### Still true

```
pnpm -r build        exit 0          pnpm lint   exit 0
pnpm test            # tests 58 # pass 58 # fail 0 · # tests 3 # pass 3 # fail 0
pnpm math:validate   34 rules checked, all pass.
pnpm chars           208 tracked text files read · no character nobody can see
the lobby entry chunk "pixi" occurrences: 0
```

---

## 4 · THE DEBT LIST

**Closed:**

| # | item | what closed it |
|---|---|---|
| **16** | The control-character guard was never built. | `controlCharactersIn` with two callers: the name (refused at three layers) and `pnpm chars` (which found a real case in this run). |
| **84** (its duplication half) | The ROC pop-up's box builder repeated the connection overlay's. | `Panel.ts`, with three callers. The art and shop halves stay open. |

**Added:**

| # | item | who owns it |
|---|---|---|
| **95** | **No avatar chooser.** One picture exists; the slot and the `avatarChoices` region are reserved. | an art pass (pictures), then the owner |
| **96** | **The panel has no art.** The body is the scrim alone, so the lobby shows through it; the name field is an `<input>` over a win box; CLOSE is a win box. Debts 67 and 84's art halves, now one swap in `Panel.ts`. | an art pass |
| **97** | **The reserved regions are invisible to a player.** They are real, empty elements, seen only under `?debug=layout`. The owner may want a visible "COMING SOON". | the owner (copy) |
| **98** | **The ring's enablement knows the connection and the screen, not the other two layers.** While the ROC pop-up or a RECONNECT notice is up, the scrim blocks the ring physically, but a console intent could open the panel underneath. Unreachable by a finger. | a note |
| **99** | **`pnpm chars` is not wired** into build, test or a commit hook (debt 8's family). It caught a real case in this run only because it was run. | the owner / maintenance |
| **100** | **ARCHITECTURE does not show step 31's contract**: §12.0's `name`; the seventh question (`POST /player/name`, `player.name`) in §12 and in §7.1's `LobbySource` block; §6.3's profile ring is no longer inert. With 93. | maintenance |
| **101** | **The panel closes on every navigation, RECONNECT's remount included** (measured). A feel decision. | the owner |

**Seen again:** debt 83 (switching a browser between the memory and Postgres columns orphans its
player). The screenshot browser became `PLAYER A10A` after the memory-column test.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

As at step 30 (Postgres, `pnpm platform`, `pnpm slot:debug`, `pnpm dev`). The first boot applies
**migration 004**.

1. **Open it.** Press the round avatar ring top-left, in the lobby and in the game. The panel shows
   your avatar, your name (`PLAYER` + four characters until you choose), your level and CLOSE.
2. **Name yourself.** Click the name, type a name, press **Enter**. The line says NAME SAVED. Quit the
   browser entirely, reopen, press the ring: the name is still there.
3. **See the reserved space.** Open `http://localhost:5173/?debug=layout`, then press the ring. Eleven
   outlines, five of them labelled RESERVED.
4. **Scan the repository:**

   ```bash
   pnpm chars
   ```

| try this | what should happen |
|---|---|
| In the browser console, with the panel open: `document.querySelector('[data-overlay=profile] input').value = 'AB\u0000CD'; document.querySelector('[data-overlay=profile] input').dispatchEvent(new Event('change'))` | `NOT SAVED · U+0000 IS A CONTROL CHARACTER`, and your stored name comes back. Nothing was sent. |
| `curl` the platform with a hidden character (use `window.topBar.sessionId`) — see the command below this table | 400: `the name contains a control character (U+202E at position 4)`. |
| `printf 'const x = "a\0b";\n' > client/src/oops.ts && pnpm chars` (then `rm client/src/oops.ts`) | Exit 1, naming `client/src/oops.ts:1:13  U+0000`. Your editor shows nothing wrong. |
| Press SPIN, then press the ring while the reels turn | Nothing: the ring is dark from the press until the reels land. Hold for autoplay: dark while it runs. |
| Stop the platform with the panel closed, then press the ring | The CONNECTION LOST overlay takes the press; the panel does not open. |
| In `TopBarModel.ts`, make `profileEnabled` return only `this.#screenAllowsProfile` | With the platform stopped, `topBar.controller.profile()` opens the panel BEHIND the overlay. |
| In `core/layout.ts`, change `profileRow`'s `130 +` to `600 +` | The page refuses to load: `the profile panel's 'stats' (…) leaves the body`. |
| In `core/layout.ts`, set the avatar slot to 64 × 64, then load `/?debug=layout` | `STALE ASSET — avatar: reserved 64×64, but 'topbar.avatar.default' is 56×56`. |
| In `psql`: `update players set name = E'X\x01' where id = '<your id>';` | Refused: `players_name_shape`. |

The `curl` for the second row:

```bash
curl -s -X POST localhost:4000/player/name -H 'content-type: application/json' -H 'x-session-id: <session>' -d '{"schemaVersion":1,"name":"abc\u202Edef"}'
```

Stop everything:

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

---

## NOT DONE HERE

- No avatar chooser (debt 95). No panel or button art (debt 96). No stats, achievements, settings or
  history: their regions are held, empty.
- No uniqueness and no profanity list for names (the brief).
- No step 32. No phase 2.
- No ARCHITECTURE edit (debt 100).
