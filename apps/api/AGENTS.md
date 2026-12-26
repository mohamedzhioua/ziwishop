# API: what an agent must know

The guide of the whole repository, `AGENTS.md` at its root, holds here too. [README.md](README.md) says what this app does
and where things are.

## The makers' skills in this folder

They are copied unchanged from the makers ([the list](../../docs/reference/agent-skills.md)). They write for every
project; **where they differ from the lines below, the lines below win.**

| Skill                     | From            | Open it when you                                        |
| ------------------------- | --------------- | ------------------------------------------------------- |
| `nestjs`                  | The NestJS team | Start a module, or meet an error of the framework       |
| `nestjs-feature`          | The NestJS team | Add or change a route                                   |
| `nestjs-testing`          | The NestJS team | Write a test of the API                                 |
| `postgres-best-practices` | Neon            | Design a table, write SQL or a migration (from plan 01) |

In Claude Code they load by themselves. In Codex, start in this folder, or open `.agents/skills/<name>/SKILL.md`.

## Here

- Here: pnpm only, never `npm`, `npx` or `bunx`. A new package is ask first, an exact version, at least a day old. No `@latest`.
- Here: no NestJS Observe, no account, no tool server (MCP), no Nest CLI. Files are written by hand.
- Here: Fastify, not Express. Look up what the Fastify adapter does before you copy an example.
- Here: errors leave through `src/problem-details.ts` only. Write no other filter. Test a wrong body or parameter before you rely on it: the filter reads `exception.message`, and a check of Nest may put its list of faults somewhere else.
- Here: zod checks what comes in. No class-validator, no class-transformer.
- Here: a list has a page, a size and a total, not a cursor: the shop and the admin show counts (decision 0024, proposed).
- Here: pipes, guards and filters are bound in `src/create-app.ts` or in the module, not in `src/main.ts`: the tests and the contract writer never run `main.ts`.
- Here: settings come from `src/config.ts` only. No `@nestjs/config`, no `process.env` anywhere else.
- Here: the health routes are under `/api/health/`: `live` today, `ready` with plan 01.
- Here: the tests start the real app with `createApp()` and ask it with `app.inject()`. `@nestjs/testing` and Supertest are not installed.
- Here: after a route changes, write the contract, then the client: [how](../../docs/how-to/change-the-contract.md). No Swagger page is served.
- Here: background work will be pg-boss (decision 0011). No Redis, no BullMQ, no event emitter.
- Here: sign-in is not chosen yet (decision 0010). No `@nestjs/authentication`, no `@nestjs/authorization`, no Passport.

## Here, for the database (from plan 01)

- Here: Prisma's version is chosen by the four tests of decision 0005. Until then no example of a data library counts.
- Here: PostgreSQL 18 on this machine. No account at a database company, no branch of one, and no step of the skill that needs one.
- Here: a test runs on a real PostgreSQL. Not SQLite, not PGlite.
- Here: money is a whole number of the smallest coin plus a currency, and only a variant has a price.
- Here: pieces are promised, and stock goes down, with one SQL statement that has a condition. No `SELECT ... FOR UPDATE`, no read and then write.
- Here: a migration is a step of its own, never at the start of the API. Ask first before SQL that deletes or rewrites data.
- Here: only the API opens the database. The fronts never do.
- Here: a module never reads or writes another module's table. It asks that module's service (decision 0025, proposed).
- Here: on Windows, stop only the process you started, by its id.
