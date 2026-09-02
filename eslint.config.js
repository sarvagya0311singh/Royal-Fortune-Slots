// The tier rule (ARCHITECTURE §4). Dependencies point inward only:
//   Tier 3 (games/) → Tier 2 (packages/) → Tier 1 (client/src/core, contracts).
// A game may import the kernel. The kernel must NEVER import a game.
//
// pnpm already blocks this at install time (a package can only import what its
// own package.json declares). This lint rule exists on top of that for one
// reason: when it fails, the message says *why* — clearer than a module
// resolution error. It is scoped to kernel files only, so it can never fire on
// a game legitimately importing inward.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Don't lint build output or dependencies.
  { ignores: ['**/dist/**', '**/node_modules/**'] },

  // The one rule this step exists to add. Applies only to the kernel.
  {
    files: ['client/src/core/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@game/*', '**/games/**'],
              message:
                'Tier violation: client/src/core (the kernel, Tier 1) must not import from a game (Tier 3). Dependencies point inward only. See ARCHITECTURE.md §4.',
            },
          ],
        },
      ],
    },
  },
);
