// games/dragon-run/service/src/gate.ts — the service refuses to start on maths
// that step 09's validator rejects.
//
// ---------------------------------------------------------------------------
// WHY THIS EXISTS AT ALL
// ---------------------------------------------------------------------------
//
// Step 09 handed this step the job by name, and deliberately did NOT wire the
// validator into `build`, because "nothing reads these files yet. Step 11 is the
// first consumer, and that is the step where this should be able to fail a
// startup."
//
// A service that serves a paytable with a wild in strip 1 is serving a game
// whose every win is unverifiable (§8.3). There is no safe degraded mode: the
// choice is serve-correct-maths or serve-nothing.
//
// ---------------------------------------------------------------------------
// A SPAWNED COMMAND, NOT A FUNCTION CALL — and what that costs
// ---------------------------------------------------------------------------
//
// `tools/math-validate/index.ts` is a top-level SCRIPT: it does all its work at
// module scope, prints, and calls `process.exit()`. It exports nothing.
// Importing it would run it and kill this process on the way past.
//
// Making it callable would mean one of:
//
//   * refactoring step 09's file to export a function — a change to a previous
//     step's deliverable, and not enough on its own: `tools/` is not a workspace
//     package, so this service could only reach it by a relative import across
//     four directory levels, which `rootDir: src` forbids and which no bundler
//     would follow into a Lambda zip either;
//   * promoting `tools/math-validate` to a workspace package — a structural
//     change nobody asked for, and the live half of surviving debt item 8.
//
// So: spawn it, and check the exit code. WHAT THAT COSTS, stated rather than
// glossed:
//
//   * ~150 ms at startup, once. Measured, and reported in the step doc.
//   * The six files are read TWICE at boot — once by the validator, once by
//     `math.ts`. Cheap, and the alternative is a validator that returns data,
//     which is a different tool.
//   * IT NEEDS `tools/` ON DISK and a Node that understands
//     `--experimental-strip-types`. This gate is therefore REPO-LOCAL: it
//     protects the process you start with `pnpm slot`. It is not deployable.
//
// That last cost is not a compromise; it is the seam being honest. **A Lambda
// has no "start".** Its equivalent gate is a DEPLOY-TIME check, and step 24
// built it: `pnpm deploy` (tools/slot-deploy) spawns the SAME validator with the
// SAME flags, once on this folder before it packages anything and once on the
// copy it packaged. Same program, same files, same verdict — so this gate and
// that one cannot disagree; they differ only in when they run. This file is
// left out of the Lambda package because nothing `lambda.ts` imports reaches
// it. WHICH PATH USES WHICH: `pnpm slot` → this gate, then module load.
// `pnpm deploy` → the deploy gate, then module load in a smoke invocation.
// A Lambda (and `pnpm slot:lambda`) → module load only, which is where §9.3's
// ceiling lives (math.ts).

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { MATH_DIR, REPO_ROOT } from './config.js';
// THE LOGGER (logging pass): the pass line on `boot`; the refusal through
// `log.error`, text unchanged and always printed — a silenced 'THE MATH IS
// INVALID' would be a behaviour change.
import { createLogger } from '@rfs/server-log';

const log = createLogger('slot:gate');

const VALIDATOR = join(REPO_ROOT, 'tools', 'math-validate', 'index.ts');

/**
 * Run the validator over this game's math folder. Returns only if it passed;
 * otherwise prints what the validator said and exits non-zero.
 *
 * **It prints the validator's own output verbatim rather than summarising it.**
 * Step 09's whole argument for hand-writing that tool was that the deliverable
 * IS the error message — a rule's reason, not a schema path. Reducing it here to
 * "math validation failed" would throw away the thing it was built for.
 */
export function gateOrExit(): void {
  if (!existsSync(VALIDATOR)) {
    log.error(
      `[slot:gate] cannot find the math validator at ${VALIDATOR}\n` +
        '  This service refuses to start unvalidated: serving maths nothing has checked is\n' +
        '  how a wild in strip 1 reaches a player. If you are running from a package that\n' +
        '  does not carry tools/, the gate belongs at DEPLOY time instead — see step 24.',
    );
    process.exit(1);
  }

  const started = Date.now();
  const result = spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', VALIDATOR, MATH_DIR],
    { encoding: 'utf8' },
  );
  const ms = Date.now() - started;

  if (result.error !== undefined) {
    log.error(`[slot:gate] could not run the validator: ${String(result.error)}`);
    process.exit(1);
  }

  if (result.status === 0) {
    const rules = /(\d+) rules checked/.exec(result.stdout)?.[1] ?? '?';
    log.boot(() => `math validated — ${rules} rules, all pass (${String(ms)} ms)`);
    return;
  }

  log.error('[slot:gate] THE MATH IS INVALID. This service will not start.\n');
  process.stderr.write(result.stdout);
  if (result.stderr.length > 0) process.stderr.write(result.stderr);
  log.error(
    '[slot:gate] Nothing is being served. Fix the data, or run `pnpm math:validate` to see\n' +
      '            this again without starting the service.',
  );
  process.exit(1);
}
