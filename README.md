# ZiwiShop

The online clothes shop **ZIWI** and its admin. It replaces the old practice project `ZiwiShop-ecommerce`.

| Part                                                 | What it is                                        | Built with                             |
| ---------------------------------------------------- | ------------------------------------------------- | -------------------------------------- |
| [apps/api](apps/api/README.md)                       | The rules: prices, stock, orders                  | NestJS on Fastify                      |
| [apps/storefront](apps/storefront/README.md)         | The shop buyers see                               | Next.js, Tailwind CSS                  |
| [apps/admin](apps/admin/README.md)                   | Where staff run the shop                          | Vite, React, TanStack Router and Query |
| [packages/api-client](packages/api-client/README.md) | The typed client for the API, used by both fronts | Generated from `apps/api/openapi.json` |

Today **one product travels the whole way**: one command writes it into the database, the API serves it, and the shop shows
it on its own page with its pictures, to buyers in Tunisia, France and the United Kingdom, each in Arabic, French and
English. A size that is sold out stands there struck through. In the admin staff make categories, collections and size
guides, add a product, change its texts, its categories, its collections, its size guide, its fabric, fit and care, its
colours, the pictures of each, and its sizes with a code and a price in each currency, and show it in the shop or hide it.
They say how many pieces came in, were damaged or were counted, and see the history of each size. They download all products
as a file for a spreadsheet, and bring the changed file back in. They write the bar on top of the shop for each country. The
shop has a menu, and a page for each category, for each collection and for what is new. Nobody can buy yet, and there is no
sign-in. What comes next is on [the roadmap](work/ROADMAP.md).

## Start

Needs Node 24.15 (or a later 24), pnpm 12, Docker Desktop for the database, and Chrome or Edge for one of the tests.

```sh
pnpm install
pnpm run hooks      # once: installs the git hooks
pnpm verify         # the one check: it passes or fails
```

Copy `apps/api/.env.example` to `apps/api/.env` once. Without it the API answers no web page, and the admin says "Not
reachable".

Start the database, then the parts, each in its own terminal:

```sh
docker compose up --detach --wait            # PostgreSQL 18 at 127.0.0.1:5435, for this machine only
pnpm --filter @ziwishop/api run dev          # http://127.0.0.1:3001/api/health/live
pnpm --filter @ziwishop/storefront run dev   # http://localhost:3000
pnpm --filter @ziwishop/admin run dev        # http://localhost:5173
```

The database starts empty. Two commands build its tables and write the first product:

```sh
pnpm --filter @ziwishop/api run database:migrate
pnpm --filter @ziwishop/api run database:fill
```

They use the database of this repository. For another one the first command takes its address behind `--db`, the second reads
`DATABASE_URL`.

Then look at <http://localhost:3000/gb/en/products/merino-crew-neck-navy> and at "Products" in the admin.

`docker compose stop` stops the database and keeps what is in it.

The admin has no sign-in yet. Do not put it on the internet.

## Asking for work

Say what you want in your own words. Small work becomes a ticket. Big work becomes a plan in `work/plans/active/`, and it
waits for the owner's yes, which stands with its date after `Approved:`. [How work moves](work/README.md) has the rest.

## Where to read

- [docs/](docs/README.md): one table, from a question to the page that answers it.
- [work/](work/README.md): what is asked, planned and done.
- [AGENTS.md](AGENTS.md): how AI agents work here. Codex reads it, and Claude Code reads it through `CLAUDE.md`.

## What the git hooks do

| When            | What runs                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Before a commit | The two generated pages are written; then style, docs' text, secrets, docs and work are checked |
| On the message  | Its form, such as `feat(api): ...`                                                              |
| Before a push   | `pnpm verify`, then a look for unused code, then a look for known holes in the packages         |

## Sample photographs

The photographs in `apps/storefront/public/sample/` are from Unsplash; their makers are named in
`apps/storefront/public/sample/credits.md`. They are stand-ins.
