// The tier rule (ARCHITECTURE §4). Dependencies point inward only:
//   Tier 3 (games/) → Tier 2 (packages/) → Tier 1 (client/src/core, contracts).
// A game may import shared code. Shared code must NEVER import a game.
//
// pnpm already blocks this at install time (a package can only import what its
// own package.json declares). This lint rule exists on top of that for one
// reason: when it fails, the message says *why* — clearer than a module
// resolution error. It is scoped to every tier that is forbidden to reach
// outward — all shared code (Tier 1 & 2) and the services, which reach games
// over HTTP and never by import. It deliberately does NOT cover games/,
// because a game is the one tier allowed to import inward.
//
// VERIFY THIS RULE WITH `pnpm lint` (i.e. `eslint .`), never by passing a file
// path to eslint directly. An explicit path forces linting regardless of file
// discovery; `eslint .` is what actually runs in CI and what a mistake would
// slip past. The base block below exists precisely so directory traversal can
// never silently skip a .ts file and let a game import through unlinted.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Don't lint build output or dependencies.
  { ignores: ['**/dist/**', '**/node_modules/**'] },

  // Base: make EVERY TypeScript file lintable with the TS parser. No rules —
  // its only job is to guarantee `eslint .` discovers and parses .ts files
  // everywhere, so the scoped rule below can never be silently skipped because
  // traversal didn't pick a file up.
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tseslint.parser },
  },

  // The one rule this step exists to add. Applies to everything that must not
  // reach into a game — never to games/ themselves.
  {
    files: [
      'client/src/core/**/*.ts', // Tier 1 — the kernel
      'packages/*/src/**/*.ts',  // Tier 1 & 2 — shared code
      'services/*/src/**/*.ts',  // reaches games over HTTP, never by import
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@game/*', '**/games/**'],
              message:
                'Tier violation: shared code (Tier 1/2) and services must not import from a game (Tier 3). Dependencies point inward only. See ARCHITECTURE.md §4.',
            },
          ],
        },
      ],
    },
  },
);
