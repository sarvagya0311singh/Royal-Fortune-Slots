// tools/release-check/pack.ts — is every picture of a game's pack ITS OWN, FINAL ART?
//
// Today: `packProblems(gamesDir, game)` reads the game's asset manifest and the files it
// names, and lists every picture that is a stand-in or a placeholder: by what the
// manifest says (its `standIn` mark, licence, source, note) AND by the bytes, compared
// with every other game's files, because a mark can be deleted and a copied file cannot
// hide. `index.ts` prints the list. Later: the same, for every new game.
//
// WHY ITS OWN FILE: the tests run it on made-up packs (`test/pack.test.ts`).
// WHY IN `tools/`: it reads a game by PATH and names none (the tier rule), like
// math-validate. IT DOES NOT JUDGE ART: only whether these are somebody else's pictures.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Asset {
  readonly id: string;
  readonly path?: string;
  readonly atlas?: string;
  readonly licence?: string;
  readonly source?: string;
  readonly note?: string;
  readonly standIn?: boolean;
}
interface Manifest {
  readonly basePath: string;
  readonly standIns?: string;
  readonly atlases?: Readonly<Record<string, Readonly<Record<string, string>>>>;
  readonly assets: readonly Asset[];
}

const NOT_FINAL = /placeholder|stand-?ins?\b/i;
const PICTURE = /\.(png|jpe?g|webp|avif)$/i;
const sha = (file: string): string => createHash('sha256').update(readFileSync(file)).digest('hex');

/** Does the game's own client code (its tests aside) call the seam's `setPlate`? ARCHITECTURE §6.7. */
function writesOnThePlate(client: string): boolean {
  if (!existsSync(client)) return false;
  return readdirSync(client).some((f) => f.endsWith('.ts') && readFileSync(join(client, f), 'utf8').includes('.setPlate('));
}

export interface PackReport {
  readonly pictures: number;
  /** One line a problem: the id, a colon, what is wrong. Empty = may be released. */
  readonly problems: readonly string[];
}

/** `required`: the ids this game may not be released without, each with the reason (`required.json`). */
export function packProblems(gamesDir: string, game: string, required: Readonly<Record<string, string>> = {}): PackReport {
  const pack = join(gamesDir, game, 'assets');
  const manifestFile = join(pack, 'manifest.json');
  if (!existsSync(manifestFile)) return { pictures: 0, problems: [`${game}: it has no assets/manifest.json`] };
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8')) as Manifest;
  // `basePath` is the address the client asks for ("assets/v1/"); on disk it is below `assets/`.
  const folder = manifest.basePath.replace(/^assets\//, '');
  const problems: string[] = [];

  /** Every picture of every OTHER game, by its bytes. */
  const others = new Map<string, string>();
  for (const other of readdirSync(gamesDir)) {
    const dir = join(gamesDir, other, 'assets');
    if (other === game || !existsSync(dir)) continue;
    for (const file of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (PICTURE.test(file)) others.set(sha(join(dir, file)), `${other}'s ${file.replaceAll('\\', '/')}`);
    }
  }

  /** The files a picture is drawn from: both lanes of its own file, or of its sheet. */
  const filesOf = (asset: Asset): string[] => {
    if (asset.path !== undefined) return [asset.path, asset.path.replace(/(\.[^.]+)$/, '@2x$1')];
    const sheets = Object.values(manifest.atlases?.[asset.atlas ?? ''] ?? {});
    return sheets.map((json) => {
      const file = join(pack, folder, json);
      return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { meta: { image: string } }).meta.image : json;
    });
  };

  if (manifest.standIns !== undefined) problems.push('the manifest: it says itself that the pack holds stand-ins ("standIns")');
  if (manifest.assets.length === 0) problems.push('the manifest: it lists no picture at all');
  for (const asset of manifest.assets) {
    const say = (what: string): void => {
      problems.push(`${asset.id}: ${what}`);
    };
    if (asset.standIn === true) say('marked "standIn"');
    for (const field of ['licence', 'source'] as const) {
      const text = (asset[field] ?? '').trim();
      if (text === '') say(`no ${field}`);
      else if (NOT_FINAL.test(text)) say(`its ${field} says it is not final: "${text.slice(0, 80)}"`);
    }
    if (NOT_FINAL.test(asset.note ?? '')) say('its note says it is not final');
    const files = filesOf(asset);
    if (files.length === 0) say('no file and no sheet');
    for (const name of files) {
      const file = join(pack, folder, name);
      if (!existsSync(file)) {
        say(`${name} does not exist`);
        continue;
      }
      const twin = others.get(sha(file));
      if (twin !== undefined) say(`${name} is, byte for byte, ${twin}`);
    }
  }
  // A picture that is MISSING is in no manifest. The kernel draws `game.plate` only if the pack
  // has it (client/src/ui/GamePlate.ts), so a game whose own code writes on the plate would go
  // live with bare text and no error anywhere.
  if (writesOnThePlate(join(gamesDir, game, 'client')) && !manifest.assets.some((a) => a.id === 'game.plate')) {
    problems.push("game.plate: missing, and this game's own code writes on it (setPlate)");
  }
  // STEP 107: the same silence for any optional picture the owner made a condition of the release.
  for (const [id, why] of Object.entries(required)) {
    if (!manifest.assets.some((a) => a.id === id)) problems.push(`${id}: missing, and ${why}`);
  }
  return { pictures: manifest.assets.length, problems };
}
