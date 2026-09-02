// @rfs/platform — the stateful service that owns money and identity
// (ARCHITECTURE §5.1). Sessions, the catalog of games, the wallet, and round
// records all live behind here. Storage sits behind Repository interfaces from
// step 04 so the database (step 28) is one new class, not a rewrite. Empty now.
export {};
