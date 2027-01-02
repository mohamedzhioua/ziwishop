# API

## Purpose

Holds every rule about prices, stock and orders, and answers the shop front and the admin. Built with NestJS on Fastify.

Today it shows the shop its products, what is new, the categories, the collections, the menu and the bar on top, with the
prices of the country that is asked for, and the admin every product. It keeps what staff change in the admin: a new
product, its texts, its categories, its collections, its size guide, its fit, fabric, care and origin, its colours, the
pictures of each and who wears it there, its sizes with a code and a price in each currency, whether it is in the shop, the
tree of the categories, the collections, the size guides and the bar themselves, the list of sizes that all products share,
and the pieces of each size with their history and its low level. It lists what is low. It gives all products as a file for
a spreadsheet, and takes the changed file back. It keeps the bag of each buyer in each country, holds its pieces while its
checkout is open, and makes an order of it, with who buys and where to, to be paid in cash in Tunisia. It sends the buyer an
e-mail about it, once a mail server is set. It lists the orders for staff, who confirm them, cancel them, say that the money
came and write notes, and it lists the customers. The shop shows the bag and its checkout, the admin the orders, their
notes, the customers, and what there is to do. There is no sign-in yet.

| Path                                    | Job                                                                                                                  |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `src/main.ts`                           | Starts the server and the list of work                                                                               |
| `src/create-app.ts`                     | Builds the app. `main`, the tests and the contract writer all start here                                             |
| `src/config.ts`                         | The one place that reads the environment, through one Zod schema                                                     |
| `src/problem-details.ts`                | Every error as `application/problem+json`                                                                            |
| `src/health/`                           | `GET /api/health/live` and `GET /api/health/ready`                                                                   |
| `src/home/`                             | The first page of the admin: what there is to do, and the numbers of a country. It only asks the modules             |
| `src/modules/`                          | One folder per subject, each with its README: `bag`, `catalogue`, `content`, `order`, `payment`, `pricing`, `stock`  |
| `src/work-list.ts`                      | The list of work that nobody waits for                                                                               |
| `src/known-jobs.ts`, `src/jobs.ts`      | Each job on it with its time and its tries, and what it does                                                         |
| `src/each-in-turn.ts`                   | Does a work for many rows, and goes on behind those that fail                                                        |
| `src/mail/`                             | [The e-mails to a buyer](src/mail/README.md): their words in three languages, and the way to the mail server         |
| `src/business.ts`                       | The facts of the business, empty until the owner gives them                                                          |
| `src/bag-cookie.ts`                     | The cookie by which the API knows a bag, and what the database keeps of it                                           |
| `src/check-values.ts`                   | What is checked of each parameter and each body, with zod                                                            |
| `src/countries.ts`                      | The countries that the shop sells in, each with currency, tax rate, ways to pay, address needs, time zone            |
| `src/languages.ts`                      | The three languages, and the main one                                                                                |
| `src/currencies.ts`                     | The currencies of those countries. Every variant has a price in each of them                                         |
| `src/fill-in.ts`, `src/fill.ts`         | The products to fill in, and the command that does it                                                                |
| `src/database/`                         | The schema file, what Prisma writes from it, the one way to it, and how a save waits. `shop-pool.ts`: for which shop |
| `src/shops/`                            | Which shop a request is for, the two ways to write a route about one, and the list of all shops                      |
| `migrations/`, `prisma.config.ts`       | Each change of the tables, and the settings of Prisma's tool                                                         |
| `scripts/prisma.mjs`                    | Starts Prisma's tool without its usage report                                                                        |
| `scripts/migrate.mjs`                   | Brings a database up to date: our tables, those of the list of work, and the user of the API with its rights         |
| `src/openapi.ts`, `scripts/openapi.mjs` | Write or check the contract                                                                                          |
| `test/`                                 | The app through HTTP, the settings, the tables, and the files of Prisma                                              |

A module such as returns gets a folder of its own when its plan starts: [add a part](../../docs/how-to/add-a-part.md).

`pnpm --filter @ziwishop/api run database:fill ziwi` fills the first product into the shop with this address, and
`database:fill ziwi second` another one. Each can be filled in once for a shop, because its codes are then taken;
`database:fill ziwi first blue7` makes another one, with that word in its names, codes and addresses. Each size comes with
ten pieces, and each colour with a plain picture, because the shop shows none without one. When a picture fails, the product
stays, not shown.

Pictures from before 2027-01 lie one folder too high. Move each folder that is named by an id from `PICTURES_DIR` into
`PICTURES_DIR/ziwi`: until then the shop answers 404 for them.

A job from before 2027-01 names no shop: this version does not do it, ends it as failed and says so in the log. So before the
change no more orders come in, the old version goes on until this finds no row, and only then does the new one start:
`SELECT name, state, count(*) FROM pgboss.job WHERE name LIKE 'send-%' AND state < 'completed' GROUP BY 1, 2;`

Every open bag from before 2027-01 is lost at that change, because the cookie of a bag has a new name. The pieces in an open
checkout stay held until its 15 minutes are over, and then come back by themselves.

## What others may use

- `./openapi.json`: the contract. The client of both fronts is generated from it. Nobody imports code from here.
- `./test/support/running-api.mjs`: `startApi()`, for the tests of the two fronts. It starts the built API with a folder for
  pictures and a database of its own, a copy of one that the migrations built. That one, `ziwi_test_built_…`, stays on the
  server, and nobody can open it. When the migrations, the contract of the tables or the version of Prisma or pg-boss change,
  the next run builds a new one.

## Rules for this part

- Nothing else reads the environment: a new setting goes into `src/config.ts`, `.env.example` and
  [env.md](../../docs/reference/env.md).
- Nothing else shapes an error. A new one gets a row in [problem-codes.md](../../docs/reference/problem-codes.md).
- **Every question is for one shop,** the one of `inShop` in `src/database/shop-pool.ts`. Outside of it there are no rows, and
  a write is refused. What is read piece by piece after the answer has begun, as a file is, needs `keepShop`.
- A table changes through a migration: [change a table](../../docs/how-to/change-a-table.md).
- A changed route is written into the contract in the same commit:
  [change the contract](../../docs/how-to/change-the-contract.md).
- **Work that nobody waits for is a job.** `src/known-jobs.ts` has its name, its time and how often it is tried, `src/jobs.ts`
  what it does. A job with a time runs at that time of Tunis: one zone for all, and it has no summer time. The night is half
  past three there. A job without one is put on the list with `add`, in the open transaction. It may run twice, so it looks
  first what is still to do. It is told when a try is the last one. When the program is torn
  away in that one, another comes, and it is told the same.
- **Only `main.ts` starts the list.** A test that needs it calls `start` of `WorkList` itself. `add` works without that.
- A job that gets another name leaves its old time in the database, and nobody does that one: take it out with `unschedule`
  of pg-boss. A queue keeps the settings that it was made with.
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/api run test`

## What can fail

- **It does not start and prints "Bad environment"**: a setting is wrong. The message names it.
- **The admin says "Not reachable" while the API runs**: `CORS_ORIGINS` does not name the address of the admin.
- **`/api/health/ready` answers 503**: no database answers at `DATABASE_URL`. Start it: `docker compose up --detach --wait`.
- **It ends and says "The API does not work with this database"**: `DATABASE_URL` names the owner of the tables, as it did up to
  version 0.4.0, or a table has no rule. The line says which. Take the address of `.env.example`, and run `database:migrate`.
- **The log says "password authentication failed" for `ziwi_app`**: that user is not there yet. Run `database:migrate`.
- **The log says `CONTRACT.SIGNATURE_MISSING`**: this database has no tables yet. Run
  `pnpm --filter @ziwishop/api run database:migrate`.
- **The log says "The list of work has trouble"**: no job is done, and the rest of the API works. With an address, or
  `ECONNREFUSED`: the database is away. With `Error` or `unknown`: it takes the connection and does not answer within five
  seconds. With "not installed" or "requires migrations": run `database:migrate`. The list tries again by itself, and says
  "goes on" once it does.
- **No job with a time is done any more, and the log says nothing**: the clock of the server was ahead and was put back. The
  list waits until the time comes again that it has written down, also after a new start. Tell it that this is now, in the
  database: `UPDATE pgboss.version SET cron_on = now(); UPDATE pgboss.schedule SET sent_on = now();`
- **The log says "The job … failed"** with a code: it is tried twice more, or as `src/known-jobs.ts` says. What is left, the
  next run does. For `send-order-email` and `send-note-email`: [the codes](src/mail/README.md).
- **The contract check fails**: the route changed and the contract was not written again. The message has the command.

## Author

[Mohamed Zhioua](https://www.mohamedzhioua.com), under the [MIT licence](../../LICENSE).
