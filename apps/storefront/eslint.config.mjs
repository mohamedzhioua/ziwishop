import js from '@eslint/js'
import next from '@next/eslint-plugin-next'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  // `.claude` and `.agents` hold the makers' skills, kept as their makers wrote them.
  globalIgnores(['.next/', 'next-env.d.ts', '.claude', '.agents']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, next.configs['core-web-vitals']],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    settings: { next: { rootDir: import.meta.dirname } },
  },
  {
    files: ['*.{mjs,ts}', 'test/**/*.mjs'],
    languageOptions: { globals: globals.node },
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
])
