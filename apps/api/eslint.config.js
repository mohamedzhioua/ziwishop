import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  // `.claude` and `.agents` hold the makers' skills, kept as their makers wrote them. The last two are written by Prisma.
  globalIgnores(['dist', '.claude', '.agents', 'migrations', 'src/database/contract.d.ts']),
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    files: ['**/*.ts'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
  },
)
