// games/synth-run/service/test/definition.test.ts — what the slot service puts on
// the wire about its symbols. Step 64.
//
// Today: `DEFINITION.wilds` (the owner's ruling R3) is `['WILD']`, agrees with
// `symbols.json` read here on its own, and agrees with `WILD`, the evaluator's
// one substituting id. Later: every field step 11 projects gets its case here
// when something starts reading it.
//
// WHY ITS OWN FILE, beside the golden: the golden pins the roll and the score,
// and lists every module its run loads. This pins the PAYLOAD, which the
// golden does not hash, and runs in its own process (`node --test` gives each
// file one), so it adds nothing to the golden's module list.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// The BUILT service, as the golden reads it (`test` builds first).
import { MATH_DIR } from '../dist/config.js';
import { DEFINITION, WILD } from '../dist/math.js';

test("the ruling R3: DEFINITION.wilds is ['WILD']", () => {
  assert.deepEqual(DEFINITION.wilds, ['WILD']);
});

test('wilds is exactly the symbols.json ids whose substitutes is true, in that order (read here, independently)', () => {
  const file = JSON.parse(readFileSync(join(MATH_DIR, 'symbols.json'), 'utf8')) as {
    symbols: { id: string; substitutes: boolean }[];
  };
  const expected = file.symbols.filter((s) => s.substitutes).map((s) => s.id);
  assert.deepEqual(DEFINITION.wilds, expected);
});

test("the wire's wilds and the evaluator's WILD name the same symbol", () => {
  assert.deepEqual(DEFINITION.wilds, [WILD]);
});

test('a wild is in symbols, and has no paytable row (it pays nothing on its own)', () => {
  for (const wild of DEFINITION.wilds) {
    assert.ok(DEFINITION.symbols.includes(wild), `${wild} is in symbols`);
    assert.equal(DEFINITION.paytable[wild], undefined, `${wild} has no paytable row`);
  }
});

test('the payload still carries no pays / substitutes flags (only the ids)', () => {
  for (const id of DEFINITION.symbols) assert.equal(typeof id, 'string');
});
