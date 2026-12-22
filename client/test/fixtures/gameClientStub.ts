// client/test/fixtures/gameClientStub.ts — STEP 93 (ARCHITECTURE §6.7): A STAND-IN
// FOR A GAME's OWN CLIENT CODE, for tests only.
//
// Today: exercises every call the kernel offers and every moment it tells, for an
// invented game that owes some free rounds. `client/test/gameSeam.test.ts` drives
// it in Node; `RFS_GAME_CLIENT_STUB=<id>=test/fixtures/gameClientStub.ts pnpm dev`
// drives it in a browser. Later: Viking Raid's real client code (VR-3) is written
// against the same types; this file stays the seam's own test.
//
// NOT UNDER games/, so no build can ship it. Its state's shape is its own.
import { formatCoins } from '../../src/core/money.ts';
import type { AttachGameClient, SlotStateResponse, SupplyRulesSection } from '../../src/core/gameClient.ts';

/** What this invented game's service would keep: rounds left, the running figure, what the last round added. */
export interface StubState {
  readonly left: number;
  readonly running: number;
  readonly added: number;
}
const read = (state: unknown): StubState | null => {
  const s = state as Partial<StubState> | null;
  return s !== null && typeof s === 'object' && typeof s.left === 'number' ? { left: s.left, running: s.running ?? 0, added: s.added ?? 0 } : null;
};

/** STEP 97: a section for the invented game, or none when its data has no `rounds`. */
export const rulesSection: SupplyRulesSection = (gameData) => {
  const d = gameData as { picture?: unknown; rounds?: unknown } | null | undefined;
  if (typeof d?.picture !== 'string' || typeof d.rounds !== 'number') return null;
  return { picture: d.picture, title: 'ROUNDS', sentences: [`This game gives ${String(d.rounds)} rounds.`] };
};

export const attach: AttachGameClient = (kernel) => {
  let last: StubState | null = null;
  let due = false;
  const plate = (left: number): void => {
    kernel.setPlate(`ROUNDS LEFT: ${String(left)}`);
  };
  const go = (): void => {
    kernel.requestFreeRound();
  };
  const take = (entry: SlotStateResponse): void => {
    last = read(entry.state);
    due = entry.nextRound.kind === 'free';
  };
  return {
    entered(entry) {
      take(entry);
      if (!due || last === null) {
        kernel.holdControls(false);
        kernel.setPlate(null);
        return;
      }
      kernel.holdControls(true);
      plate(last.left);
      go(); // straight in: no popup
    },
    roundStarted() {
      if (!due || last === null) return;
      plate(last.left - 1);
      kernel.showTotal('RUNNING', last.running);
    },
    landed(result) {
      const now = read(result.state);
      if (now === null) return null;
      if (now.added > 0) kernel.stopAutoplay();
      if (now.added > 0 || result.free === true) kernel.holdControls(true);
      return { stageAOnly: true, winBox: result.free === true ? { label: 'RUNNING', from: last?.running ?? 0, to: now.running } : null, insteadOfLoss: now.added > 0 ? 'ROUNDS WON' : null };
    },
    rested(entry) {
      const wasDue = due;
      take(entry);
      const s = last;
      if (s === null) return;
      if (due) plate(s.left);
      if (s.added > 0 && !wasDue) {
        const bet = entry.nextRound.kind === 'free' ? entry.nextRound.totalBet : 0;
        kernel.popup({ title: 'ROUNDS WON', lines: [`${String(s.left)} ROUNDS`, `AT ${formatCoins(bet)}`], button: 'START', closed: go });
      } else if (s.added > 0) {
        kernel.popup({ title: `${String(s.added)} MORE`, lines: [], closeAfterMs: 1200, closed: go });
      } else if (due) {
        go();
      } else if (wasDue) {
        kernel.popup({
          title: 'DONE',
          lines: ['TOTAL', formatCoins(s.running)],
          button: 'COLLECT',
          closed: () => {
            kernel.setPlate(null);
            kernel.holdControls(false);
            kernel.showTotal('TOTAL', s.running);
          },
        });
      }
    },
  };
};
