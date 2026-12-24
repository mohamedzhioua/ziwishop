# Code map

Where things are, as of 2026-12-24 (the foundation). Update it when a folder is added or changes its job.

## Root

| Path                  | Job                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------- |
| `package.json`        | The workspace scripts: `verify` and its stages                                         |
| `pnpm-workspace.yaml` | The workspace and pnpm's safety settings (one-day wait, exact versions, build scripts) |
| `scripts/verify.mjs`  | Runs the stages in order, stops at the first that fails                                |
| `scripts/staged.mjs`  | The commit hook: no `.env` file, no secret, formatted                                  |
| `lefthook.yml`        | Wires the two git hooks (staged files, commit message)                                 |
| `tsconfig.base.json`  | The strict TypeScript settings every part extends                                      |

## `apps/api` (NestJS on Fastify, ES modules)

| Path                                    | Job                                                                |
| --------------------------------------- | ------------------------------------------------------------------ |
| `src/main.ts`                           | Starts the server                                                  |
| `src/create-app.ts`                     | The one factory: used by `main`, the tests and the contract script |
| `src/config.ts`                         | The one Zod schema that reads the environment                      |
| `src/problem-details.ts`                | Every error as `application/problem+json`                          |
| `src/health/health.controller.ts`       | `GET /api/health/live`                                             |
| `src/openapi.ts`, `scripts/openapi.mjs` | Build and write or check `openapi.json`                            |
| `openapi.json`                          | The contract. Committed. Written by `openapi:emit`                 |
| `test/`                                 | Vitest: the app through HTTP, and the settings                     |
| `.env.example`                          | Every variable the API reads (`docs/reference/env.md`)             |

A feature module (catalogue, stock, order and so on) is created when its roadmap step starts.

## `packages/api-client`

| Path                   | Job                                                                         |
| ---------------------- | --------------------------------------------------------------------------- |
| `src/generated/`       | Generated from `apps/api/openapi.json`. Never edited by hand                |
| `src/index.ts`         | What the fronts import: `createClient`, one function per route              |
| `scripts/generate.mjs` | `generate` writes the client; `generate:check` fails when it is out of step |

Use: `const client = createClient({ baseUrl })` (the origin, without `/api`), then `await healthLive({ client })`.

## `apps/storefront` (Next.js, App Router)

| Path                    | Job                                                             |
| ----------------------- | --------------------------------------------------------------- |
| `src/app/globals.css`   | The look's values, in one place (Tailwind 4 `@theme`)           |
| `src/app/layout.tsx`    | The shell: skip link, bar on top, header, footer; the typefaces |
| `src/app/page.tsx`      | The home page                                                   |
| `src/app/not-found.tsx` | The page for an unknown address                                 |
| `src/components/`       | Header and footer                                               |
| `src/content/sample.ts` | Sample texts and menu, until the admin supplies them            |
| `public/sample/`        | Sample photographs and their credits                            |
| `test/shell.test.mjs`   | Starts the built app and checks the pages                       |

## `apps/admin` (Vite, React, TanStack Router and Query)

| Path                      | Job                                                             |
| ------------------------- | --------------------------------------------------------------- |
| `src/main.tsx`            | Starts the app                                                  |
| `src/app/router.tsx`      | The router and the query client                                 |
| `src/app/Shell.tsx`       | Side menu and top bar                                           |
| `src/app/menu.ts`         | The menu as data: label, path, the step that builds the page    |
| `src/app/ApiStatus.tsx`   | The Home panel that shows whether the API runs                  |
| `src/app/PlannedPage.tsx` | The one-line page for a part not built yet                      |
| `src/lib/api.ts`          | The API client with its base URL (`VITE_API_URL`)               |
| `src/routes/`             | One file per page (file-based routes)                           |
| `src/routeTree.gen.ts`    | Generated by the router plugin. Committed, never edited by hand |
| `src/app/app.test.tsx`    | Vitest: the real app in a DOM, the network stubbed at `fetch`   |

## How the parts meet

```text
apps/api  --writes-->  apps/api/openapi.json  --generates-->  packages/api-client  <--imports--  apps/admin
                                                                                    <--imports--  apps/storefront (from plan 01)
```

`pnpm run contract:check` fails when the code, the contract file and the generated client are not in step.
