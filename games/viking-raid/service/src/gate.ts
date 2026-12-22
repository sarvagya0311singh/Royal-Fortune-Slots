// games/viking-raid/service/src/gate.ts — the service refuses to start on maths the
// validator rejects.
//
// Today: `index.ts` calls it before it loads the maths. Later: unchanged. A Lambda
// never runs it (it has no start, and tools/ is not in a package); its packaging
// step runs the same validator instead.
//
// WHY A SPAWNED COMMAND: tools/math-validate is a script, not a module. It prints
// its verdict and exits; importing it would end this process. Its own output is
// shown unchanged, because that output is the explanation.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { createLogger } from '@rfs/server-log';

import { MATH_DIR, REPO_ROOT } from './config.js';

const log = createLogger('slot:gate');
const VALIDATOR = join(REPO_ROOT, 'tools', 'math-validate', 'index.ts');

/** Run the validator over this game's math folder. Returns only if every rule passed. */
export function gateOrExit(): void {
  if (!existsSync(VALIDATOR)) {
    log.error(`[slot:gate] cannot find the math validator at ${VALIDATOR}. This service does not start on maths nothing has checked.`);
    process.exit(1);
  }
  const started = Date.now();
  const result = spawnSync(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', VALIDATOR, MATH_DIR],
    { encoding: 'utf8' },
  );
  if (result.error !== undefined) {
    log.error(`[slot:gate] could not run the validator: ${String(result.error)}`);
    process.exit(1);
  }
  if (result.status === 0) {
    const rules = /(\d+) rules checked/.exec(result.stdout)?.[1] ?? '?';
    log.boot(() => `math validated — ${rules} rules, all pass (${String(Date.now() - started)} ms)`);
    return;
  }
  log.error('[slot:gate] THE MATH IS INVALID. This service will not start.\n');
  process.stderr.write(result.stdout);
  process.stderr.write(result.stderr);
  process.exit(1);
}
