// client/test/kernelNamesNoGame.test.ts — STEP 93 (ARCHITECTURE §6.7; CLAUDE.md:
// "Any `if` in the kernel naming a game or a feature is a bug").
//
// Today: parses every file under client/src and fails if an identifier or a text
// (a string, a template) names a game that exists under games/, or a feature
// (free games, scatter, retrigger, bonus). COMMENTS ARE NOT READ: they may say why.
// It also holds each game's own client code to the two kernel files it may import.
// Later: a new game is covered the day its folder exists, with no edit here.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const CLIENT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GAMES = resolve(CLIENT, '..', 'games');
const games = readdirSync(GAMES, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
/** 'viking-raid' → viking-raid, vikingRaid, VIKING_RAID, "Viking Raid". */
const GAME = new RegExp(games.map((g) => g.split('-').join('[-_ ]?')).join('|'), 'i');
const FEATURE = /free[-_ ]?(game|spin)|scatter|retrigger|bonus/i;

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.ts$/.test(e.name) ? [join(dir, e.name)] : []));

/** Every identifier and every piece of text in a source, comments left out. */
function words(name: string, source: string): { text: string; line: number }[] {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.ES2022, true);
  const out: { text: string; line: number }[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n) || ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      out.push({ text: n.text, line: file.getLineAndCharacterOfPosition(n.getStart()).line + 1 });
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  return out;
}
const named = (name: string, source: string): string[] =>
  words(name, source).filter((w) => GAME.test(w.text) || FEATURE.test(w.text)).map((w) => `${name}:${String(w.line)} "${w.text.slice(0, 60)}"`);

/** What a game's own client code may reach: its own folder, and these two kernel files. */
const ALLOWED = ['core/gameClient', 'core/money'].map((f) => join(CLIENT, 'src', f));
function strays(path: string, source: string, own: string): string[] {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.ES2022, true);
  const out: string[] = [];
  const visit = (n: ts.Node): void => {
    const from = (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier !== undefined ? n.moduleSpecifier
      : ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword ? n.arguments[0]
      : ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument) ? n.argument.literal
      : undefined;
    if (from !== undefined) {
      const spec = ts.isStringLiteralLike(from) ? from.text : '(computed)';
      const target = resolve(dirname(path), spec).replace(/\.ts$/, '');
      const inTest = !relative(join(own, 'test'), path).startsWith('..');
      const fine = (inTest && spec.startsWith('node:')) || (spec.startsWith('.') && (!relative(own, target).startsWith('..') || ALLOWED.includes(target)));
      if (!fine) out.push(`${relative(GAMES, path)} imports ${spec}`);
    }
    ts.forEachChild(n, visit);
  };
  visit(file);
  return out;
}

test('THE KERNEL NAMES NO GAME AND NO FEATURE', () => {
  const src = join(CLIENT, 'src');
  const found = files(src).flatMap((f) => named(relative(CLIENT, f), readFileSync(f, 'utf8')));
  assert.deepEqual(found, []);
});

test('…and the check can fail: a game, a feature, in code and in text; a comment is allowed', () => {
  const g = games[0];
  assert.equal(named('x.ts', `if (gameId === '${g}') go();`).length, 1);
  assert.equal(named('x.ts', 'const freeGamesLeft = 1;').length, 1);
  assert.equal(named('x.ts', 'log(`scatter ${n}`);').length, 1);
  assert.equal(named('x.ts', `// ${g}: free games\nconst a = 1;`).length, 0);
});

test("a game's own client code imports only its own files, core/gameClient and core/money", () => {
  const found = games.flatMap((g) => {
    const own = join(GAMES, g, 'client');
    return existsSync(own) ? files(own).flatMap((f) => strays(f, readFileSync(f, 'utf8'), own)) : [];
  });
  assert.deepEqual(found, []);
});

test('…and that check can fail: the screen, another game, a package, a computed import', () => {
  const own = join(GAMES, 'a-game', 'client');
  const at = join(own, 'index.ts');
  const bad = (code: string): number => strays(at, code, own).length;
  assert.equal(bad("import type { GameKernel } from '../../../client/src/core/gameClient';\nimport { x } from './screen';"), 0);
  assert.equal(bad("import { GameScreen } from '../../../client/src/game/GameScreen';"), 1);
  assert.equal(bad("export { y } from '../../another/client/index';"), 1);
  assert.equal(bad("import * as PIXI from 'pixi.js';"), 1);
  assert.equal(bad('void import(name);'), 1);
  assert.equal(bad("import { test } from 'node:test';"), 1, 'Node is for its tests only');
  assert.equal(strays(join(own, 'test', 'a.test.ts'), "import { test } from 'node:test';", own).length, 0);
});
