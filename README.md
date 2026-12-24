# ZiwiShop

The online clothes shop **ZIWI** and its admin. It replaces the old practice project `ZiwiShop-ecommerce`.

| Part                  | What it is                                       | Built with                             |
| --------------------- | ------------------------------------------------ | -------------------------------------- |
| `apps/api`            | The rules: prices, stock, orders                 | NestJS on Fastify                      |
| `apps/storefront`     | The shop buyers see                              | Next.js, Tailwind CSS                  |
| `apps/admin`          | Where staff run the shop                         | Vite, React, TanStack Router and Query |
| `packages/api-client` | The typed client both fronts use to call the API | Generated from `apps/api/openapi.json` |

Today this is the **foundation**: the three apps start, are checked and talk through one contract. There is no
database, no product and no sign-in yet. What comes next is in [work/roadmap.md](work/roadmap.md).

## Start

Needs Node 24 and pnpm 12.

```sh
pnpm install
pnpm run hooks      # once: installs the git hooks
pnpm verify         # the one check: it passes or fails
```

Run the parts, each in its own terminal:

```sh
pnpm --filter @ziwishop/api run dev          # http://127.0.0.1:3001/api/health/live
pnpm --filter @ziwishop/storefront run dev   # http://localhost:3000
pnpm --filter @ziwishop/admin run dev        # http://localhost:5173
```

The admin has no sign-in yet. Do not put it on the internet.

## Where to read

- [docs/](docs/README.md): what the shop is, what it must do, each decision and its reasons, the look.
- [work/](work/README.md): the roadmap, the plans waiting for approval, tickets, the handoff.
- [AGENTS.md](AGENTS.md): how AI agents work in this repository.

## Sample photographs

The photographs in `apps/storefront/public/sample/` are from Unsplash; their makers are named in
`apps/storefront/public/sample/credits.md`. They are stand-ins.
