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
])
