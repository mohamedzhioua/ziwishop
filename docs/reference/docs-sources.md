# Versions and guides

The releases here are newer than what an AI remembers. Before you use a package you have not used in this project, open
its guide.

The rule ([decision 0015](../adr/0015-versions.md)): the newest stable release that is at least one day old, written
as an exact number. Adding or updating a package is ask first, and changes its row here in the same commit: a check refuses
one without the other. All rows were read from the npm
registry on 2026-12-24, where nothing else is said.

## Tools

| Tool       | Version | Note                                                                                                                                                                                                                                                                                                                                  |
| ---------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js    | 24.24.0 | Read on 2026-12-27, in `.nvmrc`. Any 24 from 24.15 on does; 24.20 repaired a crash on Windows that our tests have probably met. From 24.16 on a busy Windows reads a large input slowly, so `scripts/test/guard.test.mjs` can run out of time beside other work. 26 is the newest long-term line, and every package here accepts both |
| pnpm       | 12.30.1 | Read on 2026-12-25. The builder's machine has 12.8.1, which has a known critical hole (GHSA-jg5c-8mvg-5wph). It fetches the version named in `package.json` by itself                                                                                                                                                                 |
| PostgreSQL | 18.7    | Read on 2026-12-26. The image `postgres:18.7-trixie`, in `compose.yaml` and beside the check on GitHub. Not 19: it has no repair release yet ([decision 0004](../adr/0004-postgresql.md))                                                                                                                                             |

## The whole repository

| Package                            | Version | What for                                       | Its guide                                              | Note                                                              |
| ---------------------------------- | ------- | ---------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------- |
| typescript                         | 6.0.3   | The language of all three apps, in strict mode | <https://www.typescriptlang.org/docs/>                 | Held back: 7.1.2 exists, and the lint tool accepts only below 6.1 |
| prettier                           | 3.10.3  | One code style                                 | <https://prettier.io/docs/>                            |                                                                   |
| markdownlint-cli2                  | 0.25.0  | The text of the docs                           | <https://github.com/DavidAnson/markdownlint-cli2>      |                                                                   |
| secretlint                         | 15.1.0  | Refuses a password or a key                    | <https://github.com/secretlint/secretlint>             |                                                                   |
| lefthook                           | 2.3.3   | Runs the git hooks                             | <https://lefthook.dev>                                 |                                                                   |
| @commitlint/cli                    | 21.3.0  | Checks the commit message                      | <https://commitlint.js.org>                            |                                                                   |
| @commitlint/config-conventional    | 21.3.0  | The form of that message                       | <https://commitlint.js.org>                            |                                                                   |
| knip                               | 6.58.0  | Finds code and packages nobody uses            | <https://knip.dev>                                     |                                                                   |
| release-it                         | 21.3.0  | Writes the change list at a release            | <https://github.com/release-it/release-it>             |                                                                   |
| @release-it/conventional-changelog | 12.0.2  | The change list from the commit messages       | <https://github.com/release-it/conventional-changelog> |                                                                   |

## More than one app

| Package                   | Version | What for                                    | Its guide                                               | Note                                                                 |
| ------------------------- | ------- | ------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------- |
| eslint                    | 10.17.0 | Finds mistakes in the code                  | <https://eslint.org/docs/latest/>                       |                                                                      |
| @eslint/js                | 10.0.1  | Its recommended rules                       | <https://eslint.org/docs/latest/>                       |                                                                      |
| typescript-eslint         | 8.77.0  | Lets the lint read TypeScript               | <https://typescript-eslint.io>                          |                                                                      |
| globals                   | 17.15.1 | The names Node and the browser already have | <https://github.com/sindresorhus/globals>               |                                                                      |
| vitest                    | 5.1.2   | Runs the tests of the API and the admin     | <https://vitest.dev/llms.txt>                           |                                                                      |
| @types/node               | 24.19.5 | Lets TypeScript know Node                   | <https://nodejs.org/docs/latest-v24.x/api/>             | Held back: 26 is for Node 26. Kept on the line of the installed Node |
| react                     | 19.3.1  | The interface library of both fronts        | <https://react.dev/llms.txt>                            |                                                                      |
| react-dom                 | 19.3.1  | React in the browser                        | <https://react.dev/llms.txt>                            |                                                                      |
| @types/react              | 19.3.4  | Lets TypeScript know React                  | <https://react.dev/llms.txt>                            |                                                                      |
| @types/react-dom          | 19.3.0  | The same for the browser part               | <https://react.dev/llms.txt>                            |                                                                      |
| tailwindcss               | 4.3.5   | Styling                                     | <https://tailwindcss.com/docs>                          |                                                                      |
| eslint-plugin-react-hooks | 7.1.1   | Lint rules for React                        | <https://react.dev/reference/eslint-plugin-react-hooks> |                                                                      |

## API (`apps/api`)

| Package                     | Version | What for                                                                                | Its guide                                           | Note                                                                                                                                                       |
| --------------------------- | ------- | --------------------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| @nestjs/common              | 12.7.6  | The framework                                                                           | <https://docs.nestjs.com/llms.txt>                  |                                                                                                                                                            |
| @nestjs/core                | 12.7.6  | The framework                                                                           | <https://docs.nestjs.com/llms.txt>                  |                                                                                                                                                            |
| @nestjs/platform-fastify    | 12.7.6  | NestJS on the Fastify server                                                            | <https://fastify.dev/llms.txt>                      |                                                                                                                                                            |
| @nestjs/swagger             | 12.2.0  | Writes the contract from the code                                                       | <https://docs.nestjs.com/llms.txt>                  |                                                                                                                                                            |
| zod                         | 4.6.7   | Checks the settings at the start, and what comes in through a route                     | <https://zod.dev/llms.txt>                          |                                                                                                                                                            |
| sharp                       | 0.35.6  | Reads the photographs of products, and makes the small sizes of each                    | <https://sharp.pixelplumbing.com>                   | Read on 2026-12-27. Next.js brings the same version along: raise both together                                                                             |
| reflect-metadata            | 0.2.2   | NestJS needs it                                                                         | <https://docs.nestjs.com/llms.txt>                  |                                                                                                                                                            |
| rxjs                        | 7.8.2   | NestJS needs it                                                                         | <https://rxjs.dev>                                  |                                                                                                                                                            |
| @swc/core                   | 1.16.32 | Lets the tests run NestJS code                                                          | <https://swc.rs/docs/getting-started>               |                                                                                                                                                            |
| unplugin-swc                | 2.0.0   | Joins SWC to Vitest                                                                     | <https://github.com/unplugin/unplugin-swc>          |                                                                                                                                                            |
| @prisma/orm-postgres        | 8.0.1   | Reads and writes the database                                                           | <https://www.prisma.io/docs/llms/orm.txt>           | All nine rows from here on, but for pg-boss and nodemailer, were read on 2026-12-26. The five `@prisma/orm-*` are always of one release                    |
| @prisma/orm-framework       | 8.0.1   | A part that `@prisma/orm-postgres` asks for                                             | <https://www.prisma.io/docs/llms/orm.txt>           |                                                                                                                                                            |
| @prisma/orm-family-sql      | 8.0.1   | The same                                                                                | <https://www.prisma.io/docs/llms/orm.txt>           |                                                                                                                                                            |
| @prisma/orm-target-postgres | 8.0.1   | The same                                                                                | <https://www.prisma.io/docs/llms/orm.txt>           |                                                                                                                                                            |
| @prisma/orm-toolchain       | 8.0.1   | The same                                                                                | <https://www.prisma.io/docs/llms/orm.txt>           |                                                                                                                                                            |
| prisma                      | 8.0.1   | Its command-line tool: writes the two files of the schema, plans and applies migrations | <https://www.prisma.io/docs/llms/cli.txt>           | Sends a usage report on each run unless `PRISMA_DISABLE_TELEMETRY=1` is set. Our scripts and tests set it                                                  |
| pg                          | 8.23.1  | The driver of PostgreSQL that Prisma uses                                               | <https://node-postgres.com>                         |                                                                                                                                                            |
| @types/pg                   | 8.23.1  | Lets TypeScript know pg                                                                 | <https://node-postgres.com>                         |                                                                                                                                                            |
| pg-boss                     | 12.43.0 | The list of work, kept in PostgreSQL                                                    | <https://pgboss.io>                                 | Read on 2026-12-30. Brings nine packages, none with an install script, among them `@opentelemetry/api`, which sends nothing without a program that listens |
| nodemailer                  | 11.4.1  | Hands e-mails to a mail server                                                          | <https://nodemailer.com/smtp>                       | Read on 2026-12-31. Licence MIT-0. Brings no package and no install script, and has its own types: `@types/nodemailer` is for older ones                   |
| temporal-polyfill           | 1.0.9   | Dates for Prisma: Node 24 has no `Temporal` of its own                                  | <https://github.com/fullcalendar/temporal-polyfill> |                                                                                                                                                            |

## Contract client (`packages/api-client`)

| Package             | Version | What for                               | Its guide                     | Note                                                                                                                  |
| ------------------- | ------- | -------------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| @hey-api/openapi-ts | 0.99.0  | Generates the client from the contract | <https://heyapi.dev/llms.txt> | Taken in place of openapi-typescript, which accepts only TypeScript 5. A 0.x package: an update is reviewed like code |

## Shop front (`apps/storefront`)

| Package                  | Version | What for                                                | Its guide                                                 | Note                                                                                                                                           |
| ------------------------ | ------- | ------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| next                     | 16.5.3  | The shop front                                          | `apps/storefront/node_modules/next/dist/docs/`            | One experimental setting is on, `globalNotFound`: its docs name it for a site whose addresses start with a language. Look at it at each update |
| next-intl                | 4.17.5  | The three languages: addresses, texts, direction        | <https://next-intl.dev/docs/getting-started/app-router>   | Read again on 2026-12-25                                                                                                                       |
| @tailwindcss/postcss     | 4.3.5   | Tailwind inside Next.js                                 | <https://tailwindcss.com/docs>                            |                                                                                                                                                |
| @next/eslint-plugin-next | 16.5.3  | Next's own lint rules                                   | <https://nextjs.org/docs/app/api-reference/config/eslint> | Used alone: eslint-config-next brings plugins that stop at ESLint 9 (decision 0006, ticket 002)                                                |
| playwright-core          | 1.66.1  | Drives the browser of the machine in the test of step 2 | <https://playwright.dev/docs/library>                     | Read on 2026-12-27. Only the driver: no browser, and no test runner of its own                                                                 |

## Admin (`apps/admin`)

| Package                     | Version | What for                                        | Its guide                                                       | Note                     |
| --------------------------- | ------- | ----------------------------------------------- | --------------------------------------------------------------- | ------------------------ |
| vite                        | 8.4.6   | Builds and serves the admin                     | <https://vite.dev/llms.txt>                                     |                          |
| @vitejs/plugin-react        | 6.4.0   | React inside Vite                               | <https://vite.dev/llms.txt>                                     |                          |
| @tanstack/react-router      | 1.172.1 | One file per page, links that TypeScript checks | <https://tanstack.com/router/latest/llms.txt>                   |                          |
| @tanstack/router-plugin     | 1.170.3 | Writes the route tree                           | <https://tanstack.com/router/latest/llms.txt>                   |                          |
| @tanstack/react-query       | 5.108.9 | Fetches the API's data and keeps it fresh       | <https://tanstack.com/query/latest/llms.txt>                    |                          |
| use-intl                    | 4.16.2  | The three languages: the core of next-intl      | <https://next-intl.dev/docs/environments/core-library>          | Read again on 2026-12-25 |
| @tailwindcss/vite           | 4.3.5   | Tailwind inside Vite                            | <https://tailwindcss.com/docs>                                  |                          |
| eslint-plugin-react-refresh | 0.5.8   | A lint rule for React in Vite                   | <https://github.com/ArnaudBarre/eslint-plugin-react-refresh>    |                          |
| jsdom                       | 31.3.0  | The pretend browser of the tests                | <https://github.com/jsdom/jsdom>                                |                          |
| @testing-library/react      | 16.3.3  | Opens the real app in a test                    | <https://testing-library.com/docs/react-testing-library/intro/> |                          |

## Decided, not installed yet

Read on the same day, for the plans that will need them: better-auth
1.7.32, shadcn CLI 4.24.1. Each is read again on the day it is added.

## Install scripts

pnpm runs no package's install script unless `pnpm-workspace.yaml` names it with a reason. Named and refused there:
`lefthook`, `@scarf/scarf`, `@swc/core`, `@parcel/watcher`, `esbuild`.
