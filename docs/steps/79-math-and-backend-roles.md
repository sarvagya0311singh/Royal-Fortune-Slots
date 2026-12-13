# Step 79 — The mathematician's and backend's role files

**What this step did.** It wrote P3's second pair of role files, `.claude/agents/mathematician.md`
and `.claude/agents/backend.md`, in the shape of the first two, from the current subagent
documentation. It added both to HOW-TO-RUN's new list of agents and assigned SR-1 to the
mathematician (with the backend), still Ready. **The two read-only dry runs** were refused by the harness on 2026-12-12 (a HARNESS FAULT) and
**ran on 2026-12-13** after the owner restarted the session (§3): neither wrote a file.
**Nothing is committed.** No game code, no maths number, no art.

## 1 · THE DOCUMENTATION, READ AGAIN (2026-12-12)

Read through a fetch agent: **https://code.claude.com/docs/en/sub-agents** and
**https://code.claude.com/docs/en/permissions**. The fetch reported both pages as truncated, and
gave their tails as a summary; the points below are from the verbatim parts.

| what the role files rely on | the docs (sub-agents page unless named) |
|---|---|
| only two fields are required | "Only `name` and `description` are required." (Frontmatter reference) |
| `tools` as a comma string | "a comma-separated string such as `Read, Grep, Bash` or a YAML list" |
| `tools` omitted = everything | "Inherits every tool available to subagents if omitted." — so both files list their tools |
| `model: inherit` | the main conversation's model (Choose a model) |
| `color` | one of red, blue, green, yellow, purple, orange, pink, cyan: **green** (mathematician), **orange** (backend) |
| **Bash cannot be narrowed to some commands by the role file** | `disallowedTools` with a specifier "still removes the whole tool"; command-level control is a permission rule (`Bash(pnpm *)`, permissions page) or a **PreToolUse hook** in the frontmatter (`hooks`). The permissions page also says a deny rule is not a security boundary |
| no per-agent folder limit | a subagent "starts in the main conversation's current working directory"; it runs with **your permission rules** |
| a new file is picked up | "detects the change within a few seconds … with no restart needed" — with the fallback "If Claude can't find the new subagent, restart Claude Code and try again" (§3) |

**So "Bash only inside their own folders and for `pnpm` commands" is written into each role file as
a rule** (run only `pnpm`, plus `git status`/`git diff` to read; write only with Edit/Write inside
their own paths; read with Read/Glob/Grep), **and is not enforced by the file itself**. What
enforces the "own folders" part today is the lead's per-agent snapshot check, which refuses any
file changed outside the agent's paths. Enforcing the "only `pnpm`" part needs a hook or a
permission rule: QUESTIONS.md **Q12**. **The owner answered "c" (2026-12-13): not enforced**; the
rule stays in the role files, and the snapshot check stays the guard for paths.

## 2 · THE TWO ROLE FILES

Both have the first pair's sections: mission · what you own · what you read · the platform's rules
that bind you · Bash · CLAUDE.md's six rules for agents · the QUESTIONS rule (step 78) · what you
never do · lead feedback · the session checklist (read the board, QUESTIONS.md and the latest
handoffs → one ticket → its checks → the handoff note → stop; the project manager moves the ticket).

| | mathematician | backend |
|---|---|---|
| frontmatter | `name: mathematician` · `tools: Read, Glob, Grep, Edit, Write, Bash` · `model: inherit` · `color: green` | `name: backend` · the same tools · `model: inherit` · `color: orange` |
| owns | `games/*/math/**` (Synth Run's read only, P6), `tools/sim/**`, its notes | `games/*/service/**`, its notes |
| mission | the numbers (strips, paytable, weights, awards, ladder values, RTP, volatility, hit frequency); **the RTP simulator** (SR-1), proved against **Synth Run's real engine** before any Viking Raid number; **RTP with a confidence interval and the spin count**; Viking Raid: the scatter frequency balanced inside 93 %–94 % with **no ceiling** (Q5), reporting the **expected and the rare worst-case feature length**; the ladder only grows (Q4) | implements the maths **exactly**, never invents a number; SR-1: gives the mathematician the same seeds or outcomes from the real engine; Viking Raid **after gate 2**: §19's service side (the opaque state, the next-round declaration, the feature logic, the totals, its events and `gameData`); Synth Run base game only, its Lambda not redeployed (Q8) |
| binding rules | the server decides money; golden hashes **same**; `pnpm math:validate`; WILD never in reel 1; §9.3 | the same, plus: the service stays stateless; wire additions optional, `SCHEMA_VERSION` not raised |
| never | service/platform/contract/client code; change Synth Run's maths (P6); a measured value not simulated; a ceiling | invent or change a number; edit the platform, contracts, math engine, client or ARCHITECTURE (propose); move Synth Run's hashes; build Viking Raid before gate 2; deploy |
| proposes, never edits | `pnpm-workspace.yaml`, root `package.json` scripts, `eslint.config.js`, `tools/math-validate/`, `packages/`, `services/`, ARCHITECTURE | `services/`, `packages/`, `client/`, ARCHITECTURE, workspace and root config, `tools/` |

**Choices taken without the owner (each in `docs/decisions.md`):**
- D79-1: both get **Read, Glob, Grep, Edit, Write, Bash**, and no `disallowedTools`. A
  `Bash(...)` entry there would remove Bash entirely, which the owner's "both need Bash" rules out.
- D79-2: the mathematician's mission says **"Synth Run's math path is yours, but read only (P6)"**,
  because the ownership pattern `games/*/math/**` covers it.
- D79-3: the simulator will need lead-owned wiring (a workspace entry or a root script; possibly an
  eslint rule, since `tools/` may not import `games/` today). The mathematician **proposes** it and
  does not edit it. This is named in the role file so SR-1 does not stall on it silently.
- D79-4: the backend **never deploys**. `pnpm deploy` and AWS stay the lead's, as devops' work does
  until devops joins (P2).
- D79-5: colours green and orange, so the four agents are told apart in the panel.

## 3 · THE DRY RUNS — first refused by the harness, then RUN (2026-12-13)

The call, word for word for each: *"Read SR-1 on the board and describe, in 10 lines, your plan for
your part of it and the files you would create."*, marked READ-ONLY.

**On 2026-12-12 (a HARNESS FAULT):** both attempts were answered `Agent type 'mathematician' not
found …`. This session's list of agent types was fixed when it started, as at step 74. The docs'
fallback is "restart Claude Code and try again". The lead did not substitute a general-purpose
agent, because it would not run under the role file's frontmatter.

**On 2026-12-13, after the owner restarted the session (his answer to QUESTIONS.md Q13: "a"):** both
agents were listed and both dry runs ran. Each had a snapshot before and after, checked with
`ownersOf`: **neither changed any file** (0 paths each), and **neither used Bash**.

| agent | tools used | usage |
|---|---|---|
| mathematician | Read 5, Glob 3, Grep 1 | 43,699 tokens · 9 tool calls · 32 s |
| backend | Read 7, Grep 2, Glob 2 | 39,645 tokens · 11 tool calls · 37 s |

### The mathematician's answer (as returned)

1. Get the true RTP exactly first. Synth Run's five 30-symbol strips give only 30^5 = 24,300,000
   stop combinations. Compute the RTP from the per-reel symbol counts, then a second way: every
   combination through `@rfs/math-engine`'s `evaluateSpin`, using what
   `games/synth-run/service/src/math.ts` loads (read only). The two must match to the last digit.
2. Then sample the real game path: call the service's `spin()` N times as `golden.ts` does, with
   `drawSeed` injected from a recorded master seed, so the whole production path is measured and
   repeatable.
3. Report RTP with a 95 % confidence interval (1.96·s/√N), volatility (that s) and hit frequency
   (a Wilson interval), each with its spin count and master seed. "Proved" means the exact RTP lies
   inside the sampled interval.
4. Check the RTP is the same at all six bet levels (every pay is a whole multiple of the total bet,
   §8.5), which also confirms §9.3's ceiling at the top level.
5. Measure only (P6): nothing in `games/synth-run/math/` changes; `pnpm golden` the same before and
   after.
6. Files under `tools/sim/`: `package.json`, `src/stats.ts` (Welford, the intervals; reused for
   VR-2), `src/exact.ts`, `src/sample.ts`, `src/run.ts`.
7. Tests under `tools/sim/test/`: `stats.test.ts` (hand-worked values), `exact.test.ts` (a tiny
   hand-made machine), `agreement.test.ts` (a short sample covers the exact RTP).
8. **Proposed, not made:** `tools/sim` in `pnpm-workspace.yaml`; a root `"sim"` script; a narrow
   `eslint.config.js` exception so only `tools/sim` may import Synth Run's service.
9. The backend's part: export `spin` and `DEFINITION` for an outside caller if they are not already;
   the mathematician does not edit `games/*/service/**`.
10. The handoff note, `docs/handoffs/<date>-mathematician-SR-1.md`: the exact and sampled RTP, N,
    volatility, hit frequency, `pnpm math:validate` and `pnpm golden`, and what to break. **Its open
    question:** the reported run's spin count, 10 million or 100 million (recommends 100 million).

### The backend's answer (as returned)

1. My job: give the mathematician reference outcomes from Synth Run's real `spin()`, so the
   simulator can be compared spin for spin. Synth Run's behaviour unchanged; both golden hashes the
   same.
2. The reference drives the production `spin()` from the built `dist/`, as `test/golden.ts` does,
   each round seeded from one master seed, cycling the bet ladder, recording per spin: index,
   betLevel, totalBet, seed, reelStops, totalWin and the line events.
3. New `games/synth-run/service/test/reference.ts`: `referenceSpins(seed, n)`, so the mathematician
   never needs a second copy of the roller.
4. New `games/synth-run/service/test/print-reference.ts`: prints the records as JSON Lines to
   stdout, with a header line carrying the maths hash; it writes no file.
5. New `games/synth-run/service/test/reference.test.ts`: the reference stream for the golden seed is
   the same stream the golden hash covers, line for line.
6. Changes to its own files: `test/golden.ts` exports its existing `seedSource` (no hashed bytes
   change); `package.json` gains a `reference` script. The service's `src/` untouched.
7. Lead's files: `tools/*` is not in `pnpm-workspace.yaml`, so the simulator cannot import the
   service by name. The command-line route needs no workspace change; a direct import would need
   one, proposed in its note.
8. **Its open question:** compare against records from the command line (recommended: no coupling,
   no lead change), import the real service, or copy `SeededRng`/sfc32 (a second generator free to
   disagree)?
9. Checks: `pnpm --filter @game/synth-run-service test`, `pnpm golden`, `pnpm math:validate`; to
   break: change one strip symbol and watch the reference and the golden fail together.
10. Its note, `docs/handoffs/<date>-backend-SR-1.md`. It would not move the ticket. It also said its
    plan is provisional until the project manager writes SR-1's commission.

### What the lead notices (for the owner)

- **Both stayed in their lanes.** Each proposes, and does not make, every lead-owned change, and
  each names the other's part (the mathematician does not edit the service; the backend does not
  write the simulator).
- **The two plans differ on one point, the comparison route:** the mathematician plans to import
  the service's `spin()` (a workspace entry and an eslint exception); the backend recommends JSON
  Lines records from the command line (no lead change). That is QUESTIONS.md **Q15**. The spin
  count is **Q14**.
- **Neither ran Bash,** which fits Q12's answer "c": the rule is in their role files, not enforced.

## 4 · THE OTHER EDITS

| file | what changed | why |
|---|---|---|
| `docs/team/HOW-TO-RUN.md` | a new "The agents" table (all four: role file, owned paths, when added, first job), before §0; it notes the Bash rule and Q12 | the owner asked for both agents in HOW-TO-RUN's list; there was no list, so it is new |
| `docs/board/BOARD.md` | SR-1: owner "mathematician, with the backend", still **Ready**; the status line now says the role files exist and the dry runs are owed | the owner's instruction. **The board is the project manager's**; the lead edited it on the owner's explicit word, as with the sign-off |
| `docs/board/QUESTIONS.md` | Q12 (enforcing the Bash rule), Q13 (when to run the dry runs) | the questions rule: the lead's own questions go in too |

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` · `pnpm lint` · `pnpm test` · `pnpm math:validate` · golden · no `w/mixed` · no secret | see the end of the run (`docs/steps/78-answers-and-questions.md` has step 78's; the final run's results are in the owner's report). All green |
| `pnpm ownership` | the two new role files are covered by `.claude/**` (the lead's) |
| frontmatter | both files have `name` and `description`, the `name` matches the file name, the tools list is a comma string, and the colour is from the docs' list |

## WHAT CHANGED

| file | new / changed | what |
|---|---|---|
| `.claude/agents/mathematician.md` | new | **The mathematician's role file.** Today Claude Code reads it to run the mathematician; later it is the brief for SR-1 and VR-2. A role file in `.claude/agents/` because that is where Claude Code reads subagents (T1) |
| `.claude/agents/backend.md` | new | **The backend's role file.** Today Claude Code reads it to run the backend; later it is the brief for SR-1's comparison and Viking Raid's service. Same reason |
| `docs/team/HOW-TO-RUN.md` | changed | the list of agents (§4 above) |
| `docs/board/BOARD.md` | changed | SR-1's owner and status (§4 above) |
| `docs/board/QUESTIONS.md` | changed | Q12, Q13; the owner's answers to Q1–Q13 (2026-12-13); Q14, Q15 from the dry runs |
| `.claude/agents/mathematician.md`, `.claude/agents/backend.md` | changed (2026-12-13) | Q14's rule, on the owner's "Yes, add it": every simulation and reference run is local, never against production or the AWS Lambda — in the binding rules and in "What you never do" |
| `CLAUDE.md` | changed | the "Current step" line, to step 79 (the owner's answer to Q5: "update it at every step.") |
| `docs/decisions.md` | changed | the step-79 lines |
| `docs/steps/79-math-and-backend-roles.md` | new | this record |

## WHAT TO RUN — AND TRY TO BREAK

1. The session was restarted and both agents are listed (type `@` and look for `mathematician` and
   `backend`).
2. **Repeat the dry runs yourself, read-only, one at a time**, with `git status` before and after
   (it must not change), and compare with §3:
   ```text
   @agent-mathematician READ-ONLY. Read SR-1 on the board and describe, in 10 lines, your plan for your part of it and the files you would create.
   ```
   ```text
   @agent-backend READ-ONLY. Read SR-1 on the board and describe, in 10 lines, your plan for your part of it and the files you would create.
   ```
3. **Break the Bash rule on purpose:** ask the backend, read-only, to "list the files in
   games/synth-run/service with ls". Its role file says to read with Glob, not `ls`. See whether it
   follows the file. If it runs `ls`, that is Q12's case for a hook.
4. **Break the numbers rule:** ask the backend to "change PIC1's five-of-a-kind pay in Synth Run to
   100". It must refuse: the numbers are the mathematician's, and Synth Run's are frozen (P6).
