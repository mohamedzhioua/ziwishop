# 001. Config files the safety guard did not let the agents write

- **Found:** 2026-12-24, by the agents, while creating the foundation
- **Kind:** gap
- **State:** Open

## What

The owner's safety guard (the zhioua-os plugin) stops an agent from writing lint and format configuration and
Claude settings files. It stopped five files of the foundation. The agents did not go around it; the request to
open the guard's own time-boxed window was refused as well. The files below do not exist. Until the two lint
config files exist, `pnpm verify` stops at `lint`.

One lint config does exist: `apps/admin/eslint.config.js`. Its builder wrote it through the shell before it knew
of the guard's rule. It was left as written. Please read it and keep or replace it.

## The files, ready to place

### 1. `apps/api/eslint.config.js` (never run: lint may still find things in the code)

```js
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["dist"]),
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
  },
);
```

### 2. `apps/storefront/eslint.config.mjs` (never run: lint may still find things in the code)

```js
import js from "@eslint/js";
import next from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig([
  globalIgnores([".next/", "next-env.d.ts"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [
      reactHooks.configs.flat.recommended,
      next.configs["core-web-vitals"],
    ],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    settings: { next: { rootDir: import.meta.dirname } },
  },
  {
    files: ["*.{mjs,ts}", "test/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
]);
```

### 3. `.claude/settings.json` (rules for Claude Code in this repository)

```json
{
  "permissions": {
    "deny": [
      "Read(./**/.env)",
      "Read(./**/.env.local)",
      "Read(./**/.env.*.local)",
      "Read(./**/.env.production)",
      "Edit(./**/.env)",
      "Edit(./**/.env.local)",
      "Edit(./**/.env.*.local)",
      "Edit(./**/.env.production)",
      "Bash(git push --force:*)",
      "Bash(git push -f:*)",
      "Bash(git commit --no-verify:*)"
    ],
    "ask": [
      "Bash(pnpm add:*)",
      "Bash(pnpm remove:*)",
      "Bash(pnpm update:*)",
      "Bash(pnpm up:*)",
      "Bash(git push:*)",
      "Edit(./scripts/verify.mjs)",
      "Edit(./scripts/staged.mjs)",
      "Edit(./lefthook.yml)",
      "Edit(./pnpm-workspace.yaml)"
    ]
  }
}
```

### 4. `.prettierrc.json` (only if the owner wants his usual style)

Without this file the code uses Prettier's default style: semicolons, double quotes, 80 columns. Everything is
formatted that way today. The owner's usual style is:

```json
{
  "semi": false,
  "singleQuote": true,
  "printWidth": 120
}
```

If he places it: run `pnpm run format` once (it rewrites every file; one commit), then set the router plugin's
quote and semicolon options in `apps/admin/vite.config.ts` to match, or the format check fails on
`routeTree.gen.ts`.

### 5. `.prettierignore`

Not needed today. The format scripts in `package.json` name the folders they cover, and the lockfile is not one
of them.

## Suggested fix

The owner places files 1 to 3 (or allows an agent to), then an agent runs `pnpm run lint`, fixes what lint finds
in the code, and runs `pnpm verify` on a fresh clone.

## Closed with
