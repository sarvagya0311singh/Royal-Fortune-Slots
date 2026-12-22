// client/src/game/gameClients.virtual.d.ts — STEP 93: the TYPE of the module
// client/vite.config.ts generates (ARCHITECTURE §6.7). It exists because tsc
// cannot see a module only Vite makes. Types only; nothing ships from here.
declare module 'virtual:rfs-game-clients' {
  export const gameClients: Readonly<Record<string, () => Promise<{ readonly attach: import('../core/gameClient').AttachGameClient }>>>;
}
