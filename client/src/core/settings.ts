// client/src/core/settings.ts — the player's settings ON THIS DEVICE. Step 57.
//
// Today: ONE setting, SOUND (on or off), chosen in the SETTINGS popup. The game
// has no audio yet, so nothing plays or mutes by it: the popup writes it and
// shows it. Later: the audio step READS it (`get().sound`) and follows changes
// (`subscribe`) — it never needs to know where the value lives.
//
// WHY ON THE DEVICE, NOT ON THE SERVER (the owner's brief): sound is a fact
// about this browser on this machine — the same player may want sound on a
// laptop and off on a phone in a meeting. It moves no money, the server has no
// use for it, and keeping it here needs no contract, route or migration. One
// localStorage key, `rfs.sound`, holding 'on' or 'off'; anything else (or
// nothing) is the default, ON.
//
// IF localStorage THROWS (storage disabled, a private window that refuses
// writes, a full quota), the setting still works for this page: the value lives
// in memory and the failure is logged once. It is then forgotten on reload,
// which is the only honest outcome without storage.
//
// WHY ITS OWN FILE, IN core/: it is not UI (the popup is one reader; audio will
// be another) and it is not the server's. Not a settings framework: one value,
// three functions (CLAUDE.md "Do not").
import { log } from './log';

/** The one key this module owns in localStorage. */
export const SOUND_KEY = 'rfs.sound';

export interface DeviceSettings {
  /** Sound on (the default) or off. */
  readonly sound: boolean;
}

export interface Settings {
  get(): DeviceSettings;
  /** Change it: kept on the device at once, and every subscriber told. */
  set(next: DeviceSettings): void;
  /** Called on every change; returns the unsubscriber. */
  subscribe(listener: (settings: DeviceSettings) => void): () => void;
}

/** The storage this page has, or null if even asking for it throws. */
function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Build the settings over `storage` (the page's localStorage by default; a test passes its own). */
export function createSettings(storage: Storage | null = deviceStorage()): Settings {
  let warned = false;
  const warnOnce = (what: string, error: unknown): void => {
    if (warned) return;
    warned = true;
    log.error(`[settings] ${what} failed (${error instanceof Error ? error.message : String(error)}) — sound is kept for this page only and forgotten on reload.`);
  };

  let sound = true; // the default: ON
  if (storage === null) {
    warnOnce('opening localStorage', new Error('not available'));
  } else {
    try {
      const stored = storage.getItem(SOUND_KEY);
      if (stored === 'off') sound = false;
    } catch (error) {
      warnOnce('reading localStorage', error);
    }
  }

  const listeners = new Set<(settings: DeviceSettings) => void>();
  return {
    get: () => ({ sound }),
    set(next: DeviceSettings): void {
      if (next.sound === sound) return;
      sound = next.sound;
      if (storage !== null) {
        try {
          storage.setItem(SOUND_KEY, sound ? 'on' : 'off');
        } catch (error) {
          warnOnce('writing localStorage', error);
        }
      }
      for (const listener of listeners) listener({ sound });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
