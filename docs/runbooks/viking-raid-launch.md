# Runbook — Viking Raid goes live

**What this is.** Every command, in order, to put Viking Raid live, for the owner to run in **Windows PowerShell 5.1**
on his own PC. **Written at step 103 (2026-12-23). NONE of it has been run.** The commands follow the ones that made
and updated `rfs-synth-run` (steps 36, 37 and 64). **Later:** the release record in `docs/releases/` says what really happened,
and this file is corrected from it. It has its own folder because it is done, not read.

**How to read it:** one box = one command. Do not go on until you have seen what "expect" says. If you see anything
else, **stop**: everything before § 6 changes nothing a player can see.

| | |
|---|---|
| AWS account · region | `950566359332` · **`ap-southeast-2`** (Sydney), the only region this account allows Lambda in (step 36; P7) |
| the new function | `rfs-viking-raid` |
| Synth Run's function | `rfs-synth-run`: **not touched, not redeployed** |
| the live game | https://royal-fortune-slot.up.railway.app/ |
| the live platform | https://platform-production-07e8da26.up.railway.app |

## 0 · Before you start: the gate

All of these, or do not start. The board's gate-4 checklist is ticket **VR-5**; it also holds the art's own lines (the
scatter, the counter's plate). Both lists must be complete.

- [x] **VR-3 signed at gate 3** by you (2026-12-28, step 106).
- [x] **VR-ART delivered** (signed off 2026-12-28), and this passes (it fails while any picture is a stand-in, or the counter's plate or the cover behind the reels is missing):

```powershell
pnpm release:check viking-raid
```

- [x] **The cover behind the reels is in the game: installed** (step 107, Q82 a; 70 % black since step 108). The command above now fails
  without it.
- [x] **You have signed that cover off** (VR-ART, Q86, 2026-12-28).
- [ ] Every check green on `dev`: `pnpm -r build`, `pnpm lint`, `pnpm test`, `pnpm math:validate`, `pnpm golden`,
  `pnpm golden:viking` (both `same`).
- [ ] `dev` is pushed, and you have said "release".
- [ ] AWS's Free plan and Railway's plan have not run out (the AWS Free plan ends six months after sign-up, step 36).
- [ ] **You accept that the platform cannot be rolled back past this release** (§ 8). It adds migration 009.

**Two windows, and never mix them.** Window **A** is for AWS, as `rfs-admin`. Window **B** (§ 5 only) loads the invoker's keys. If
the invoker's file was ever loaded in window A, close it and open another: those keys win over yours.

In window A, from the repository's folder:

```powershell
git checkout dev; git pull --ff-only; git status --short; git log --oneline -1
```
Expect: no changed file, and the commit you mean to release.

```powershell
Remove-Item Env:AWS_ACCESS_KEY_ID, Env:AWS_SECRET_ACCESS_KEY, Env:AWS_SESSION_TOKEN -ErrorAction SilentlyContinue; aws sts get-caller-identity --query Arn --output text
```
Expect: `arn:aws:iam::950566359332:user/rfs-admin`. **Anything else: stop.**

```powershell
$region = 'ap-southeast-2'; $fn = 'rfs-viking-raid'; $acct = '950566359332'; $work = "$env:TEMP\rfs-viking"
```
(Set these again if you close the window.)

## 1 · The package

Built in Docker (Linux), like Synth Run's. The build validates the maths twice, checks that the packaged maths is the
repository's byte for byte, and makes the package itself play Viking Raid's golden. If any of that fails, there is no image.

```powershell
docker build --target slot --build-arg RFS_GAME=viking-raid -t rfs-lambda-build-viking .
```
Expect, among its lines: `the package plays the game's golden — spin hash same, maths hash same`, and no `REFUSED`.
(Docker may say `CACHED` instead: nothing changed since it last passed.)

```powershell
if (Test-Path $work) { Remove-Item -Recurse -Force $work }; New-Item -ItemType Directory $work | Out-Null
```
```powershell
$c = docker create rfs-lambda-build-viking; docker cp "${c}:/repo/.lambda/viking-raid" "$work\pkg"; docker rm $c | Out-Null
```
```powershell
tar.exe -a -c -f "$work\viking-raid.zip" -C "$work\pkg" viking-raid LAMBDA.json
```
(`tar.exe`, not `Compress-Archive`: that one writes `\` into the names, which Linux cannot read; step 36.)

```powershell
tar.exe -t -f "$work\viking-raid.zip" | Select-String 'lambda.js|freeGames.json|LAMBDA.json'
```
Expect three lines: `viking-raid/math/freeGames.json`, `viking-raid/service/dist/lambda.js` and `LAMBDA.json`, with `/`, not `\`.

## 2 · The role and the log group

The log group first, so that no group with unlimited keeping is ever made.

```powershell
aws logs create-log-group --log-group-name "/aws/lambda/$fn" --region $region
```
```powershell
aws logs put-retention-policy --log-group-name "/aws/lambda/$fn" --retention-in-days 7 --region $region
```
```powershell
'{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' | Out-File -Encoding ascii "$work\trust.json"
```
```powershell
aws iam create-role --role-name "$fn-exec" --assume-role-policy-document "file://$work\trust.json" --query Role.Arn --output text
```
Expect: `arn:aws:iam::950566359332:role/rfs-viking-raid-exec`.

```powershell
aws iam attach-role-policy --role-name "$fn-exec" --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
```
Wait about 15 seconds: a new role takes a moment to be known.

## 3 · The function and its address

The same settings as Synth Run's: Node 22, 256 MB, 3 seconds, **no environment variable** (so the forced-stops gate is shut).

```powershell
aws lambda create-function --function-name $fn --runtime nodejs22.x --architectures x86_64 --memory-size 256 --timeout 3 --handler viking-raid/service/dist/lambda.handler --role "arn:aws:iam::${acct}:role/$fn-exec" --zip-file "fileb://$work\viking-raid.zip" --region $region --query "{State:State,Sha:CodeSha256}"
```
If it says the role *cannot be assumed by Lambda*, wait 15 seconds and run it again.

```powershell
aws lambda wait function-active-v2 --function-name $fn --region $region
```
```powershell
aws lambda get-function-configuration --function-name $fn --region $region --query "{State:State,Sha:CodeSha256,Env:Environment,Timeout:Timeout,Memory:MemorySize}"
```
Expect: `Active`, `Env` null, 3, 256.

```powershell
[Convert]::ToBase64String([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes("$work\viking-raid.zip")))
```
Expect: **the same text as `Sha`**. What is in AWS is the file you built. Write it down: it is the way back later.

```powershell
aws lambda create-function-url-config --function-name $fn --auth-type AWS_IAM --region $region --query "{Url:FunctionUrl,Auth:AuthType}"
```
Expect `AWS_IAM`. **Never `NONE`:** that would let anyone call it.

```powershell
$url = (aws lambda get-function-url-config --function-name $fn --region $region --query FunctionUrl --output text).TrimEnd('/'); $url
```
Keep this address for §§ 5 and 7. It is without the last `/`.

```powershell
curl.exe -s -o NUL -w "%{http_code}`n" "$url/slot/viking-raid/config"
```
Expect **403**: an unsigned call is refused. **200 means it is open to the world: go to § 8 and delete the address.**

## 4 · The platform's key may call the new function too

The user `rfs-platform-invoker` keeps its key. It gets a SECOND inline policy, for this function only. Synth Run's policy,
`rfs-invoke-synth-run`, is **not opened or changed**, so nothing here can break the live game.

**Two statements, with two different conditions.** AWS wants both permissions, and step 36 measured that one statement holding
both actions under `lambda:FunctionUrlAuthType` is refused most of the time. `InvokeFunction` needs its own condition,
`lambda:InvokedViaFunctionUrl`.

```powershell
@"
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "InvokeViaFunctionUrl", "Effect": "Allow", "Action": "lambda:InvokeFunctionUrl",
      "Resource": "arn:aws:lambda:${region}:${acct}:function:$fn",
      "Condition": { "StringEquals": { "lambda:FunctionUrlAuthType": "AWS_IAM" } } },
    { "Sid": "InvokeOnlyThroughTheUrl", "Effect": "Allow", "Action": "lambda:InvokeFunction",
      "Resource": "arn:aws:lambda:${region}:${acct}:function:$fn",
      "Condition": { "Bool": { "lambda:InvokedViaFunctionUrl": "true" } } }
  ]
}
"@ | Out-File -Encoding ascii "$work\invoke.json"; Get-Content "$work\invoke.json" | Select-String Resource
```
Expect two lines, both ending `ap-southeast-2:950566359332:function:rfs-viking-raid"`.

```powershell
aws iam put-user-policy --user-name rfs-platform-invoker --policy-name rfs-invoke-viking-raid --policy-document "file://$work\invoke.json"
```
```powershell
aws iam list-user-policies --user-name rfs-platform-invoker --query PolicyNames
```
Expect both: `rfs-invoke-synth-run` and `rfs-invoke-viking-raid`.

## 5 · The real function, from your PC, before any player

**Window B**, a new PowerShell in the repository's folder. It loads the invoker's keys, so use it for this and nothing else.
The platform runs here in memory: no real player, no real database.

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass; . $HOME\.rfs\aws-invoker.ps1
```
```powershell
$env:SLOT_SERVICES = "$env:SLOT_SERVICES,viking-raid=PASTE-THE-ADDRESS-FROM-SECTION-3"; pnpm platform
```
Expect at its start: `slot signing: ON` and `catalog: 2 game(s) — synth-run, viking-raid`.

In a third window: `pnpm dev`, then http://localhost:5173/. Play Viking Raid and Synth Run, a few spins each.
- If Viking Raid answers with an error in the first minutes, wait: IAM took up to 25 seconds to give a permission (step 36).
- In the browser's console, `window.spinSource.debugForceOffsets([16,10,6,9,9])`, then SPIN: it must be **refused**, and the bet not
  taken. **If it plays, stop:** the gate is open.

Then stop all of it and **close window B**.

## 6 · `main` moves: the new platform and the new client

**From here players are affected.** Check that nobody is playing (every tab of the game closed), as at every release.
Viking Raid is still invisible after this section: production does not have its address yet.

```powershell
git checkout main; git merge --ff-only dev; git push origin main; git checkout dev
```
Railway now builds the platform and the client. Wait until both say **Success**.

In the platform's deploy log, expect: `applying 009_game_state.sql`, `catalog: 1 game(s) — synth-run`, `slot signing: ON`.

**Live check 1, Synth Run, exactly as before:**
- [ ] https://royal-fortune-slot.up.railway.app/ opens; the lobby shows Synth Run and **no Viking Raid**;
- [ ] an existing player still has his balance, level and name;
- [ ] five spins; the balance is right after each; the paytable opens;
- [ ] no error in the browser's console or the platform's log.

**If any of these fails, stop here** and do not do § 7.

## 7 · Viking Raid appears

One setting. **Railway's dashboard → the project → the `platform` service → Variables → `SLOT_SERVICES` → edit.** Do not replace
what is there: go to its END and add, with no space:

```text
,viking-raid=PASTE-THE-ADDRESS-FROM-SECTION-3
```
It then reads `synth-run=https://….on.aws,viking-raid=https://….on.aws`. Look at the staged change (**Details**: one variable, one
service), then **Deploy**. The platform restarts; an open game reconnects by itself.

In the log, expect `catalog: 2 game(s) — synth-run, viking-raid`.

**Live check 2, Viking Raid, as a new player** (a private browser window):
- [ ] the lobby shows both games, Synth Run first;
- [ ] its lobby tile: today that is the platform's plain placeholder with the game's name (VR-ART leaves the card for later);
- [ ] Viking Raid opens on **its own art**: cover, reels, scatter, the counter's plate;
- [ ] the paytable: its own pays, and RULES with its FREE GAMES section (8, then 5 more);
- [ ] ten spins; after each, balance = before − bet + win;
- [ ] in the platform's log each spin is `SETTLED · viking-raid`;
- [ ] a phone, and Safari if you can: the pictures are WebP since step 101, and nobody has looked at them there yet;
- [ ] Synth Run again: two spins.

**A free-games trigger cannot be forced in production**, and must not be. It comes about once in 89 spins at the bet you play. If you
want to see one live, use autoplay; then leave in the middle and come back: the games must still be there.

**Then:** write `docs/releases/<date>.md` (both `CodeSha256`, the commits, what you saw), and update the board and CLAUDE.md.

## 8 · The way back

| what is wrong | do |
|---|---|
| **Viking Raid misbehaves** (the usual case) | Railway → `platform` → Variables → `SLOT_SERVICES`: delete `,viking-raid=…` from the end → Deploy. It leaves the lobby at once; Synth Run is untouched. **A player's waiting free games are kept** in the database and are there when the game returns |
| **Its Lambda's code is wrong** | take it out of the lobby as above; fix; repeat § 1, then the two commands below |
| **The address answers without a signature** (§ 3) | `aws lambda delete-function-url-config --function-name rfs-viking-raid --region ap-southeast-2` |
| **The client is wrong** | Railway → `client` → the previous deployment → ⋮ → Rollback. Safe: an old client works with the new platform (proved at step 89) |
| **The platform is wrong** | **DO NOT use Rollback.** The database is at migration 009, and the old platform refuses to start on a database newer than itself (`storage/migrate.ts`). Fix it on `dev` and release forward |

```powershell
aws lambda update-function-code --function-name rfs-viking-raid --zip-file "fileb://$work\viking-raid.zip" --region ap-southeast-2 --query CodeSha256
```
```powershell
aws lambda wait function-updated-v2 --function-name rfs-viking-raid --region ap-southeast-2
```

**To remove everything this runbook made in AWS** (only when Viking Raid is out of `SLOT_SERVICES`):

```powershell
aws lambda delete-function --function-name rfs-viking-raid --region ap-southeast-2; aws iam delete-user-policy --user-name rfs-platform-invoker --policy-name rfs-invoke-viking-raid; aws iam detach-role-policy --role-name rfs-viking-raid-exec --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole; aws iam delete-role --role-name rfs-viking-raid-exec; aws logs delete-log-group --log-group-name /aws/lambda/rfs-viking-raid --region ap-southeast-2
```
Every name in it ends in `viking-raid` or is the new policy. **Read it before you press Enter.**
