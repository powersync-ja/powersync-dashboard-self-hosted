import { config } from '@powersync-dashboard/eslint-config/react-internal';

/** @type {import("eslint").Linter.Config} */
export default [
  {
    ignores: ['tests/**', 'src/components/shadcn/**']
  },
  ...config,
  {
    // The editors and the Monaco setup behind @powersync-dashboard/ui/monaco.
    files: ['src/components/monaco/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': 'off'
    }
  }
];
