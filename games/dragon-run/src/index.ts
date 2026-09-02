// @game/dragon-run — the first slot, as one vertical slice (ARCHITECTURE §3).
// Later this folder splits into math/, assets/, client/ and service/, each with
// its own owner. Right now it is an empty Tier 3 package whose only job is to
// exist so the dependency direction (games may import the kernel, never the
// reverse) is real and testable from step 00.
export {};
