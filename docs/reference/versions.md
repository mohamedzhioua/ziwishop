# Versions

Read from the npm registry on **2026-12-24**. The rule (decision 0015): the newest stable release that is at
least one day old, pinned exactly. "Age" is the age of the release on that day.

## Tools

| Tool       | Version | Note                                                                                                              |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------- |
| Node.js    | 24.15.0 | As installed on the builder's machine. Node 26.15.1 is the newest long-term line; every package here accepts both |
| pnpm       | 12.8.1  | As installed on the builder's machine. 12.30.1 exists                                                             |
| TypeScript | 6.0.3   | 7.1.2 exists (7 days old). Not taken: typescript-eslint accepts only below 6.1                                    |
| PostgreSQL | not yet | 18, at its newest release, when plan 01 starts                                                                    |

## Whole workspace

| Package                              | Version | Age                                                                                             |
| ------------------------------------ | ------- | ----------------------------------------------------------------------------------------------- |
| prettier                             | 3.10.3  | 11 days                                                                                         |
| lefthook                             | 2.3.3   | 10 days                                                                                         |
| secretlint                           | 15.1.0  | 4 days. A new major line; 14.1.0 is the one before. Its recommended rules are built in since 14 |
| @commitlint/cli, config-conventional | 21.3.0  | 26 days                                                                                         |
| eslint                               | 10.17.0 | 13 days                                                                                         |
| @eslint/js                           | 10.0.1  | 321 days                                                                                        |
| typescript-eslint                    | 8.77.0  | 3 days                                                                                          |
| globals                              | 17.15.1 | 3 days                                                                                          |
| vitest                               | 5.1.2   | 29 days                                                                                         |
| @types/node                          | 24.19.5 | 14 days. The newest for Node 24                                                                 |

## API (`apps/api`)

| Package                                         | Version | Age                     |
| ----------------------------------------------- | ------- | ----------------------- |
| @nestjs/core, common, platform-fastify, testing | 12.7.6  | 2 days                  |
| @nestjs/swagger                                 | 12.2.0  | 2 days                  |
| reflect-metadata                                | 0.2.2   | old, still the newest   |
| rxjs                                            | 7.8.2   | old, still the newest 7 |
| zod                                             | 4.6.7   | 73 days                 |
| @swc/core                                       | 1.16.32 | 4 days                  |
| unplugin-swc                                    | 2.0.0   | 94 days                 |

## Contract client (`packages/api-client`)

| Package             | Version | Age      | Note                                                                         |
| ------------------- | ------- | -------- | ---------------------------------------------------------------------------- |
| @hey-api/openapi-ts | 0.99.0  | 186 days | Taken in place of openapi-typescript 7.13.0, which accepts only TypeScript 5 |

## Shop front (`apps/storefront`)

| Package                           | Version | Age      | Note                                                        |
| --------------------------------- | ------- | -------- | ----------------------------------------------------------- |
| next                              | 16.5.3  | 8 days   |                                                             |
| react, react-dom                  | 19.3.1  | 71 days  |                                                             |
| tailwindcss, @tailwindcss/postcss | 4.3.5   | 48 days  |                                                             |
| @next/eslint-plugin-next          | 16.5.3  | 8 days   | Used alone. eslint-config-next is not taken (decision 0006) |
| eslint-plugin-react-hooks         | 7.1.1   | 251 days |                                                             |
| @types/react                      | 19.3.4  | 10 days  |                                                             |
| @types/react-dom                  | 19.3.0  | 106 days |                                                             |

## Admin (`apps/admin`)

| Package                        | Version | Age     | Note                                 |
| ------------------------------ | ------- | ------- | ------------------------------------ |
| vite                           | 8.4.5   | 3 days  | 8.4.6 was 13 hours old, so not taken |
| @vitejs/plugin-react           | 6.4.0   | 2 days  |                                      |
| @tanstack/react-router         | 1.172.1 | 1 day   |                                      |
| @tanstack/router-plugin        | 1.170.3 | 1 day   |                                      |
| @tanstack/react-query          | 5.108.9 | 6 days  |                                      |
| tailwindcss, @tailwindcss/vite | 4.3.5   | 48 days |                                      |
| eslint-plugin-react-refresh    | 0.5.8   | 39 days |                                      |

Packages a builder added on top of this list are named in `work/plans/active/00-foundation.md`.

## Decided, not installed yet

Read on the same day, for the plans that will need them: prisma 8.0.1 (2 days old) and 7.10.1, pg 8.23.1,
better-auth 1.7.32, pg-boss 12.43.0, shadcn CLI 4.24.1. Each is read again on the day it is added.

## Build scripts

pnpm runs no package's install script unless it is named. Named and denied in `pnpm-workspace.yaml`, each with
its reason: `lefthook`, `@scarf/scarf`, `@swc/core`.
