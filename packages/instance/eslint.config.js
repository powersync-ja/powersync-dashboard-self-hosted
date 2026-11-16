import { config } from '@powersync-dashboard/eslint-config/react-internal';

/** @type {import("eslint").Linter.Config} */
export default [
  {
    ignores: ['tests/**']
  },
  ...config
];
