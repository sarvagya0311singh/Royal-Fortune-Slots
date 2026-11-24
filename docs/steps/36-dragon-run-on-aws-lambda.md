# Step 36 — Dragon Run's slot service as a real AWS Lambda, called signed from this machine

**§14 row 36** (added by this step, from the owner's brief): *"Dragon Run's packaged slot service
deployed as an AWS Lambda behind a Function URL with `AWS_IAM` auth, and an invoker identity the
platform signs with."* Done-when: ***"An unsigned call to the Function URL is refused; the platform,
running natively with the invoker's keys, plays a settled spin through it; a wrong secret, a wrong
region and a missing permission are each refused by AWS."***

**Measured on:** Windows 11 Home, Node 22.17.1 x64, pnpm 11.25.0, Docker Desktop 4.100.0, AWS CLI
2.42.1, from commit `d1c75c9` (step 35 committed). **No file outside `docs/` and `ARCHITECTURE.md`
changed.**

| the brief's proof | status |
|---|---|
| a · unsigned → 403 | **MEASURED** (GET and POST) |
| b · signed, end to end, through the platform; cold and warm timings | **MEASURED** |
| c · wrong secret, wrong region → 403; restored → 200; service `lambda` and `x-amz-content-sha256` | **MEASURED**, and AWS's own messages settle both of step 35's open questions |
| d · the policy: without `InvokeFunction` → 403; step 35's draft | **MEASURED**: two statements are needed; step 35's single-statement draft is NOT reliably accepted |
| e · the debug gate is shut on AWS | **MEASURED**: 400, through the platform and direct |
| f · no secret in the repository | **MEASURED** |
| g · nothing else moved | **MEASURED** |

---

## 0 · WHAT CHANGED FROM THE BRIEF — and why

1. **`rfs-admin` had no permissions at all.** Every IAM, Lambda and Logs call answered
   `no identity-based policy allows …` — **AWS ENVIRONMENT**. The owner attached `AdministratorAccess`
   in the console; nothing had been created before that.
2. **THE REGION IS `ap-southeast-2` (Sydney), NOT the one the brief's rule picked.** Railway's docs do
   not name a Free-plan region ("Railway picks the region for services without a volume";
   https://docs.railway.com/reference/pricing/free-trial — region choice is "No" on Free), so the
   owner was asked and chose `us-east-1`, beside Railway's US East (Virginia). Then:

   ```
   An error occurred (AccessDeniedException) when calling the CreateFunction operation: User: arn:aws:iam::950566359332:user/rfs-admin
   is not authorized to perform: lambda:CreateFunction on resource: arn:aws:lambda:us-east-1:950566359332:function:rfs-dragon-run
   with an explicit deny in a service control policy: arn:aws:organizations::664246845210:policy/o-v8ap6sfjpt/service_control_policy/p-mjndch9n
   ```

   Stopped and reported (the brief's rule). The SCP cannot be read from the project account, and AWS
   Organizations is "not available to your project" without upgrading (the owner's console). AWS's
   page for these AWS-managed policies
   (https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html) shows a
   `UsEast1Partitional` statement that denies, in us-east-1, every action NOT on its list — `logs:*`
   is on it, no `lambda:` action is. **Measured, read-only:** `lambda:ListFunctions` is denied by the
   SCP in `us-east-1` and `us-west-2` and allowed in `ap-southeast-2`. **On this Free-plan project,
   Lambda runs only in the project's own region.** The owner chose `ap-southeast-2` over upgrading.
   The empty log group already made in us-east-1 (0 streams) was deleted.
3. **The Free plan is recorded, not checked:** the owner chose AWS's Free account plan, which cannot
   be charged. Spend limits need the Paid plan, so **no budget was created**. The Free plan ends six
   months after sign-up (AWS's terms); what happens then is the owner's decision.

---

## 1 · THE DECISIONS

| decision | who | why | how to reverse |
|---|---|---|---|
| **Region `ap-southeast-2`** | **owner** (asked twice) | the only region this Free-plan project allows Lambda in (measured). Cost: roughly 150–230 ms per call from a Railway US/EU platform. | upgrade the account, then redeploy elsewhere |
| **Timeout 3 s** | decided | below the platform's `UPSTREAM_TIMEOUT_MS` (5,000 ms): a function stuck past 3 s gets AWS's own timeout error back to the platform with about 2 s left for the HTTPS round trip, so the player sees the real cause, not the platform's generic timeout. Measured handler time: median 1.38 ms warm, 22.73 ms cold. Lambda's INIT (170–214 ms) is timed separately and does not count against it. | `update-function-configuration --timeout` |
| **256 MB, x86_64, nodejs22.x, no env vars** | the brief | measured max memory used 91 MB | — |
| **Log retention 7 days, group created before the function** | the brief | stays in CloudWatch's free allowance; created first so no unlimited-retention group ever exists | `put-retention-policy` |
| **Function URL `AWS_IAM`, no CORS, no resource policy** | the brief | no browser calls it; same-account identity policy is enough (measured: 200 with none) | — |
| **Invoker: two statements** (below) | the brief, **confirmed by measurement** | AWS refused without `InvokeFunction`; step 35's single-statement draft flaps | — |
| **The zip is made with Windows' `tar.exe -a`** | decided | PowerShell 5.1's `Compress-Archive` writes `\` into entry names, which Linux cannot resolve; `tar.exe` writes `/` (checked: 0 backslashes). No new tool. | — |
| **The key file is `C:\Users\psarv\.rfs\aws-invoker.ps1`** | the brief | outside the repository AND outside OneDrive (checked) | delete the file and the key |

---

## 2 · EVERY AWS RESOURCE (account `950566359332`)

| resource | ARN / identifier | region |
|---|---|---|
| IAM role `rfs-dragon-run-exec` (path `/`; AWS managed `AWSLambdaBasicExecutionRole` only; no inline policy) | `arn:aws:iam::950566359332:role/rfs-dragon-run-exec` | global |
| Lambda function `rfs-dragon-run` (nodejs22.x · handler `dragon-run/service/dist/lambda.handler` · 256 MB · 3 s · x86_64 · no environment) | `arn:aws:lambda:ap-southeast-2:950566359332:function:rfs-dragon-run` | ap-southeast-2 |
| Function URL (auth `AWS_IAM`, no CORS) | `https://c2lqauhcnor2ou63qg3fnjelyy0pjchf.lambda-url.ap-southeast-2.on.aws/` | ap-southeast-2 |
| Log group `/aws/lambda/rfs-dragon-run`, 7 days | `arn:aws:logs:ap-southeast-2:950566359332:log-group:/aws/lambda/rfs-dragon-run:*` | ap-southeast-2 |
| IAM user `rfs-platform-invoker` (no console password, no managed policy) | `arn:aws:iam::950566359332:user/rfs-platform-invoker` | global |
| its inline policy `rfs-invoke-dragon-run` | (inline; below) | global |
| its access key, id ending `…KMLY`, Active | in `C:\Users\psarv\.rfs\aws-invoker.ps1` only — **A SECRET** | global |

**The invoker's policy, as left in place:**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "InvokeViaFunctionUrl", "Effect": "Allow", "Action": "lambda:InvokeFunctionUrl",
      "Resource": "arn:aws:lambda:ap-southeast-2:950566359332:function:rfs-dragon-run",
      "Condition": { "StringEquals": { "lambda:FunctionUrlAuthType": "AWS_IAM" } } },
    { "Sid": "InvokeOnlyThroughTheUrl", "Effect": "Allow", "Action": "lambda:InvokeFunction",
      "Resource": "arn:aws:lambda:ap-southeast-2:950566359332:function:rfs-dragon-run",
      "Condition": { "Bool": { "lambda:InvokedViaFunctionUrl": "true" } } }
  ]
}
```

**Created and deleted again:** the log group `/aws/lambda/rfs-dragon-run` in **us-east-1** (0 streams).

---

## 3 · ACCEPTANCE — raw output

### The package — built in Docker (choice a)

```
docker build --target slot -t rfs-lambda-build:36 .      (from d1c75c9; BUILD EXIT=0)
[deploy] validated games/dragon-run/math — 34 rules, all pass
[deploy] validated the PACKAGED copy .lambda/dragon-run/dragon-run/math — 34 rules, all pass
[deploy] invoked the package from a copy outside the repo: config 200 (dragon-run) · spin 200 [7,28,20,28,6] win 180,000 · forcedOffsets 400 (debug gate shut)
[deploy] PACKAGED .lambda/dragon-run/ — 19 files, 101,396 bytes
LAMBDA.json: handler dragon-run/service/dist/lambda.handler · runtime nodejs22.x · validatorRules 34
zip (tar.exe -a): 50,835 bytes · backslashes in entry names: 0 · CodeSha256 6lbrf8jzCukfmURoaW3RIykCh7M6Nzron3eSQjfGJE0=
create-function → … nodejs22.x  dragon-run/service/dist/lambda.handler  256  3  6lbrf8jzCukfmURoaW3RIykCh7M6Nzron3eSQjfGJE0=  Pending  x86_64
                → Active · Successful · Environment null          (AWS's CodeSha256 = the local zip's)
```

### a · unsigned → 403

```
curl.exe -i https://c2lq…on.aws/slot/dragon-run/config
HTTP/1.1 403 Forbidden
x-amzn-ErrorType: AccessDeniedException
{"Message":"Forbidden"}
unsigned POST /slot/dragon-run/spin → HTTP 403
```

### b · signed, end to end — `pnpm platform` (in memory) with the invoker file dot-sourced

```
[platform] boot   listening on http://localhost:4600
[platform] boot   slot signing: ON · SigV4 · region ap-southeast-2 · service lambda · access key …KMLY
session open: player 19eda011… balance 50000000
config try 1 → HTTP 200 in 3115 ms (gameId dragon-run)                 ← the first call: TLS to Sydney + a COLD START
spin 1 → round r_a5f79a4b-… stops 15,22,29,16,2 win 200000 balance 50180000 in 324 ms
spin 2 (warm) → 316 ms · spin 3 → 313 ms · spin 4 → 319 ms
round step36-first: state SETTLED
```

CloudWatch's REPORT lines (all of the step's invocations, 93):

```
cold:  Duration: 22.73 ms  Billed Duration: 237 ms  Memory Size: 256 MB  Max Memory Used: 90 MB  Init Duration: 213.52 ms
cold (after the redeploy check):  Duration: 9.82 ms  Billed: 180 ms  Init Duration: 170.02 ms
warm:  Duration min 1.17 ms · median 1.38 ms · max 47.69 ms (n=91) · max memory used 91 MB
INIT_START Runtime Version: nodejs:22.mainline.v176
```

So a warm spin is ~315 ms seen from this machine, of which ~1.4 ms is the function: the rest is
the network to Sydney. (Port 4600 because the owner's Compose stack held 4000; see the harness faults.)

### c · break it — AWS's answer, and the player's

Direct signed calls (a throwaway script outside the repo, using the repo's step-35 signer):

```
none        GET  /slot/dragon-run/config → HTTP 200
secret      GET  → HTTP 403 · InvalidSignatureException · {"message":"The request signature we calculated does not match the signature you provided. Check your AWS Secret Access Key and signing method. …"}
region      GET  → HTTP 403 · InvalidSignatureException · {"message":"Credential should be scoped to a valid region. "}
service     GET  → HTTP 403 · InvalidSignatureException · {"message":"Credential should be scoped to correct service: 'lambda'. "}
nobodyhash  GET  → HTTP 200
none        POST /slot/dragon-run/spin (x-amz-content-sha256 sent and signed) → HTTP 200
```

**Step 35's two open questions, settled by AWS:** the service name **is `lambda`** — AWS names it
("Credential should be scoped to correct service: 'lambda'"); and **`x-amz-content-sha256` is
accepted** — 200 on the GET and the POST with it signed (and also 200 without it).

Through the platform (wrong secret; then wrong `AWS_REGION=us-east-1`; then restored):

```
wrong secret → config: player gets HTTP 502
  {"error":"the slot service for 'dragon-run' refused the request","upstream":{"status":403,"body":"{\"message\":\"The request signature we calculated does not match …\"}"},"hint":"Asked https://c2lq…on.aws/slot/dragon-run/config. …"}
             → spin: player gets HTTP 502
  {"error":"the slot service for 'dragon-run' failed this spin","hint":"Asked https://c2lq…on.aws/slot/dragon-run/spin and it answered HTTP 403: … The round was released; nothing was debited."}
  [platform] round  [c-secret] RELEASED r_77f6ae54-… · the slot service answered HTTP 403 · nothing rolled into the ledger, nothing debited
  balance after: 50000000
wrong region → config 502 · spin 502 · RELEASED · balance 50000000
restored     → config 200 · spin 200 · balance 49980000
secret in any platform log: no
```

### d · the policy (IAM changes made as `rfs-admin`; each polled with a signed call)

```
1 · InvokeFunction statement REMOVED → 200 for 185 s (IAM propagation), 403 at 192 s:
    {"Message":"Forbidden. Invoking a Function URL requires both the lambda:InvokeFunctionUrl and lambda:InvokeFunction permissions. …"}
2 · two statements RESTORED → 403 at 2 s, 200 at 10 s
3 · step 35's single-statement draft (both actions under lambda:FunctionUrlAuthType = AWS_IAM):
      first 4 minutes, every 15 s: 403 403 403 200 403 403 403 200 403 403 403 200 403 200
      after 4 minutes, GET/POST ×4: 200 200 200 200 403 200 200 200
4 · two statements RESTORED (final) → 200 at 0, 13, 26, 38, 51 s
```

**Measured verdict:** both permissions are required (AWS says so in its 403). The two-statement
policy is stable; **step 35's draft is not reliably accepted** — it answered 403 in 10 of 14 samples
in its first four minutes and still 1 in 8 after. (Why it ever answered 200 is not proved here;
IAM's eventual consistency is the likely reason. It is not the policy to use.) The waits: a
REMOVAL took 192 s to take effect; restorations 3–25 s.

### e · the debug gate is shut on AWS

```
through the platform: POST /slot/dragon-run/spin {"…","forcedOffsets":[0,0,0,0,0]}
  → HTTP 400 {"error":"the slot service for 'dragon-run' refused this spin","upstream":{"error":"forcedOffsets was sent but this service's debug gate is shut", …},"hint":"… Nothing was rolled and nothing was debited; the round was released …"}
  balance after: 50000000
direct signed: POST /slot/dragon-run/spin with forcedOffsets → HTTP 400 {"error":"forcedOffsets was sent but this service's debug gate is shut", …}
function Environment: null
```

`forcedOffsets` travels from the player's request through `spinProxy.ts` (lines 305–309, 359) into
the slot request. The gate was not opened.

### f · no secret in the repository

```
git grep -n "AKIA"                → nothing
git grep -c "AKID"                → docs/steps/35-sigv4-signing.md:6 · services/platform/test/sigv4.test.ts:12   (AWS's example id in step 35's vectors)
the invoker's key id or secret in ANY file under the repo folder (tracked, untracked, ignored; node_modules excluded) → 0 hits
the secret in git history          → 0
the key file inside the repo folder → False · inside OneDrive → False
```

### g · nothing else moved

```
pnpm -r build        every package Done                                        EXIT=0
pnpm lint                                                                      EXIT=0
pnpm test            platform 8/8 · math-engine 58/58 · dragon-run-service 3/3  EXIT=0
pnpm math:validate   34 rules checked, all pass.                               EXIT=0
pnpm chars           226 tracked text files read · no character nobody can see EXIT=0
pnpm golden          spin 1f1cf5f8…b984 same · maths 312f28f8…216c same        EXIT=0
Compose (this commit, unsigned): project rfs-step36 with a port override outside the repo
  (platform 4601, client 8081, so the owner's running stack on 4000/8080 was not stopped)
  migrations 001 … 004 · slot signing: OFF · config 200 · a spin settled on the row (step36-compose) · nginx 404 / 200
  then down -v --rmi local
```

**The redeploy commands below were run exactly as written** (same code re-uploaded): build EXIT=0,
tar EXIT=0, `update-function-code` → `wait function-updated-v2` EXIT=0, AWS's CodeSha256
`7qmuoZLX…wg4=` = the local zip's, `Active · Successful`, a signed call 200. (A new zip has a new
hash even for the same code: zip entries carry file times.)

### Harness faults, re-run properly

- **The first end-to-end run went to the OWNER's Compose stack.** Port 4000 was held by his step 34
  stack (from `C:\rfs-fresh`, up 22 minutes); my platform died with `EADDRINUSE` and the calls I made
  — a session, a config, two spins — went to his stack. **It left one new player (`3be21476…`) and two
  rounds (`step36-first`, `step36-warm`) in his `db-data` volume.** Nothing else of his was touched.
  Re-run on port 4600.
- **The first policy test was void:** the invoker file was dot-sourced in the same window, so the
  `aws` CLI used the INVOKER's keys and every `put-user-policy` was refused
  (`rfs-platform-invoker is not authorized to perform: iam:PutUserPolicy`) — which incidentally shows
  the invoker cannot touch IAM. Re-run with the invoker's variables set only around each signed call.
- **The 502 bodies first read empty** (PowerShell 5.1 had consumed the error stream); re-read with
  `curl.exe`.

---

## 4 · THE DEBT LIST

**Added:**

| # | item | who owns it |
|---|---|---|
| **111** | **The platform's error bodies show the slot service's address to the player** (`hint: "Asked https://…lambda-url…"`, step 11's wording). Unsigned calls are refused, so it is not exploitable, but the Function URL is now public in every error a player can provoke. | a later step (no code change in 36, by the brief) |
| **112** | **Lambda can run only in `ap-southeast-2` on this Free-plan project** (measured, AWS-managed SCP). A Railway platform in the US or EU pays ~150–230 ms per spin. Upgrading the account would lift it. | the owner |
| **113** | **A cold call costs ~3.1 s through the platform** (TLS to Sydney + 170–214 ms INIT), inside the platform's 5 s and the client's 8 s, but the margin is the network's. | a note; step 37 measures it from Railway |
| **114** | **IAM changes took up to 192 s** to take effect (a removal). Anyone changing the invoker's policy must wait minutes before concluding anything. | a note |

Still open from before: 105 (image size), 107 (`pnpm deploy` on Windows — the reason the package is
built in Docker), 108, 109, 110.

---

## FOR STEP 37 (Railway) — named, not done

The platform service's variables: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (the values in
`C:\Users\psarv\.rfs\aws-invoker.ps1`), `AWS_REGION=ap-southeast-2`,
`SLOT_SERVICES=dragon-run=https://c2lqauhcnor2ou63qg3fnjelyy0pjchf.lambda-url.ap-southeast-2.on.aws`.
None on the client.

---

## WHAT WAS PROVED

- AWS refuses the Function URL unsigned, and accepts the platform's step-35 signatures: service
  `lambda` (AWS names it), `x-amz-content-sha256` accepted, region and secret both enforced.
- The platform, natively and in memory, plays settled spins on the real Lambda; a broken signature
  reaches the player as a 502 with the round released and nothing debited.
- The invoker needs BOTH `lambda:InvokeFunctionUrl` and `lambda:InvokeFunction` (AWS's own 403 says
  so); the two-statement policy works and step 35's draft does not reliably.
- The debug gate is shut in AWS (400), no secret is in the repository, and nothing else moved.
- The redeploy procedure works, run exactly as written.

## WHAT WAS NOT

- **Railway's network**: every call came from this machine (and a long way from Sydney). Step 37.
- **Clock skew**: SigV4 rejects a request whose time is too far from AWS's; this machine's clock was
  right, Railway's is unmeasured.
- **Cost**: AWS's cost pages lag by about a day; nothing was read from them. The Free plan "cannot be
  charged" is the owner's statement of his plan, not a measurement.
- **The Free plan ending** six months after sign-up, and what the account does then.
- **The SCP's exact text** for this project: it cannot be read from the project account; the region
  rule was inferred from AWS's published policies and measured read-only.
- **Concurrency, throttling, many players**: one player, one call at a time.
- **A browser** against the Lambda: the owner's (rule 5).

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING — PowerShell

`C:\Users\psarv\.rfs\aws-invoker.ps1` **is a secret.** Never paste it, commit it or copy it into the
repository. If it leaks: IAM → Users → `rfs-platform-invoker` → Security credentials → deactivate
and delete the key, then make a new one.

**Play against the real Lambda.** Stop the step 34 Compose stack first, because it holds port 4000
(in `C:\rfs-fresh`: `docker compose down`). Then, in the repository:

Window 1, the platform, signing. **First allow scripts in THIS window only** — this machine's
PowerShell runs no `.ps1` file by default (execution policy Restricted: measured
`Undefined` at every scope), so dot-sourcing the invoker file fails with "running scripts is
disabled on this system". `-Scope Process` changes nothing outside this window and ends when it
closes:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```
```powershell
. $HOME\.rfs\aws-invoker.ps1
```
```powershell
pnpm platform
```
The boot line must say `slot signing: ON · SigV4 · region ap-southeast-2 · service lambda · access key …KMLY`.

Window 2, the client:
```powershell
pnpm dev
```
Open **http://localhost:5173** and spin. The first spin after a quiet spell is a cold start
(~3 s); then ~0.3 s.

Every row below that loads the invoker file needs `Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`
first, in that window.

| try this (in window 1, Ctrl+C the platform first) | what should happen |
|---|---|
| a NEW window, no invoker file: `curl.exe -i https://c2lqauhcnor2ou63qg3fnjelyy0pjchf.lambda-url.ap-southeast-2.on.aws/slot/dragon-run/config` | `403 Forbidden`, `{"Message":"Forbidden"}` |
| `. $HOME\.rfs\aws-invoker.ps1; $env:AWS_REGION='us-east-1'; pnpm platform`, then spin in the browser | the spin fails (502 in the platform's answer: "Credential should be scoped to a valid region"); your balance does not move. Close the window to clear it. |
| `. $HOME\.rfs\aws-invoker.ps1; $env:AWS_SECRET_ACCESS_KEY='wrong'; pnpm platform`, then spin | 502 "The request signature we calculated does not match…"; balance unchanged |
| `. $HOME\.rfs\aws-invoker.ps1; Remove-Item Env:AWS_SECRET_ACCESS_KEY; pnpm platform` | `REFUSING TO START — … AWS_ACCESS_KEY_ID is set but AWS_SECRET_ACCESS_KEY is not` |
| AWS console → CloudWatch → Log groups → `/aws/lambda/rfs-dragon-run` (region **Sydney**) | a `REPORT` line per spin; `Init Duration` on cold starts only |
| AWS console → Lambda (Sydney) → `rfs-dragon-run` → Configuration → Environment variables | none: the debug gate is shut |

### Redeploy a new package (after a change to the slot service or the maths)

Run in the repository. Each was run as written (above).

```powershell
docker build --target slot -t rfs-lambda-build .
```
```powershell
Remove-Item -Recurse -Force "$env:TEMP\rfs-lambda" -ErrorAction SilentlyContinue; New-Item -ItemType Directory "$env:TEMP\rfs-lambda" | Out-Null
```
```powershell
$c = docker create rfs-lambda-build; docker cp "${c}:/repo/.lambda/dragon-run" "$env:TEMP\rfs-lambda\pkg"; docker rm $c
```
```powershell
tar.exe -a -c -f "$env:TEMP\rfs-lambda\dragon-run.zip" -C "$env:TEMP\rfs-lambda\pkg" dragon-run LAMBDA.json
```
```powershell
aws lambda update-function-code --function-name rfs-dragon-run --zip-file "fileb://$env:TEMP\rfs-lambda\dragon-run.zip" --region ap-southeast-2
```
```powershell
aws lambda wait function-updated-v2 --function-name rfs-dragon-run --region ap-southeast-2
```

A failing build (bad maths) stops at the first command with `FAIL …` and `NOTHING WAS PACKAGED` —
nothing reaches AWS. Do not use `Compress-Archive` for the zip (it writes `\` into entry names).

### Delete everything (in this order)

```powershell
aws lambda delete-function-url-config --function-name rfs-dragon-run --region ap-southeast-2
```
```powershell
aws lambda delete-function --function-name rfs-dragon-run --region ap-southeast-2
```
```powershell
aws logs delete-log-group --log-group-name /aws/lambda/rfs-dragon-run --region ap-southeast-2
```
```powershell
aws iam list-access-keys --user-name rfs-platform-invoker --query "AccessKeyMetadata[].AccessKeyId" --output text
```
```powershell
aws iam delete-access-key --user-name rfs-platform-invoker --access-key-id <the id printed above>
```
```powershell
aws iam delete-user-policy --user-name rfs-platform-invoker --policy-name rfs-invoke-dragon-run
```
```powershell
aws iam delete-user --user-name rfs-platform-invoker
```
```powershell
aws iam detach-role-policy --role-name rfs-dragon-run-exec --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
```
```powershell
aws iam delete-role --role-name rfs-dragon-run-exec
```
```powershell
Remove-Item $HOME\.rfs\aws-invoker.ps1
```

---

## NOT DONE HERE

- Nothing on Railway (step 37). No code changed. Nothing committed.
- No budget (the Free plan has no spend limits).
- **Left on this machine:** the image `rfs-lambda-build` (and `rfs-lambda-build:36`), the key file
  above, and in the owner's Compose volume the one player and two rounds from the harness fault.
