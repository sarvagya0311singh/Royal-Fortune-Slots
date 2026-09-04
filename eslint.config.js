// The tier rule (ARCHITECTURE §4). Dependencies point inward only:
//   Tier 3 (games/) → Tier 2 (packages/) → Tier 1 (client/src/core, contracts).
//
// THE RULE IS A DENY-BY-DEFAULT. No file anywhere in this repository may
// import `@game/*` or reach into `games/` by path. Not the kernel, not
// `client/src/ui`, not a service, not a game, not main.ts — nothing.
//
// It used to be an allow-list: three globs naming the tiers that were
// forbidden to reach outward. That shape has a failure mode built into it —
// every new folder is unguarded until somebody remembers to add it. It had
// already happened once (a game import from `packages/` or `services/` slipped
// through until step 00's review), and `client/src/ui` at step 02 plus
// `lobby/` and `router/` at steps 03 and 05 would each have re-opened the same
// hole. Inverting it means a new folder is guarded the moment it exists.
//
// Nothing legitimately imports a game today, so denying everywhere costs
// nothing right now. At step 05 exactly ONE exception is added: the registry
// file whose entire job is naming the games the client can route to. One
// deliberate, visible exception is easier to review than an allow-list that
// grows quietly and gets forgotten.
//
// pnpm already blocks the same thing at install time (a package can only
// import what its own package.json declares). This rule exists on top of that
// because when it fails, the message says *why* — clearer than a module
// resolution error.
//
// VERIFY THIS RULE WITH `pnpm lint` (i.e. `eslint .`), never by passing a file
// path to eslint directly. An explicit path forces linting regardless of file
// discovery; `eslint .` is what actually runs and what a mistake would slip
// past. The rule now lives on the same universal block that guarantees every
// .ts file is discovered and parsed, so the rule's reach and the parser's
// reach can no longer drift apart — they are the same block.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Don't lint build output or dependencies.
  { ignores: ['**/dist/**', '**/node_modules/**'] },

  // Every TypeScript file in the repository: parsed, and denied any import of
  // a game. One block, so nothing can be guarded for parsing but not for the
  // rule.
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: { parser: tseslint.parser },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@game/*', '**/games/**'],
              message:
                'Tier violation: nothing may import a game (Tier 3). Dependencies point inward only — games import shared code, never the reverse. This is deny-by-default; the single exception is the game registry, added at step 05. See ARCHITECTURE.md §4.',
            },
          ],
        },
      ],
    },
  },
);
