# Step 35 — The platform signs its calls to the slot service (SigV4)

**§14 row 35** (added by this step, from the owner's brief): *"A hand-written SigV4 signer
(node:crypto, no dependency) for the platform's two calls to a slot service; ON only when both AWS
keys are set (plus `AWS_REGION`), fail closed on one without the other, unsigned and unchanged
otherwise."* Done-when: ***"The signer reproduces AWS's published SigV4 test vectors (a GET and a POST
with a body), the body hashed is the body sent (measured on the wire), and with no credentials the
step 34 stack is unchanged."***

**Measured on:** Windows 11 Home 25H2, Node 22.17.1 x64, pnpm 11.25.0, Docker Desktop 4.100.0.

| the brief's proof | status |
|---|---|
| a · AWS's published test vectors, a GET and a POST with a body | **MEASURED**: both, at all three stages (canonical request, string to sign, signature) |
| b · flip one character of the secret, the date, the body, the region | **MEASURED**: each changes the signature and fails its test; restored, all pass |
| c · the bytes on the wire, hashed by a tool that is not ours | **MEASURED**: `sha256sum` of each captured body = the `X-Amz-Content-Sha256` sent; the secret in no log |
| d · fail closed, each way | **MEASURED** |
| e · unsigned is unchanged: Compose, the gates, and everything outside Docker | **MEASURED** |
| **AWS accepts the signature** | **NOT PROVABLE HERE.** lambda-local checks no signature. **Step 36** proves it against the real Function URL. |

---

## 0 · WHAT WAS FOUND FIRST

### Every place the platform calls a slot service — listed to the owner before any change

| # | where | the call | body |
|---|---|---|---|
| 1 | `services/platform/src/slot/configProxy.ts` (the `fetch` at the old line 179) | `GET {origin}/slot/{gameId}/config` | none |
| 2 | `services/platform/src/slot/spinProxy.ts` (the `fetch` at the old line 431) | `POST {origin}/slot/{gameId}/spin` | JSON, `Content-Type: application/json` |

There is no third. Round recovery (`slot/roundQuery.ts`) calls nothing; its own header says so, and a
round is the platform's ledger entry. The HTTP routes and the socket both reach the two calls through
`answers.ts`. A search of `services/platform/src` for `fetch`, `node:http(s)`, `undici`, `WebSocket`
clients and `slotServiceOrigin` finds only these two outbound requests.

### What AWS's own documentation says a Function URL with `AWS_IAM` requires

Read from AWS's pages, not from memory:

- https://docs.aws.amazon.com/lambda/latest/dg/urls-auth.html
- https://docs.aws.amazon.com/lambda/latest/dg/urls-invocation.html
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv-create-signed-request.html
- https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_sigv-signing-elements.html

| question | what AWS says | what the signer does |
|---|---|---|
| must every request be signed? | the Function URL page: each HTTP request must be signed with SigV4, and Lambda processes it only if the signatures match | signs both calls when configured |
| which headers must be signed? | the IAM page: the `host` header and **any `x-amz-*` header**; `Content-Type` **must** be signed when present; other standard headers optional | `host`, `x-amz-date`, `x-amz-content-sha256`, and `content-type` on the POST. Not `content-length`. |
| `x-amz-content-sha256`? | the IAM page: **required for S3**. For Lambda: **not stated** | **sent and signed** (the owner's ruling). AWS's own POST vector signs it too. Step 36 measures whether Lambda accepts it. |
| how does the body enter? | `Hex(SHA256(payload))` in the canonical request; no payload → the hash of the empty string | the SHA-256 of the exact buffer sent; `e3b0c442…b855` for the GET |
| canonical URI | the URI-encoded absolute path; `/` if empty; encode every byte except `A–Z a–z 0–9 - . _ ~` | each segment encoded once |
| non-S3 path normalisation / double encoding | **not stated** on the pages read | not done. The two paths (`/slot/dragon-run/config`, `/spin`) hold only unreserved characters, so every reading gives the same bytes. |
| canonical query | sort by name after encoding; no `?` → empty string (the line is still there) | empty line. **A URL with a query is refused**: no slot call has one. |
| canonical headers | lowercase names, trimmed values, runs of spaces collapsed, sorted, each ends with a newline; SignedHeaders = names joined by `;` | as stated |
| string to sign, key, Authorization | `AWS4-HMAC-SHA256 \n date-time \n scope \n hex(SHA256(canonical request))`; the key from `"AWS4"+secret` → date → region → service → `aws4_request`; `Credential=…, SignedHeaders=…, Signature=…` | as stated |
| the service name for a Function URL | **not stated** on any page read | `lambda` (the owner's choice 3). Step 36 measures it. |
| session tokens | some services sign `X-Amz-Security-Token`, others only append it — "check the documentation for each service" | **not supported** (the brief: nothing speculative) |
| the caller's IAM permission | urls-auth.html: callers need `lambda:InvokeFunctionUrl` **and** `lambda:InvokeFunction`; new function URLs require both from October 2025; condition key `lambda:FunctionUrlAuthType` | named for step 36 (below) |

**AWS's docs link no SigV4 test suite.** AWS publishes one in its own GitHub organisation:
`awslabs/aws-c-auth`, `tests/aws-signing-test-suite/v4`, read at commit
`f556deacd6e6d9dbf540ff00a9bf383688076874` (Apache-2.0).

---

## 1 · THE DECISIONS

| decision | who | why | how to reverse |
|---|---|---|---|
| **Hand-written with node:crypto, one file, no dependency** | owner (choice 1) | two hashes and four HMACs; the AWS SDK would be the platform's only AWS code | — |
| **ON only with both keys and a region; one without the other refuses to start; neither = unchanged** | owner (choices 2, 3) | fail closed, like `DATABASE_URL` | — |
| **An empty value counts as unset** | decided without the owner | `AWS_SECRET_ACCESS_KEY=` is not a secret; it fails closed by name | treat `''` as set |
| **`x-amz-content-sha256` sent and signed** | **owner** (asked) | AWS's docs: required for S3, silent on Lambda. On the wire it makes proof (c) direct. | stop sending it; `signBodyHeader: false` |
| **Step 36 grants `lambda:InvokeFunctionUrl` AND `lambda:InvokeFunction`** | **owner** (asked) | the brief named one; AWS's page says both | — |
| **`content-length` not signed** | decided | not required by AWS's page; fetch computes it from the same buffer | add it to the signed headers |
| **Queries refused, no path normalisation, no session token, no refresh** | the brief | nothing speculative; no slot call needs any of them | add them with a test vector each |
| **Signing is decided once, at load** (`SLOT_SIGNING`); `index.ts` refuses before storage opens | decided | the platform refuses before it touches a database, and nothing can change it mid-run | — |
| **The tests need no build** (`tsconfig.test.json` includes `test` only) | decided | the signer imports only node:crypto | include `src` (then the tests need `pnpm -r build` first) |
| **`RFS_SIGV4_BREAK` in the test file** | decided | the owner's break-it needs no edit to a tracked file | — |

---

## 2 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `services/platform/src/slot/sigv4.ts` | **The signer.** **Today:** `signV4` (pure: canonical request, string to sign, signature, the headers to add); `readSigning` (the on/off/refuse rules from the environment); `describeSigning` (the boot line: on/off, region, service, the access key id's last four); `SLOT_SIGNING` (this process's, read once); `slotRequestInit` (the `fetch` options for one slot call: today's options when off; one buffer, hashed, signed and sent when on). **Later:** step 36 points `SLOT_SERVICES` at the Function URL and this is what makes the calls acceptable there. **Why here:** only the platform calls slot services, and these are its two callers' neighbours. |
| `services/platform/test/sigv4.test.ts` | **8 tests.** AWS's `get-vanilla` and `post-x-www-form-urlencoded` vectors (expected values copied from AWS's files, with the commit); the on/off/refuse rules; the boot line never holds the secret; off = today's options; on = the body sent is the body hashed; a query is refused. `RFS_SIGV4_BREAK` flips one input character. **Why a test file:** the brief asks for a `test` script; it is the platform's first. |
| `services/platform/tsconfig.test.json` | **The tests, typechecked, not emitted.** As math-engine's. Includes `test` only, so the tests need no build. |
| `docs/steps/35-sigv4-signing.md` | This document. |

### Changed files

| file | what changed | why — and what would have broken otherwise |
|---|---|---|
| `services/platform/src/slot/configProxy.ts` | the `fetch` options come from `slotRequestInit('GET', upstream, undefined)` plus the same timeout signal | without it the config GET would reach a Function URL unsigned and be refused |
| `services/platform/src/slot/spinProxy.ts` | the body is serialised ONCE (`JSON.stringify(ask)`) and handed to `slotRequestInit('POST', …)`, which returns today's options when off and the signed buffer when on | without it the spin would be unsigned; and serialising again after signing would send bytes that differ from the bytes hashed |
| `services/platform/src/index.ts` | (1) before storage opens: `REFUSING TO START — slot signing is half-configured: …` and exit 1 when `SLOT_SIGNING` is not ok. (2) one boot line from `describeSigning`. | (1) one key alone would silently send unsigned calls a Function URL refuses. (2) nobody could tell whether a running platform signs. |
| `services/platform/package.json` | `typecheck` and `test` scripts, with notes | the brief's proof (a) is a `test` script; `pnpm -r test` now runs it with no root edit |
| `ARCHITECTURE.md` | §5's P → S arrow relabelled, with the old words quoted beside it; §5.2 gains "How the platform calls it"; §14 row 35 | the old label ("a function call in dev, a Lambda invoke in AWS") was untrue in both halves |
| `docs/decisions.md` | step 35's lines | rule 4 |

**No change** to the slot service, lambda-local, the client, the maths, Compose, the Dockerfile, or
any game behaviour. **No new dependency.**

---

## 3 · ACCEPTANCE — raw output

### a · AWS's vectors

```
services/platform test: ok 1 - AWS vector get-vanilla — GET, no body (canonical request, string to sign, signature)
services/platform test: ok 2 - AWS vector post-x-www-form-urlencoded — POST WITH A BODY, x-amz-content-sha256 signed
services/platform test: ok 3 - signing is OFF with neither key, and ON only with both keys and a region
services/platform test: ok 4 - FAIL CLOSED — one key without the other, or no region, is a refusal naming what is missing
services/platform test: ok 5 - the boot line names the last four of the key id and NEVER the secret
services/platform test: ok 6 - OFF: the fetch options are exactly what the two calls passed before step 35
services/platform test: ok 7 - ON: the body SENT is the body HASHED — one buffer, serialised once
services/platform test: ok 8 - a URL with a query string is REFUSED, not signed by an untested rule
# tests 8 # pass 8 # fail 0
```

AWS's expected values (from the suite's files): GET signature
`5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31`; POST signature
`d3875051da38690788ef43de4db0d8f280229d82040bfac253562e56c3f20e0b`, with
`x-amz-content-sha256:9095672b…0b6e` for the body `Param1=value1`.

### b · break it on purpose

```
RFS_SIGV4_BREAK=secret  EXIT=1  not ok 1 (GET) · not ok 2 (POST) · # pass 6 # fail 2
                                expected: '5fa00fa3…fbf31'  actual: '59c7fdcb…ed46e'
RFS_SIGV4_BREAK=date    EXIT=1  not ok 1 · not ok 2 · # pass 6 # fail 2
RFS_SIGV4_BREAK=body    EXIT=1  not ok 2 (the POST; the GET has no body) · # pass 7 # fail 1
RFS_SIGV4_BREAK=region  EXIT=1  not ok 1 · not ok 2 · # pass 6 # fail 2
restored (unset)        EXIT=0  # tests 8 # pass 8 # fail 0
```

For the date, body and region the first assertion to fail is the canonical request or the string to
sign. So the signature ITSELF was also computed under each flip, for AWS's POST vector:

```
none    d3875051da38690788ef43de4db0d8f280229d82040bfac253562e56c3f20e0b = AWS
secret  e6a5ab9ada1d4cbb08e521cf55ead192ceaf0cbd48aea170a9c1e9067aaf46c5 ≠ AWS
date    c35a14af1c49f08cc2068bb12af9eb7ac56157797e4be55a89feb5d7221590b8 ≠ AWS
region  dce9789c4e309ae1b4ba9660e444ea12194983da42fdf2e333c3661e80379064 ≠ AWS
body    fd729a2fa97c03467408ccd68bd4f7ac2e6b894d6cdaec91a6992b9adc3560cd ≠ AWS
```

### c · the bytes on the wire

A throwaway listener **outside the repository** (in the session's scratch folder) recorded each
request's raw headers and raw body to files, then forwarded it unchanged to a real `pnpm slot`. The
platform ran with fake credentials (`AWS_ACCESS_KEY_ID=AKIDFAKEFAKE1234`, a random
`FAKEsecret-<guid>`, `AWS_REGION=eu-west-2`) and `SLOT_SERVICES=dragon-run=http://localhost:4310`.

```
[platform] boot   slot signing: ON · SigV4 · region eu-west-2 · service lambda · access key …1234
config through platform → recorder → slot: HTTP 200
spin: stops 19,28,20,27,14 win 40000 balance 50020000

01-GET  GET /slot/dragon-run/config
  host: localhost:4310
  X-Amz-Date: 20261122T165127Z
  X-Amz-Content-Sha256: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
  Authorization: AWS4-HMAC-SHA256 Credential=AKIDFAKEFAKE1234/20261122/eu-west-2/lambda/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=6e09bf9e…95eb
02-POST POST /slot/dragon-run/spin
  host: localhost:4310
  Content-Type: application/json
  X-Amz-Date: 20261122T165127Z
  X-Amz-Content-Sha256: 863ca5212549d3dcc16c4977ba9da4be08009f610bbd1080f60ea15f35d3a431
  Authorization: AWS4-HMAC-SHA256 Credential=AKIDFAKEFAKE1234/20261122/eu-west-2/lambda/aws4_request, SignedHeaders=content-type;host;x-amz-content-sha256;x-amz-date, Signature=3ecc6d7b…4b38
  content-length: 32
  body: {"schemaVersion":1,"betLevel":2}
```

**Hashed independently of our code**, by Git Bash's `/usr/bin/sha256sum`:

```
01-GET   sha256sum=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  wire=e3b0c442…b855  EQUAL  (0 bytes)
02-POST  sha256sum=863ca5212549d3dcc16c4977ba9da4be08009f610bbd1080f60ea15f35d3a431  wire=863ca521…a431  EQUAL  (32 bytes)
```

`certutil -hashfile … SHA256` agreed on the POST body (`863ca521…a431`, EQUAL). On the 0-byte GET body
it printed an error instead of a hash ("the volume for a file has been externally altered…"):
**WINDOWS ENVIRONMENT** (certutil cannot hash an empty file), which is why `sha256sum` was used for both.

**The signed `host` is the host sent** (`localhost:4310`), because the signer takes it from the same
URL `fetch` opens. **The secret appears in none of** the platform's, slot's or recorder's stdout or
stderr, nor in the four captured files. (The `Authorization` header carries the key id and the
signature; it is in the recorder's capture, which is outside the repository, and in no log.)

### d · fail closed

```
only AWS_ACCESS_KEY_ID (+ AWS_REGION)       exited by itself (exit 1)
  [platform] REFUSING TO START — slot signing is half-configured: AWS_ACCESS_KEY_ID is set but AWS_SECRET_ACCESS_KEY is not.
  Set all three of AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_REGION to sign calls to slot services,
  secret printed? no
only AWS_SECRET_ACCESS_KEY (+ AWS_REGION)   exited by itself (exit 1)
  [platform] REFUSING TO START — slot signing is half-configured: AWS_SECRET_ACCESS_KEY is set but AWS_ACCESS_KEY_ID is not.
  secret printed? no
```

### e · unsigned is unchanged

**Compose, from a fresh clone** (`C:\rfs-fresh-35`: HEAD `9256174`, step 34 committed, plus this
step's diff and three untracked files; the clone's `git status` equalled the working tree's), with a
SEPARATE project name, `docker compose -p rfs-step35 …`, so the owner's own volume and player were
never touched. No `AWS_*` variable was set.

```
up --build -d EXIT=0 in 52s · db healthy · slot healthy · platform · client
[platform] boot   migration 001 … 004 · applying
[platform] boot   levels: 20 …
[platform] boot   slot signing: OFF (AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY unset) — requests to slot services are unsigned
config: 200
spin {"roundId":"r_2b3400fe-…","reelStops":[13,3,8,22,5],"totalWin":0,"balance":49980000,…}
psql: r_2b3400fe-… | step35-unsigned | 20000 | settled t | [13,3,8,22,5]
nginx: /games/nope/assets/manifest.json 404 · /dragon-run 200
gates:  a  FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP — failed to solve: … pnpm deploy … exit code: 1
        b  FAIL  C1 · the largest theoretical win stays an exact integer
        c  platform Exited (1) — §9.7's CEILING ASSERTION FAILED — level 5 costs 9,007,199,254,740,992 XP
        d  platform Exited (1) — the database records 999, which this checkout has no file for
        e  platform Exited (1) — password authentication failed for user "rfs"
restored: client, db, platform, slot running · the clone clean of every break
docker compose -p rfs-step35 down -v --rmi local   (its containers, volume and images removed)
```

**Outside Docker, in the working tree:**

```
pnpm -r build        every package Done                                   EXIT=0
pnpm lint                                                                 EXIT=0
pnpm test            services/platform 8/8 · math-engine 58/58 · dragon-run-service 3/3   EXIT=0
pnpm math:validate   34 rules checked, all pass.                          EXIT=0
pnpm chars           224 tracked text files read · no character nobody can see   EXIT=0
pnpm golden          spin 1f1cf5f8…b984 same · maths 312f28f8…216c same   EXIT=0
pnpm slot            math validated — 34 rules · listening on http://localhost:4100
pnpm platform        storage: IN MEMORY · listening on :4000 · levels: 20 · slot signing: OFF …
                     a native spin through it: stops 3,9,14,4,17 balance 49980000
pnpm dev             VITE v8.2.2 ready · Local: http://localhost:5173/ · root HTTP 200
```

(`pnpm deploy` remains broken on Windows, debt 107, untouched by this step.)

**Harness faults, re-run properly:** the first platform build failed (`Property 'signing' does not
exist`): TypeScript does not carry the `ok` narrowing into a callback; fixed by binding the value
first. The first count of `pnpm test` lines missed pnpm's package prefix; re-read.

---

## 4 · FOR STEPS 36 AND 37

**Step 36 (AWS) — the permission to create**, on the identity whose keys the platform uses, scoped
to Dragon Run's function ARN only:

```json
{
  "Effect": "Allow",
  "Action": ["lambda:InvokeFunctionUrl", "lambda:InvokeFunction"],
  "Resource": "arn:aws:lambda:<region>:<account>:function:<dragon-run function>",
  "Condition": { "StringEquals": { "lambda:FunctionUrlAuthType": "AWS_IAM" } }
}
```

Both actions per AWS's urls-auth.html (the owner's ruling; step 36 confirms). The condition key is
AWS's documented one; whether to use it is step 36's call. **Step 36 measures:** that the Function
URL accepts these signatures; that the service name `lambda` is right; that `x-amz-content-sha256`
is accepted.

**Step 37 (Railway) — the platform service's variables:** `AWS_ACCESS_KEY_ID`,
`AWS_SECRET_ACCESS_KEY`, `AWS_REGION` (the function's region), and
`SLOT_SERVICES=dragon-run=<the Function URL's origin>`. None on the client.

---

## WHAT WAS PROVED

- The signer reproduces AWS's published SigV4 vectors for a GET and a POST with a body, at every
  stage, and every one-character change to secret, date, region or body breaks it.
- The platform signs both of its slot calls when configured, the body it hashes is the body it
  sends (checked by a tool that is not ours), and it prints neither the secret nor an Authorization
  header.
- One AWS key without the other stops the platform, naming the missing one.
- With no keys, nothing changed: Compose, a settled round, all five gates, and every native command.

## WHAT WAS NOT

- **That AWS accepts the signature.** lambda-local checks none. Step 36.
- **The service name `lambda`**: not stated in AWS's pages for Function URLs. Step 36.
- **Whether Lambda accepts `x-amz-content-sha256`**: AWS's pages are silent. Step 36.
- **HTTPS to a real Function URL**: every call here was plain HTTP to localhost.
- **Clock skew**: the signature carries the platform's clock; AWS rejects a request too far from its
  own. Not measurable offline.
- **Session tokens, credential refresh, query strings**: deliberately not built.
- **A browser**: the owner's (rule 5).

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING — PowerShell

Run in the repository folder. Close any `pnpm platform` first (Ctrl+C in its window). After any
`$env:…` line, close that window when you finish, or the variable stays set in it.

```powershell
pnpm --filter @rfs/platform test
```

Expect `# tests 8 # pass 8 # fail 0`.

| try this | what should happen |
|---|---|
| `$env:RFS_SIGV4_BREAK='secret'; pnpm --filter @rfs/platform test` | `not ok 1`, `not ok 2`, `# fail 2`. Then `Remove-Item Env:RFS_SIGV4_BREAK` and run again: 8 pass. |
| the same with `'date'`, `'region'`, `'body'` | each fails (`body` fails the POST vector only) |
| `$env:AWS_ACCESS_KEY_ID='AKIDFAKE1234'; pnpm platform` | `REFUSING TO START — … AWS_ACCESS_KEY_ID is set but AWS_SECRET_ACCESS_KEY is not`. Then `Remove-Item Env:AWS_ACCESS_KEY_ID`. |
| `$env:AWS_SECRET_ACCESS_KEY='fake'; pnpm platform` | the mirror refusal. Then `Remove-Item Env:AWS_SECRET_ACCESS_KEY`. |
| both keys, no region: `$env:AWS_ACCESS_KEY_ID='AKIDFAKE1234'; $env:AWS_SECRET_ACCESS_KEY='fake'; pnpm platform` | `… AWS_REGION is not`. |
| add `$env:AWS_REGION='eu-west-2'` and run `pnpm platform` | boot line `slot signing: ON · SigV4 · region eu-west-2 · service lambda · access key …1234`, and the word `fake` nowhere. With `pnpm slot` and `pnpm dev` running, the game still plays: the local slot service checks no signature. |
| **see the headers yourself.** In one window: `node -e "require('http').createServer((q,s)=>{let b=[];q.on('data',c=>b.push(c));q.on('end',()=>{console.log(q.method,q.url,q.headers,Buffer.concat(b).toString());s.end('{}')})}).listen(4310)"`. In a second: the three `$env:AWS_…` lines above, then `$env:SLOT_SERVICES='dragon-run=http://localhost:4310'; pnpm platform`. In a third: `$s = Invoke-RestMethod -Method Post http://localhost:4000/session/open -ContentType 'application/json' -Body '{}'; curl.exe -s http://localhost:4000/slot/dragon-run/config -H "x-session-id: $($s.sessionId)"` | the first window prints the GET with `x-amz-date`, `x-amz-content-sha256: e3b0c442…b855` and `authorization: AWS4-HMAC-SHA256 Credential=AKIDFAKE1234/…/eu-west-2/lambda/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, …`. (The platform's own answer will be an error, because the listener returns `{}` rather than a game.) |
| no `$env:AWS_…` at all: `docker compose up --build` in the repository | the step 34 stack, unchanged; its platform log says `slot signing: OFF`. |

---

## NOT DONE HERE

- Nothing on AWS (step 36), nothing on Railway (step 37).
- No change to the slot service, lambda-local, the client, the maths, Compose or the Dockerfile.
- Nothing committed.
- **Left on this machine:** the clone `C:\rfs-fresh-35` (its Compose project and images were removed).
