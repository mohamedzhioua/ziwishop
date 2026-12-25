import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { reactRefresh } from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  // `.claude` and `.agents` hold the makers' skills, kept as their makers wrote them.
  globalIgnores(['dist', 'src/routeTree.gen.ts', '.claude', '.agents']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommendedTypeChecked],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json', './tsconfig.node.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite()],
    languageOptions: { globals: globals.browser },
  },
  {
    // The router plugin does the hot reload of route files itself.
    files: ['src/routes/**'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // A sentence belongs in the three message files. Only the name ZIWI, numbers and signs may stand in a page.
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXText[value=/\\p{L}/u]:not([value=/^\\P{L}*ZIWI\\P{L}*$/u])',
          message:
            'A sentence stands straight in the page: write it in the three message files and ask for it by its key (docs/conventions/languages.md).',
        },
      ],
    },
  },
)
