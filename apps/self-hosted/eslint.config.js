import { config } from '@powersync-dashboard/eslint-config/react-internal';

/** @type {import("eslint").Linter.Config} */
export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'tests/**', 'src/routeTree.gen.ts']
  },
  ...config,
  {
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/*'],
              message:
                'Do not import from "@/*" in the self-hosted app. Use "@powersync-dashboard/ui" for UI package imports, or "~/*" for local app imports.'
            }
          ]
        }
      ]
    }
  }
];
