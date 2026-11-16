import eslintReact from '@eslint-react/eslint-plugin';
import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import { config as baseConfig } from './base.js';

/**
 * A custom ESLint configuration for libraries that use React.
 *
 * @type {import("eslint").Linter.Config} */
export const config = [
  ...baseConfig,
  js.configs.recommended,
  eslintConfigPrettier,
  ...tseslint.configs.recommended,
  eslintReact.configs['recommended-typescript'],
  {
    languageOptions: {
      globals: {
        ...globals.serviceworker,
        ...globals.browser
      }
    }
  },
  {
    rules: {
      '@eslint-react/exhaustive-deps': 'off',
      '@eslint-react/no-use-context': 'off',
      '@eslint-react/set-state-in-effect': 'warn',
      '@typescript-eslint/no-explicit-any': 'error',
      'no-useless-escape': 'off',
      // Monaco loads through @powersync-dashboard/ui/monaco, which bundles only what the editors use
      // and sets it up before an editor mounts. Otherwise the editors fetch a second Monaco from a
      // CDN, or the main entry bundles every language service.
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'monaco-editor',
              allowTypeImports: true,
              message:
                'Its main entry bundles every language service. Use `monaco` from "@powersync-dashboard/ui/monaco", or import types only.'
            },
            {
              name: '@monaco-editor/react',
              allowTypeImports: true,
              message:
                'Use the editors and useMonaco from "@powersync-dashboard/ui/monaco", which sets Monaco up before an editor mounts.'
            }
          ]
        }
      ]
    }
  }
];
