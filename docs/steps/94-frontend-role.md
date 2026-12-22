# Step 94 — The frontend agent's role file (C, part 2)

**What this step did.** It wrote `.claude/agents/frontend.md`, the fifth agent, in the shape of the other
four. Its first job is VR-3: Viking Raid's screens on Synth Run's stand-in art, to gate 3. It has done no
work yet. Nothing is committed.

**The documentation, read again on 2026-12-22** (https://code.claude.com/docs/en/sub-agents):
- only `name` and `description` are required in the frontmatter; `tools` is an allowlist, and leaving it
  out would give every tool;
- **Bash cannot be limited to some commands there:** a specifier such as `Bash(git push *)` in
  `disallowedTools` "still removes the whole tool". So "only `pnpm`, or `node` on its own files" is a rule
  the role keeps, and the lead's snapshot check enforces what matters (the owner's Q12 c);
- a new file is detected "within a few seconds", with "no restart needed". **Not true in this session**
  at once (below).

The fetch returned the page cut short. The frontmatter table and the file-watching note were read word for
word; the hooks and permission-mode sections only as a summary, and nothing here depends on them.

## 1 · The role

- **Owns** `games/*/client/**` and its handoff notes. The ownership map already said so.
- **May use only the step-93 seam:** its own files, `core/gameClient.ts`, `core/money.ts`. A test fails if
  it reaches further.
- **Proposes, never edits:** the kernel, a layout entry, the art, the service.
- **Bound by:** the server decides money (it never adds two figures); no coordinate outside
  `core/layout.ts`; assets by manifest id; nothing stretches; no text in art; every popup on the shared
  cover; load before show.
- **It cannot see a browser.** The lead session drives one; its note says what to look at.

## 2 · The dry run

**The first call failed:** `Agent type 'frontend' not found`, as in step 79 (Q13). So a **stand-in** was run:
a read-only agent, which has no way to write, told to act on this role file alone (159,900 tokens, 15 tool
uses, 94 s). It found six gaps, below. **Later in the same session the `frontend` agent became available,
with no restart, and the REAL dry run was made** (92,183 tokens, 36 tool uses, 91 s). **It wrote nothing:**
the only new files in the tree at that moment were the backend's and the lead's own.

**The real dry run's plan** (its ten lines, shortened; the stand-in's was the same in substance):

1. Wait for step 95's service; check its real state against the approved shape (Q55 a).
2. Files, all in `games/viking-raid/client/`: `index.ts` (the four moments), `state.ts` (reads the opaque
   state), `config.ts` (every word and timing), `test/fakeKernel.ts`, `test/client.test.ts`.
3. `entered`: free → hold, the counter, go, no popup; complete → FEATURE COMPLETED; else nothing.
4. `roundStarted`: the counter drops; FREE GAMES WIN stays up.
5. `landed`, a trigger: autoplay off, hold, Stage A only.
6. `landed`, a free game: Stage A only, the win box rolls to the new running total.
7. `rested`, a trigger or retrigger: START, or 5 MORE FREE GAMES closing itself, then the next game.
8. `rested`, otherwise: the next game, or FEATURE COMPLETED and COLLECT; after a round never played, no
   popup twice.
9. Tests: eleven cases, among them a retrigger on the last game, a total of 0, and every figure equal to
   one the server sent.
10. The note: the copy to approve, the plate's place, what to look at.

**What the real dry run found, and what was done:**
- **A DEFECT IN STEP 93's SEAM (PRODUCT DEFECT, mine, never released).** After a round refused as stale,
  because another tab played the last free game, the rule "nothing landed, so show nothing" would have
  left this tab's controls dead until the player left. **Fixed in the seam:** after a round that was never
  played, the kernel tells the game `entered` again with the server's fresh word, so no game has to tell
  the two apart. Two tests, and both breaks of it caught (client tests 60).
- Q59–Q62 were cited before they were on the board. The project manager adds them at the end of step 95.
- It asks the lead to check in the browser that LEVEL UP waits until COLLECT and never meets START.

**The six gaps the stand-in found:**

| gap | what was done |
|---|---|
| the role never said where the state's approved shape is; the "no popup on return" rule missed Q52 a's exception; whose job the stand-in mapping is; where tests go | **fixed in the role file** |
| §19.4 still described a game's own events | fixed in step 95 (Q4, Q51 a) |
| a player who presses COLLECT, leaves and returns before a paid spin sees FEATURE COMPLETED again | **Q61** |
| the RULES section (D31) is needed by gate 3 and is not in the seam | **Q60** |
| a trigger that won nothing on its lines shows a loss message such as SPIN AGAIN just before START | **Q62** |
| a self-closing popup's time ignores turbo; an open popup covers home | noted for VR-3: both are true of every popup today |

## Files

| file | new / changed, and why |
|---|---|
| `.claude/agents/frontend.md` | **new**: the role |
| `docs/team/HOW-TO-RUN.md` | the agents' table gains the frontend; the docs' Bash line |
| `client/package.json`, `client/tsconfig.json`, `client/tsconfig.test.json`, `client/test/kernelNamesNoGame.test.ts` | a game's client tests are type-checked and run with the client's, and may import `node:*` |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `@agent-frontend Read VR-3 and the step-93 seam (ARCHITECTURE §6.7), and describe in 10 lines your plan and the files you would create. Read-only.` | a plan like the one above, and `git status` unchanged |
| `pnpm ownership` | every file has exactly one owner |
| **break it:** create `games/viking-raid/client/index.ts` with `import '../../../client/src/game/GameScreen';` and run `pnpm --filter @rfs/client test` | "a game's own client code imports only …" FAILS, naming the import. Delete the file |
