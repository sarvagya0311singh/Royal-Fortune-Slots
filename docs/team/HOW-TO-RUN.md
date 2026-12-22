# How the owner runs an agent

Short and exact (step 74, T8). The agents are **Claude Code subagents**: role files in
`.claude/agents/<name>.md`, called **one job at a time** from a lead session you watch. They are
not Claude Code's experimental "agent teams" (T1). Documentation read on 2026-12-11:
**https://code.claude.com/docs/en/sub-agents** ("the docs" below) and
**https://code.claude.com/docs/en/cli-reference**.

## The agents (role files in `.claude/agents/`)

| agent | role file | owns (`docs/team/ownership.json`) | added | its first job |
|---|---|---|---|---|
| **project-manager** | `project-manager.md` | `docs/board/**`, `docs/handoffs/TEMPLATE.md`, its notes | step 74 (P3 pair a) | VR-1's commission |
| **product-manager** | `product-manager.md` | `docs/gdd/**`, its notes | step 74 (P3 pair a) | VR-1, Viking Raid's GDD (gate 1, Done) |
| **mathematician** | `mathematician.md` | `games/*/math/**`, `tools/sim/**`, its notes | step 79 (P3 pair b) | SR-1, the RTP simulator against Synth Run's real engine |
| **backend** | `backend.md` | `games/*/service/**`, its notes | step 79 (P3 pair b) | SR-1, with the mathematician |
| **frontend** | `frontend.md` | `games/*/client/**`, its notes | step 94 (P3 pair c) | VR-3, Viking Raid's screens on Synth Run's stand-in art (gate 3) |

Every other path is the lead's (the owner's). The mathematician, the backend and the frontend have
Bash, for `pnpm` commands on their own work only (their role files say so). The docs, read again on
2026-12-22: a specifier such as `Bash(git push *)` in `disallowedTools` "still removes the whole tool". It is NOT enforced by a hook or a permission rule (the owner's answer to
QUESTIONS.md Q12, "c"); the snapshot check (§0) refuses any file written outside an agent's paths.

## 0 · Before you call one

- Open Claude Code in this repository, on `dev`. **Subagents never commit; the lead session
  commits each finished step; pushes and releases only on the owner's word** (CLAUDE.md, 2026-12-22).
  Until its step is finished, the tree may hold other uncommitted work. **Before each call** the
  lead session saves `git status --porcelain=v1 -uall` and a sha256 of every changed or untracked
  file; **after it**, every path that is new or changed is that agent's, and each is looked up with
  `tools/team-gate/ownership.ts`'s `ownersOf`. Any path not the agent's is reported and not kept.
  **That snapshot check is the agent's gate result** (the owner's ruling, step 78), recorded on the
  ticket.
- **The owner runs the lead session in AUTO mode (his choice, 2026-12-22). Subagents are checked by the
  same auto-mode classifier. His user settings make git push, git merge and the Lambda deploy always
  ask him.** (Until 2026-12-22 the rule here was the default permission mode, not auto or bypass.)
  Per the docs, a subagent with no `permissionMode` "inherits the main conversation's permission
  mode", and in bypass, accept-edits or auto mode it runs in that mode too. Neither of our role
  files sets one, so whatever you allow the lead session, you allow the agent.
- Look at the board, `docs/board/BOARD.md`: which ticket is in **Ready** (or **Rework**, which comes
  first), and whose it is.

## 1 · Call it

Name the agent and the one ticket, in plain words. The docs: "For natural language, there's no
special syntax. Name the subagent and Claude typically delegates." To make sure, @-mention it:
"Type `@` and pick the subagent from the typeahead", or type `@agent-<name>` yourself.

```text
@agent-project-manager Read the board and report the next ticket and who owns it. Read-only.
```

```text
@agent-product-manager Do VR-1 on the board: Viking Raid's GDD. One ticket, then your handoff note.
```

One agent, one ticket, per call. Never "do the next few". A new file in `.claude/agents/` is picked
up without a restart: the docs say Claude Code "detects the change within a few seconds and the
next delegation uses the updated definition, with no restart needed".

## 2 · Watch it

- The docs: "With nothing configured, a subagent other than `web-fetch` that Claude spawns from
  your main conversation starts in the background", and has a row in "the subagent panel below the
  prompt input".
- **Its transcript:** run `/tasks`, select the subagent and press `Enter`. Every file it reads and
  every edit it asks for is there. (After it finishes, it stays listed for 30 seconds; later, open
  the "Earlier in this session" row in `/tasks`.)
- **Permission prompts** name the agent asking. Read each edit before you allow it: an edit outside
  the agent's paths is a broken rule, and you can refuse it. The docs: "press Esc to deny that one
  tool call without stopping the subagent."
- In the desktop app's Code tab the same agent appears in the conversation as a running task. If
  you cannot see it, ask the lead session for its status: per the docs, while it runs Claude
  "reports that the subagent is still running".

## 3 · Stop it

- **Select its row** (in the panel or `/tasks`) and press **`x`**. The docs' table for running
  forks gives `x` as "Stop the selected fork if it's running, or dismiss its row". (This line came
  from the docs' later section, which was read only as a summary; check it the first time.)
- `Esc` on a permission prompt denies **one** tool call; it does not stop the agent. `Ctrl+B` moves
  a waiting agent to the background; it does not stop it either.
- A stopped agent wrote no handoff note, so **its session is not done**. Throw its changes away
  (`git status`, then restore them) or give the same ticket to a fresh call.

## 4 · Read its handoff

1. Open `docs/handoffs/<YYYY-MM-DD>-<agent>-<ticket>.md`. Its sections are fixed by
   `docs/handoffs/TEMPLATE.md`: what was done, files changed (each explained), the gate, open
   questions for you, what the next agent needs, proposed changes to lead-owned files.
2. Check the note against the truth: the snapshot check (§0) must find exactly the files the note
   lists.
3. **The gate result is the lead session's snapshot check (§0)** while several sessions' work is
   uncommitted (step 78). `pnpm gate <agent>` still works on a tree holding only that agent's work;
   on a shared tree it also names the other sessions' files, so it cannot judge one agent alone.
4. Its open questions go into `docs/board/QUESTIONS.md` (§7). They are yours to decide. Never let
   an agent's guess stand.

## 5 · Sign off a gate

The four gates (T6): **1** GDD sign-off · **2** maths freeze · **3** playable build · **4** release.

- **Sign off (amended at step 78, the owner's ruling; it amends T6):** you SAY so, and **the lead
  session writes the line** in the ticket on `docs/board/BOARD.md`, replacing `Sign-off: —` with
  `Sign-off: gate <n> signed off by the owner, <YYYY-MM-DD> — <your words>`, and moves the ticket to
  **Done**. The sign-off line, and that move, are the only things on the board anyone but the
  project manager writes. Until step 76 the line was in your own hand, and the project manager
  refused (correctly, under the old T6) a line passed on by a session.
- **Commits (the owner's rule, 2026-12-22, CLAUDE.md):** subagents never commit; the lead session
  commits each finished step, only after its checks are all green; pushes and releases only on the
  owner's word. (From step 76 until then: "Commit only when you say so".)
- **Reject:** say so, and the lead session writes `Rejected by the owner, <YYYY-MM-DD>: <your notes>`
  instead. The project
  manager moves it to **Rework**, and Rework is done before any new work.
- A ticket never reaches Done without your written line.

## 6 · Tokens: one agent, one ticket, then review

- Each subagent "sends its own requests, which count toward the same usage limits as your main
  conversation" (the docs). Two agents at once cost twice and give you two things to review.
- Both role files say `model: inherit`: the agent runs on the lead session's model. The docs: "By
  default, a subagent you define runs on the same model as the conversation that starts it."
  Writing `inherit` also means a `CLAUDE_CODE_SUBAGENT_MODEL` environment variable cannot change it
  quietly. That variable comes after the `model` field in the docs' order.
- A subagent "starts without your conversation history". Whatever it must know has to be in the
  files (the board, the handoffs, the brief), not in what you said earlier in the chat.
- So: call one, let it finish its one ticket, read its note, review, sign off or reject; the lead
  session commits.
  Only then call the next.

## 7 · Questions: one table, answered at the end of every run (the owner's rule, step 78)

`docs/board/QUESTIONS.md` (the project manager's) holds every question for you, open and answered.

1. Every agent writes its questions in its handoff note under "Open questions for the owner", each
   with options and a recommendation.
2. The project manager copies every new question into `docs/board/QUESTIONS.md` at the end of its
   session.
3. **At the end of every run, the lead session prints EVERY Open question** (id, question, options,
   recommendation) and asks you to answer them all, in the same session.
4. The lead session writes your answers **verbatim** into the table (status Answered, the date),
   adds the `docs/decisions.md` lines, and the owning agent applies them in its next session.
5. No agent waits silently on an open question: it writes it down and carries on with what is clear.
