# How the owner runs an agent

Short and exact (step 74, T8). The agents are **Claude Code subagents**: role files in
`.claude/agents/<name>.md`, called **one job at a time** from a lead session you watch. They are
not Claude Code's experimental "agent teams" (T1). Documentation read on 2026-12-11:
**https://code.claude.com/docs/en/sub-agents** ("the docs" below) and
**https://code.claude.com/docs/en/cli-reference**.

## 0 · Before you call one

- Open Claude Code in this repository, on `dev`, with a clean tree (`git status`). The agent's work
  will then be exactly what `git status` shows afterwards.
- Keep the session in the **default** permission mode (it asks before edits), not auto or bypass.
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
2. Check the note against the truth: `git status` must list exactly the files the note lists.
3. Run the gate yourself: **`pnpm gate <agent>`**. For the product manager this is required: it has
   no shell, so it cannot run its own gate. A FAIL names every file outside the agent's paths.
4. Answer its open questions. They are yours to decide. Never let an agent's guess stand.

## 5 · Sign off a gate

The four gates (T6): **1** GDD sign-off · **2** maths freeze · **3** playable build · **4** release.

- **Sign off:** in the ticket on `docs/board/BOARD.md`, replace the `Sign-off: —` line with
  `Sign-off: gate <n> signed off by the owner, <YYYY-MM-DD>: <your words>`. This line is the only
  thing you write on the board once the project manager has run. Then commit the agent's work and
  your sign-off on `dev`, one commit (`pnpm gate lead` must pass, and so must `pnpm lint`). On its
  next run, the project manager moves the ticket to **Done**.
- **Reject:** write `Rejected by the owner, <YYYY-MM-DD>: <your notes>` instead. The project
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
- So: call one, let it finish its one ticket, read its note, review, sign off or reject, commit.
  Only then call the next.
