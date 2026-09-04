// client/src/core — Tier 1, the client kernel (ARCHITECTURE §4, §6). Pixi app,
// layout, money formatting, the SpinSource transport contract, the spin FSM,
// the registry. Its defining property: it names no game. Search this folder for
// "dragon" and every hit would be a bug. The ESLint tier rule enforces that
// nothing here imports a game. The kernel's first real file is app.ts (step 01).
//
// This barrel still exports nothing, and that is honest: the client is an app,
// so no other package imports its kernel by name — main.ts reaches app.ts by
// relative path. A barrel re-exporting the kernel would be a guess about an
// importer that does not exist yet.
export {};
