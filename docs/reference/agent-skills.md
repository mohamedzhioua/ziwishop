# The makers' skills

A skill is a folder of instructions that an agent opens when the work calls for it. These come from the makers of our
tools. They are copied unchanged, each was read whole before it went in, and our own rules win where they differ
([decision 0021](../adr/0021-makers-skills.md)): the "Here:" lines in the `AGENTS.md` of the app say where.

Each app has them twice: `.agents/skills/` for Codex, and a copy in `.claude/skills/` for Claude Code, written by
`pnpm run agents:sync`.

## In use

| App        | Skill                          | Maker and source                                                                        | Commit or version                                              | Licence                 |
| ---------- | ------------------------------ | --------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------- |
| API        | `nestjs`                       | NestJS, <https://github.com/nestjs/agent-skills>                                        | `5e70f0b0b142d79a3da6004b0e6fd09fb8c260d9`                     | MIT                     |
| API        | `nestjs-feature`               | the same                                                                                | the same                                                       | MIT                     |
| API        | `nestjs-testing`               | the same                                                                                | the same                                                       | MIT                     |
| API        | `postgres-best-practices`      | Neon, <https://github.com/neondatabase/postgres-skills>                                 | `63c9c429b5363ab9328bf881b37012fa6ca833b1`                     | Apache-2.0              |
| API        | `prisma-8`                     | Prisma, inside `@prisma/orm-postgres`; nine files of it, see below                      | 8.0.1                                                          | Apache-2.0              |
| Shop front | `vercel-react-best-practices`  | Vercel, <https://github.com/vercel-labs/agent-skills>                                   | `18e8440f8e9eebe072fe1617bf19af957e942a97`                     | MIT, said in its README |
| Shop front | `web-design-guidelines`        | the same; its rules come from <https://github.com/vercel-labs/web-interface-guidelines> | the same; the rules `434b7f91364665f2f733b310ec54809bf8f37937` | MIT                     |
| Shop front | two blocks in `AGENTS.md`      | Next.js, written by `next dev`                                                          | 16.5.3                                                         | MIT                     |
| Admin      | `react-router`, `router-query` | TanStack, inside `@tanstack/react-router`                                               | 1.172.1                                                        | MIT                     |
| Admin      | `router-plugin`                | TanStack, inside `@tanstack/router-plugin`                                              | 1.170.3                                                        | MIT                     |
| Admin      | `router-core`                  | TanStack, inside `@tanstack/router-core`                                                | 1.173.1                                                        | MIT                     |

The contract client has none: hey-api publishes no skill. Zod, Fastify, Vite, Vitest, React and Tailwind have none either,
or we found none: their guides are in [docs-sources.md](docs-sources.md). next-intl publishes no skill, but its docs give advice
for agents: what holds for us is in [three languages](../conventions/languages.md).

## Links that lead nowhere

The three NestJS skills are cut out of a larger set. `nestjs` and `nestjs-feature` still name three that we did not take:
`nestjs-auth`, `nestjs-data` and `nestjs-production`. Use Nest's own docs there: <https://docs.nestjs.com/llms.txt>.

Of `prisma-8` we took `SKILL.md` and eight of its pages: contract, migrations, migration-model, migration-review, queries,
queries-postgres, runtime and debug. Left out, although its pages name them: quickstart and database-connection (they install
packages, write settings or open an account), build (scripts that our check would not see), feedback (sends messages to the
makers), the pages on other databases and on extensions, and those on upgrades (they download a release and run its scripts).
The way to a new version is the last part of this page.

## Later, with the step that needs them

Each one is read whole on that day, from the newest commit.

| When                                                             | Skill                                                                           | Why then                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Plan 02 or 03                                                    | Vercel: `composition-patterns`                                                  | The first screens with parts that are used twice                                     |
| The first slow page                                              | Next.js: `next-performance`; after plan 03 `next-bundle-optimizer`              | There is nothing to measure yet                                                      |
| Plan 01, slice 5, if the caching decision takes Cache Components | Next.js: `next-cache-components-adoption` and `next-cache-components-optimizer` | Only then                                                                            |
| The first admin screen that takes a shadcn part                  | shadcn/ui: `shadcn`                                                             | It runs a program of the day as soon as it loads. That line must be dealt with first |
| Plan 03 or 07                                                    | Better Auth: its skills                                                         | The sign-in library is not chosen yet (decision 0010). Not read yet                  |

## Read and not taken

| Skill                                   | Why not                                                                                   |
| --------------------------------------- | ----------------------------------------------------------------------------------------- |
| NestJS: `nestjs-production`             | Sends the project's data to a service of the maker and wants an account and a tool server |
| NestJS: `nestjs-data`                   | Only for Drizzle and TypeORM. We use Prisma                                               |
| NestJS: `nestjs-auth`                   | Built on other sign-in packages than ours                                                 |
| Prisma: `prisma-platform-core-concepts` | About its hosting and its accounts. We have a database of our own                         |
| Next.js: `next-dev-loop`                | Needs a program installed on the whole machine. The owner's word first                    |
| Next.js: the two on partial prefetching | For a part of Next we do not use                                                          |
| TanStack: `migrate-from-react-router`   | We never used React Router                                                                |

Skills about PostgreSQL also come from Supabase, and about Fastify and Vite from single authors. They were not read, so
they are not judged here.

## Bring one up to date

1. The package of the app moves to a new release, or a year has passed.
2. Take the newest commit of the maker into an empty folder outside this repository. Run nothing from it.
3. Read what changed since the commit above. Look for a line that runs a program, opens an account, installs something or
   sends data away.
4. Copy the files as they are into `.agents/skills/` of the app, then run `pnpm run agents:sync`. A file that the maker
   dropped is deleted by hand, in both folders.
5. Go through the "Here:" lines of the app: is each still needed, and is one missing?
6. Change the row above. All of it is one commit, and it is ask first.
