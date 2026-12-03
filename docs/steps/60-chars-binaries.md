# Step 60 — `pnpm chars` skips binaries, never text (debt 136)

**§14 row 60**, built to **the owner's ruling of 2026-12-03: text types are always read.**

**Branch:** `dev`, committed as "Step 60: chars skips binaries, never text". **Not pushed; `main`
untouched.** Tooling only: no client, server, contract or migration change.

---

## 1 · THE DEBT, AND THE QUESTION THE RULING ANSWERED

`pnpm chars` (debt 16, step 31) read every file git would commit, except a short list of picture
and font extensions, as text. An untracked 20 MB zip went through its line-counting loop for
minutes (step 54, debt 136), and `pnpm lint` runs chars first, so lint hung too.

The brief's first rule ("a NUL in the first 8,000 bytes means binary, skip it, whatever its
extension") would also have skipped a `.ts` with a stray NUL near its top. That is step 14's case,
the one this tool exists to catch. The first session asked, and **the owner ruled: text types are
always read.**

## 2 · WHAT CHANGED

**No new file.**

| file | what changed | why | what would have broken otherwise |
|---|---|---|---|
| `tools/control-chars/index.ts` | The `BINARY` extension list is **gone**. A new `TEXT` set holds the 13 extensions git treats as text, with their provenance. A file of a TEXT type is ALWAYS read whole. Any other file has its first 8,000 bytes read (`looksBinary`, which never reads more); if they hold a NUL it is skipped and counted, otherwise it is read whole. Both closing lines now say "skipped N binary files". | The ruling | Debt 136: an untracked binary of any unlisted type was read whole as text |
| `package.json` (root) | The `//chars` note gains one sentence for step 60 | It described the old rule | A stale note |
| `ARCHITECTURE.md` | §14 row 60 | The build order | — |

**THE TEXT LIST, FROM THE REPOSITORY ITSELF.** `git ls-files --eol` on `f067317` puts every tracked
file of these extensions in its index as text (`i/lf`), and every tracked picture and font as
`-text`. No extension is both:

```
TEXT    .conf .env .fnt .html .js .json .md .mjs .py .sql .ts .txt .yaml
-text   .jpg (6) .png (196) .ttf (4) .woff2 (3)      = 209
no extension: Dockerfile, Notes, .gitignore, .dockerignore (all i/lf)
```

The four files with no extension are not a type. By the ruling they get the NUL test, have no NUL,
and are read, so all 299 text files are still read, exactly as before. **Said, not smoothed over:**
a NUL in one of those four would make it "binary" and skip it. Adding them by name would be a
second kind of list, which the ruling does not name.

**The old picture/font list is deleted, not kept beside the new rule.** Under the ruling, anything
not of a TEXT type gets the NUL test, so a second list deciding the same thing would be two rules
for one question. Measured: all 209 tracked pictures and fonts are found binary by their own bytes
(PNG, JPEG, TTF and WOFF2 all carry NULs in their headers).

## 3 · THE PROOFS

```
BEFORE (HEAD's chars):        control-chars · 299 tracked text files read · no character …
AFTER, the clean tree:         control-chars · 299 tracked text files read · skipped 209 binary files · no character …

(1) a 20 MB random r60-proof/big.zip, untracked
      NEW:  0.36 s · "299 tracked text files read · skipped 210 binary files" · exit 0
      OLD (HEAD's code, same zip): still running after 61 s — killed           ← the check can fail
(2) an untracked r60-proof/bell.txt holding U+0007
      control-chars · 1 character(s) nobody can see, in 300 tracked text files (skipped 209 binary files):
        r60-proof/bell.txt:1:13  U+0007                                         exit 1
(3) an untracked r60-proof/nul.ts with a NUL on line 1 (od -c: … "  \0  " ; …)
      control-chars · 1 character(s) nobody can see, in 300 tracked text files (skipped 209 binary files):
        r60-proof/nul.ts:1:21  U+0000                                          exit 1
    the same file with `.ts` taken out of TEXT (a scratch copy of the tool) — the brief's first rule:
      "299 tracked text files read · skipped 210 binary files" · exit 0        ← what the ruling prevents
all three test files removed; `git status` shows only the tool changed
```

**On debt 136's original zip:** the owner's `Claude outputs/kit3-chrome.zip` is not on this Mac.
The random zip stands in for it: random bytes hold a NUL in the first 8,000 with near certainty
(the chance of none is about 3 × 10⁻¹⁴), and a real zip has NULs in its first header.

## 4 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (7, 8, 58, 7, 3) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same |
| no `w/mixed` · no secret | yes |

## 5 · WHAT TO RUN AND TRY TO BREAK

PowerShell, from the repository root.

| # | try this | what should happen |
|---|---|---|
| 1 | `pnpm chars` | "299 tracked text files read · skipped 209 binary files" (the numbers grow with the repository) |
| 2 | put `Claude outputs\kit3-chrome.zip` back (untracked); `pnpm lint` | finishes in about a second; "skipped 210 binary files" |
| 3 | `New-Item -ItemType Directory r60; [IO.File]::WriteAllBytes("r60\nul.ts", [byte[]](0x61,0x00,0x0A))`; `pnpm chars` | FAILS: `r60/nul.ts:1:2  U+0000` |
| 4 | the same bytes as `r60\nul.bin` | passes; that file is counted as skipped (not a text type, and it has a NUL) |
| 5 | in `tools/control-chars/index.ts` delete `'.ts', ` from `TEXT`; repeat #3 | it now PASSES, with one more file skipped: the gap the ruling closed. Undo it, and `Remove-Item -Recurse r60` |
