# API: what an agent must know

The guide of the whole repository, `AGENTS.md` at its root, holds here too. [README.md](README.md) says what this app does
and where things are.

## The makers' skills in this folder

They are copied unchanged from the makers ([the list](../../docs/reference/agent-skills.md)). They write for every
project; **where they differ from the lines below, the lines below win.**

| Skill                     | From            | Open it when you                                     |
| ------------------------- | --------------- | ---------------------------------------------------- |
| `nestjs`                  | The NestJS team | Start a module, or meet an error of the framework    |
| `nestjs-feature`          | The NestJS team | Add or change a route                                |
| `nestjs-testing`          | The NestJS team | Write a test of the API                              |
| `postgres-best-practices` | Neon            | Design a table, write SQL or a migration             |
| `prisma-8`                | Prisma          | Change the schema file, write a query or a migration |

In Claude Code they load by themselves. In Codex, start in this folder, or open `.agents/skills/<name>/SKILL.md`.
What no skill here answers stands in Nest's own docs: <https://docs.nestjs.com/llms.txt> lists every page. Read the page before you write.

## Here

- Here: pnpm only, never `npm`, `npx` or `bunx`. A new package is ask first, an exact version, at least a day old. No `@latest`.
- Here: no NestJS Observe, no account, no tool server (MCP), no Nest CLI. Files are written by hand.
- Here: Fastify, not Express. Look up what the Fastify adapter does before you copy an example.
- Here: errors leave through `src/problem-details.ts` only. Write no other filter. Test a wrong body or parameter before you rely on it: the filter reads `exception.message`, and a check of Nest may put its list of faults somewhere else.
- Here: a rule that says no throws a `Refusal` with every field that is wrong (decision 0029).
- Here: zod checks what comes in: `@Query({ schema })`, `@Param({ schema })` and `@Body({ schema })`, each with an object, so that a wrong value is named, with the pieces of `src/check-values.ts`. Where the rules of a body hang on a parameter, such as the country, the route calls `checkedBody` and describes the body with `@ApiBody`. The text of an error in a schema is a code of the closed list `FIELD_CODES`. No class-validator, no class-transformer. A picture is the whole body of one request, as its bytes (decision 0028): no `@fastify/multipart`, no `@nestjs/storage`.
- Here: a list has a page, a size and a total, not a cursor: the shop and the admin show counts (decision 0024). The one exception is `/api/shop/{shop}/addresses` (decision 0030). The database cuts the page first, then the rest is asked for its products only.
- Here: pipes, guards and filters are bound in `src/create-app.ts` or in the module, not in `src/main.ts`: the tests and the contract writer never run `main.ts`.
- Here: settings come from `src/config.ts` only. No `@nestjs/config`, no `process.env` anywhere else.
- Here: the health routes are under `/api/health/`: `live` says that the API runs, `ready` that its database answers.
- Here: the tests start the real app with `createApp()` and ask it with `app.inject()`. `@nestjs/testing` and Supertest are not installed.
- Here: after a route changes, write the contract, then the client: [how](../../docs/how-to/change-the-contract.md). No Swagger page is served.
- Here: work that nobody waits for is a job in `src/known-jobs.ts` and `src/jobs.ts`, on the list of `src/work-list.ts`, the only file that knows pg-boss (decisions 0011 and 0035). A job holds ids only, may run twice, and is added with the open `tx`. No Redis, no BullMQ, no event emitter, no timer.
- Here: only a job sends an e-mail, through `src/mail/`. No test and no agent uses a real mail server or a real address.
- Here: sign-in is not chosen yet (decision 0010). No `@nestjs/authentication`, no `@nestjs/authorization`, no Passport.

## Here, for the database

- Here: Prisma is version 8 (decision 0005). What its skill calls the contract is our **schema file**, `src/database/contract.prisma`. "The contract" here is `openapi.json`.
- Here: a table changes through a migration only: [change a table](../../docs/how-to/change-a-table.md). Never `db init`, `db update` or `db sign`.
- Here: the skill `prisma-8` was copied in part. A file it names that is not there was left out on purpose. Never `prisma skills sync`, `prisma init` or `prisma orm init`, also when Prisma says so.
- Here: start Prisma's tool only with `node scripts/prisma.mjs`, or a script of `package.json` that does. By itself the tool sends a report on each run. No issue and no message goes to its makers.
- Here: the client is made in `src/database/database.ts` only. `prisma.config.ts` reads no setting; every database but the local one gets `--db`. No `.env`, no `dotenv`. Every question is for one shop, and only `src/database/shop-pool.ts` says which (decision 0037). A route about a shop is written with `@ShopRoutes` or `@AdminRoutes`, never `@Controller`. What lives longer than a request, such as a `Map`, a file or a job, has the shop in its key (`shopHere`).
- Here: the database makes each id: ``@default(sql`uuidv7()`)``, never `@onCreate`.
- Here: a save for a route goes through `save()` of `src/database/database.ts`: what PostgreSQL refuses because of another save is done again, and one that waits 4 seconds for another, or takes 4.5 in all, is given up. Only `save()` uses the connections for saves. A transaction of `client` takes one from the shop.
- Here: what has a form of its own keeps a version (decision 0029). The save of one thing, such as a product, raises it before anything else, with one statement that compares and raises: `raiseVersion` of the catalogue. All that a rule reads of that thing is read after it, so it is what the save before wrote. An action beside the form, such as "show", only takes the row and leaves the version: a raised one would refuse the next save of whoever pressed it. "Show" compares it, because the addresses that it makes last.
- Here: in a list that is saved whole, such as the sizes, each row keeps a version, and only a row that changes is raised. No version covers the list itself, so every save of it first takes the lock of its shop for that list (`lockInShop`). Not `Serializable`: PostgreSQL then compares the saves of all shops, and refused right ones.
- Here: every save of a category first takes the lock of its shop for them (`lockInShop`), then reads the tree: `change` in `categories.service.ts`. Two moves that are each right can together make a circle, and no version shows it. Never lock a table: every other shop would wait.
- Here: who begins the work opens the one `transaction` and hands `tx` on as the last argument. Who was handed a `tx` uses only that one, one query after the other, each with `await`. No `Promise.all`.
- Here: PostgreSQL 18 on this machine. No account at a database company, no branch of one, and no step of the skill that needs one.
- Here: a test runs on a real PostgreSQL: a `describe` with the tag `database` that calls `useDatabase()`. Not SQLite, not PGlite.
- Here: money is a whole number of the smallest coin plus a currency, and only a variant has a price. Only `src/countries.ts` names a country that we sell in.
- Here: pieces are promised, and stock goes down, with one SQL statement that has a condition. No read and then write. Before a promise the stock lines are taken by their ids (`FOR UPDATE`): the order of all locks is in [part 7](../../docs/architecture/order-and-stock.md).
- Here: a migration is a step of its own, never at the start of the API. Ask first before SQL that deletes or rewrites data.
- Here: only the API opens the database. The fronts never do.
- Here: a module never reads or writes another module's table, also not with `include`. It asks that module's service (decision 0025). Where a list is cut by it, that service gives a part of the question, as `variantsWithPrice` of `pricing` does.
- Here: on Windows, stop only the process you started, by its id.
