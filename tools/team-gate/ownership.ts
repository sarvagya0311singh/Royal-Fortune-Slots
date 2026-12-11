// tools/team-gate/ownership.ts — THE OWNERSHIP MAP, READ THE ONE WAY. Step 74.
//
// Today: loads `docs/team/ownership.json` (owner → list of path patterns),
// refuses a malformed pattern, says which owner(s) a path belongs to, and says
// whether two patterns could ever match the same path. Used by both checks in
// this folder: `pnpm gate` (index.ts) and `pnpm ownership` (coverage.ts).
// Later: unchanged in shape when the mathematician, backend and frontend get role
// files (P3) — they are already owners in the map; adding the artist, qa or
// devops is adding a key to the JSON, not code here.
//
// WHY ITS OWN FILE and not inside index.ts: two commands must read the map with
// the SAME matching rules, or "the gate passed" and "the map is complete" could
// be answering two different questions.
//
// THE PATTERN LANGUAGE — deliberately tiny, so a person can read it as a rule:
//   - a pattern is path segments joined by `/`, relative to the repository root;
//   - `*` inside a segment matches any characters except `/` (games/*/math/**);
//   - `?` matches exactly one character except `/` (????-??-?? is a date);
//   - `**` may only be the LAST segment and means "one or more segments below",
//     i.e. every file under that folder (docs/board/**);
//   - anything else is literal. `[`, `]`, `{`, `}`, `\`, `.`/`..` segments and a
//     lone `**` are REFUSED, so no pattern can silently mean something else and
//     no owner can be "everything".
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const REPO = join(import.meta.dirname, '..', '..');
export const MAP_PATH = 'docs/team/ownership.json';

export type OwnershipMap = Map<string, string[]>;

/** Parse the map's JSON text. Keys starting with `//` are notes for people. Throws, naming the fault. */
export function parseMap(text: string, source: string): OwnershipMap {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`${source} is not valid JSON: ${(e as Error).message}`);
  }
  const owners = (raw as { owners?: unknown }).owners;
  if (typeof owners !== 'object' || owners === null || Array.isArray(owners)) {
    throw new Error(`${source} must have an "owners" object: owner name → list of path patterns`);
  }
  const map: OwnershipMap = new Map();
  for (const [owner, patterns] of Object.entries(owners)) {
    if (owner.startsWith('//')) continue;
    if (!Array.isArray(patterns) || patterns.some((p) => typeof p !== 'string')) {
      throw new Error(`${source}: owner "${owner}" must map to a list of strings`);
    }
    for (const p of patterns as string[]) {
      const fault = patternFault(p);
      if (fault) throw new Error(`${source}: owner "${owner}", pattern "${p}": ${fault}`);
    }
    map.set(owner, patterns as string[]);
  }
  if (!map.has('lead')) throw new Error(`${source} has no "lead" owner — the owner's own paths must be listed too`);
  return map;
}

/** The map as it is in the working tree. */
export function loadMap(): OwnershipMap {
  return parseMap(readFileSync(join(REPO, MAP_PATH), 'utf8'), MAP_PATH);
}

/** The map as it was committed at `rev` — so an agent cannot grant itself a path by editing the map. */
export function loadMapAt(rev: string): OwnershipMap {
  let text: string;
  try {
    text = execFileSync('git', ['show', `${rev}:${MAP_PATH}`], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    throw new Error(`${MAP_PATH} does not exist at ${rev} — the gate judges an agent by the map committed at its base`);
  }
  return parseMap(text, `${MAP_PATH} at ${rev}`);
}

function patternFault(p: string): string | null {
  if (p === '') return 'empty';
  if (p.startsWith('/') || p.endsWith('/')) return 'no leading or trailing "/" — write folder/** for a folder';
  if (/[[\]{}\\]/.test(p)) return 'only * ? and a final ** are supported';
  const segs = p.split('/');
  if (segs.some((s) => s === '' || s === '.' || s === '..')) return 'empty, "." or ".." segment';
  if (segs.length === 1 && segs[0] === '**') return 'a lone ** would own everything; list the folders';
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.includes('**') && !(s === '**' && i === segs.length - 1)) return '** is allowed only as the whole last segment';
  }
  return null;
}

function segmentRegex(seg: string): RegExp {
  const body = seg.replace(/[.+^$()|]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp(`^${body}$`);
}

/** Does `pattern` match the file `path`? */
export function matches(pattern: string, path: string): boolean {
  const ps = pattern.split('/');
  const fs = path.split('/');
  const deep = ps[ps.length - 1] === '**';
  const head = deep ? ps.slice(0, -1) : ps;
  if (deep ? fs.length <= head.length : fs.length !== head.length) return false;
  return head.every((seg, i) => segmentRegex(seg).test(fs[i]));
}

/** Every owner whose patterns match `path` (0 = unowned, 2+ = overlap). */
export function ownersOf(map: OwnershipMap, path: string): string[] {
  const found: string[] = [];
  for (const [owner, patterns] of map) if (patterns.some((p) => matches(p, path))) found.push(owner);
  return found;
}

/** Can two single segments (each with * and ?) match one common string? */
function segmentsIntersect(a: string, b: string): boolean {
  const memo = new Map<string, boolean>();
  const go = (i: number, j: number): boolean => {
    const key = `${String(i)},${String(j)}`;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    let r: boolean;
    if (i === a.length && j === b.length) r = true;
    else if (i < a.length && a[i] === '*') r = go(i + 1, j) || (j < b.length && go(i, j + 1));
    else if (j < b.length && b[j] === '*') r = go(i, j + 1) || (i < a.length && go(i + 1, j));
    else if (i === a.length || j === b.length) r = false;
    else r = (a[i] === '?' || b[j] === '?' || a[i] === b[j]) && go(i + 1, j + 1);
    memo.set(key, r);
    return r;
  };
  return go(0, 0);
}

/** Could some path match both patterns? Decided from the patterns alone, before any such file exists. */
export function patternsOverlap(a: string, b: string): boolean {
  const as = a.split('/');
  const bs = b.split('/');
  const aDeep = as[as.length - 1] === '**';
  const bDeep = bs[bs.length - 1] === '**';
  const ah = aDeep ? as.slice(0, -1) : as;
  const bh = bDeep ? bs.slice(0, -1) : bs;
  const n = Math.min(ah.length, bh.length);
  for (let i = 0; i < n; i++) if (!segmentsIntersect(ah[i], bh[i])) return false;
  if (aDeep && bDeep) return true;
  if (aDeep) return bh.length > ah.length;
  if (bDeep) return ah.length > bh.length;
  return ah.length === bh.length;
}

/** git, run in the repository, NUL-separated output split into paths. Its stderr is
 * captured, not printed: on Windows git warns "LF will be replaced by CRLF" for each
 * touched text file, which is noise in a pass/fail report (a real git failure still
 * throws, with the message). */
export function gitPaths(args: string[]): string[] {
  return execFileSync('git', [...args, '-z'], { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    .split('\0')
    .filter((p) => p !== '');
}
