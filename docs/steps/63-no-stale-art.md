# Step 63 — Debt 139: the browser must not mix an old sheet with a new manifest

**§14 row 63**, added by the owner to run 62–63, built to **his ruling (2026-12-04): every response
the client's nginx serves carries `Cache-Control: no-cache`** (the browser may keep a copy but must
revalidate; ETag / Last-Modified answer 304 when unchanged). **Content-hashed file names are NOT this
step**; they are recorded below as a later option.

**Branch:** `dev`, committed as "Step 63: no stale art (debt 139)". **Not pushed; `main` untouched.**
One file of the product changed: `client/nginx.conf`.

---

## 1 · THE PROBLEM (from `docs/releases/2026-12-03-2.md` §7)

The live client sent `ETag` and `Last-Modified` and **no `Cache-Control` and no `Expires`**. A response
like that may be cached HEURISTICALLY (RFC 9111 §4.2.2) — browsers commonly keep it for 10 % of its
age without asking. The sheets and manifests keep their NAMES across releases while their CONTENTS
change, and each file is its own cache entry with its own lifetime, so a returning browser could take
a NEW manifest (new frame rectangles) and an OLD `shell.png` and cut the wrong pieces out of it.

## 2 · THE CHANGE

`client/nginx.conf`, at SERVER level:

```nginx
add_header Cache-Control "no-cache" always;
```

- **Every location gets it.** nginx copies a server-level `add_header` into a location only if that
  location has NO `add_header` of its own. None of the three (`/games/`, the `.fnt` rule, `/`) has
  one, so all three send it. The trap is written beside the line: a location that ever gains its
  own `add_header` must repeat it. (Proved below: it does go missing.)
- **`always`** sends it on every status, 404 included, so a "no such game" is not cached either.
- **Unchanged files still cost almost nothing**: nginx already sends `ETag` and `Last-Modified`, and
  answers a revalidation `304 Not Modified` with no body.
- **The dev server is NOT affected.** Vite never reads `nginx.conf` (only the Dockerfile's `client`
  stage copies it). Vite's own middleware already sends `Cache-Control: no-store` for the game packs
  in development (`client/vite.config.ts`, "No caching in dev"); this step does not touch it.

## 3 · THE PROOF — THE IMAGE BUILT AS RAILWAY BUILDS IT

`docker build --build-arg RFS_SERVICE=client --build-arg VITE_PLATFORM_URL=https://platform-production-07e8da26.up.railway.app .`
(no `--target`: the stage chosen by `RFS_SERVICE`, as on Railway), run on :8590. Each path: a plain
`GET`, then the same `GET` with `If-None-Match: <its ETag>`.

```
path                                             status cache-control  etag                 repeat(If-None-Match)
/                                                200    no-cache       "6b124201-279c"      304
/synth-run                                       200    no-cache       "6b124201-279c"      304   (the SPA fallback)
/assets/manifest.json                            200    no-cache       "6b124200-1293b"     304
/assets/v1/shell.png                             200    no-cache       "6b124200-4066c"     304
/assets/v1/kit3.png                              200    no-cache       "6b124200-f3fd"      304
/assets/v1/kit3@2x.json                          200    no-cache       "6b124200-1809"      304
/assets/index-DJyUTsfe.js                        200    no-cache       "6b124201-1946a"     304   (a Vite bundle)
/games/synth-run/assets/manifest.json            200    no-cache       "6b124201-4a61"      304   (the /games/ rule)
/games/synth-run/assets/v1/symbols-thumb.png     200    no-cache       "6b124201-364dd"     304
/assets/v1/fonts/poppins-bold-64.fnt             200    no-cache       "6b124200-2393"      304   (the .fnt rule)
/games/does-not-exist/assets/manifest.json       404    no-cache       (none)               —     (still 404)
```

**ABLE TO FAIL — the same measurement on the image built from `main` (`cf32591`) the same way, :8591:**
every one of the eleven shows **`(none)`** for Cache-Control (the 304s are there: nginx's ETags were
always there; `symbols-thumb.png` is 404 because `main` predates step 65).

**THE TRAP, PROVED:** the same image with one line added to the `.fnt` location (`add_header X-Trap
"1";`, a scratch copy of the config mounted over it): the `.fnt` response carries `X-Trap: 1` and **no
`Cache-Control`**, while `/assets/manifest.json` still has `no-cache`. The comment in `nginx.conf`
says why.

## 4 · DEBT 139

**FIXED ON `dev`; CLOSED ONLY BY THE LIVE PROOF AFTER RELEASE.** How the owner does it, once the
release is on Railway (PowerShell):

```powershell
curl.exe -s -D - -o NUL https://client-production-d98bf824.up.railway.app/assets/manifest.json
```
```powershell
curl.exe -s -D - -o NUL https://client-production-d98bf824.up.railway.app/assets/v1/shell.png
```

Each must show `Cache-Control: no-cache`. (Railway's edge might add or strip headers; §7 of the
2026-12-03 release saw it pass nginx's through unchanged, `Server: railway-hikari`.)

## 5 · A LATER OPTION, NOT THIS STEP: CONTENT-HASHED NAMES

Putting a content hash in each sheet's file name (`shell.3f2a….png`, the manifest pointing at it)
would let the browser cache the art for ever and skip even the 304 round trip, because a changed sheet
is a new URL. It changes `pack.py`, `manifest.py`, both manifests and the asset loader, and the
manifests themselves would still need `no-cache`. Recorded for the owner; not built.

## 6 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D63-1 | One `add_header` at SERVER level, not one per location | none of the three locations has its own `add_header`, so all inherit it; one line cannot drift between three copies. The trap is written beside it and proved | a line in each location |
| D63-2 | The measured image was built with the live `VITE_PLATFORM_URL`, as Railway builds it | the brief's "exactly as Railway does"; the URL only changes the bundle's contents, not a header | — |

## 7 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (contracts 7, math-engine 58, platform 11, client 16, slot service 8) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| `nginx -t` on the new config (nginx 1.27-alpine) | syntax ok |
| no `w/mixed` · no secret | yes |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/steps/63-no-stale-art.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/nginx.conf` | `add_header Cache-Control "no-cache" always;` at server level, and the inheritance trap written beside it | a returning browser could cut an old sheet with a new manifest's frames (debt 139) |
| `docs/run-59-62-close.md` | "Step 63 (added by the owner)"; the shared release notes | — |
| `docs/run-64-66-close.md` | the shared release notes | — |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 63 · step 63's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, Docker Desktop running.

| # | try this | what should happen |
|---|---|---|
| 1 | `docker build --build-arg RFS_SERVICE=client -t rfs-client-63 .` then `docker run --rm -d -p 8590:80 --name c63 rfs-client-63` | the client on http://localhost:8590/ |
| 2 | `curl.exe -s -D - -o NUL http://localhost:8590/assets/v1/shell.png` | `Cache-Control: no-cache`, an `ETag` |
| 3 | the same with `-H "If-None-Match: <that ETag, with its quotes>"` | `HTTP/1.1 304 Not Modified` |
| 4 | `curl.exe -s -D - -o NUL http://localhost:8590/games/does-not-exist/assets/manifest.json` | `404`, and `Cache-Control: no-cache` |
| 5 | **break it:** in `client\nginx.conf` add `add_header X-Test "1";` inside the `.fnt` location; rebuild (#1); `curl.exe -s -D - -o NUL http://localhost:8590/assets/v1/fonts/poppins-bold-64.fnt` | `X-Test: 1` and NO `Cache-Control`: the trap. Undo it |
| 6 | `docker stop c63` | — |
