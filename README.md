# ZIWI

![The ZIWI logo in cream on dark green: the W is a coat being closed](docs/design/logo/banner.svg)

[![The check on main](https://github.com/mohamedzhioua/ziwishop/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/mohamedzhioua/ziwishop/actions/workflows/verify.yml)
[![MIT licence](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)

By [Mohamed Zhioua](https://www.mohamedzhioua.com).

An online clothes shop with its admin, for three countries and three languages. AI agents build it in the open, under the
direction of one person. The requests, plans, decisions and proofs are files in this repository, so you can follow how it is
made.

> [!WARNING]
> Not finished, and not online. In Tunisia one can buy, on your own machine and with made-up people. There is no sign-in, so do
> not put it on the internet: whoever reaches the admin can change products and prices.

| English, prices in pounds                                                                                                                                    | Arabic, prices in dinars                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| ![Product page of a wool coat in English with the price in pounds: size L is chosen, size S is struck through as sold out](docs/images/shop-product-en.webp) | ![The same product page in Arabic, laid out from right to left, with the price in Tunisian dinars](docs/images/shop-product-ar.webp) |

| Admin: a price in each currency                                                                                                              | Admin in French: a count against an old number is refused                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Admin in English: the sizes S to XL of a coat, each with its code and a price in dinars, euros and pounds](docs/images/admin-product.webp) | ![Admin in French: a count of 11 pieces is refused because there are 16 by now, and nothing was saved](docs/images/admin-stock-refused.webp) |

The coat is a sample, and its photograph is a stand-in from Unsplash. "Search" is only a word so far.

## What works, and what comes

| Step                  | What it holds                                                      | State              |
| --------------------- | ------------------------------------------------------------------ | ------------------ |
| 0. Foundation         | Three apps, one contract between them, the checks, three languages | Released, `v0.1.0` |
| 1. First product      | From the database to the shop and the admin                        | Released, `v0.2.0` |
| 2. Products and stock | Sizes, colours, pictures, stock, categories, size guides           | Released, `v0.3.0` |
| 3. Buying             | A bag, and buying without an account                               | Released, `v0.4.0` |
| 3b. Many shops        | One program for several shops, each with its own look              | Planned            |
| 4. Online payment     | One payment company                                                | Planned            |
| 5. After the sale     | Sending and returns                                                | Planned            |
| 6. Find and sell      | Search, filters, offers                                            | Planned            |
| 7. Safe to open       | Sign-in, staff roles, our own server                               | Planned            |

Each step ends with a test that can fail: [the roadmap](work/ROADMAP.md) names it.

What already works:

- **A price in each currency.** Tunisia, France and the United Kingdom each have their own prices, kept as whole numbers of
  the smallest coin (pence, cents, millimes), so nothing is rounded.
- **Stock with a history.** One statement in the database changes the number and writes down why. If the stock changed while
  you were counting, your count is refused and you are asked to check it.
- **Arabic, French and English everywhere,** in the shop and in the admin. Arabic turns the whole page around.
- **A menu that staff make.** It comes from the categories, and an entry stands there only when it leads to something that is
  sold in that country.
- **Buying without an account,** in Tunisia, with cash on delivery. The checkout holds the pieces for 15 minutes, and a button
  that is pressed twice makes one order. The buyer gets an e-mail and follows the order with its number.
- **Orders for staff.** They confirm by phone, write notes, see each customer, and find on Home what there is to do.
- **All products as a file.** Staff change it in a spreadsheet and bring it back. First they see what it would change, then
  all of it is saved or nothing.

![The product page on a phone in Arabic, French and English, with prices in dinars, euros and pounds](docs/images/shop-phone.webp)

## How it is built with AI agents

One person decides what is built and why. The agents are Claude models in Claude Code; the last line of almost every commit
names the one that helped. They write the plans, the code, the tests and these pages. [The
logo](docs/design/logo/README.md) was drawn by OpenAI's Codex, from a brief that Claude wrote.

```mermaid
flowchart LR
  A[A request,<br>word for word] --> B[A plan with<br>'done means' lines]
  B --> C{The owner's yes,<br>with its date}
  C --> D[Small slices,<br>side by side]
  D --> E[Fresh agents read<br>what they did not write]
  E --> F[One check, here<br>and on GitHub]
  F --> G[main]
```

1. **A plan before code.** Big work is [a plan](work/README.md) that says when it is done. Nothing of it is built before the
   owner's yes stands in it. One yes may cover several plans: that of 26 December 2026 was given for steps 1 to 7, each to
   be built only after another agent has reviewed its plan. So far it stands in plans 1 to 3.
2. **Small slices, side by side.** [Several agents build at once](.agents/skills/build-next/SKILL.md), each in its own
   working copy. The rule is: the test comes first, and is seen failing.
3. **Fresh readers.** An agent that built none of it reads the change and looks for what is wrong. What is true gets
   repaired, or becomes a ticket when it can wait. For the first product two readers came before the merge and [two after
   it](https://github.com/mohamedzhioua/ziwishop/pull/2).
4. **Limits in code.** In Claude Code, [a guard](scripts/guard.mjs) stops forced pushes, skipped git hooks, releases and
   secret files, and asks before every push. It has [tests of its own](scripts/test/guard.test.mjs).
5. **Memory in files.** [Decisions](docs/adr/README.md) say why, and [the handoff](work/HANDOFF.md) says where the last
   session stopped. So the next agent starts from the repository and not from a chat.

**See one from beginning to end:** the first product. [The plan](work/plans/done/01-first-product.md) with the request, the
yes, the slices and the proof; [the
repairs](https://github.com/mohamedzhioua/ziwishop/commit/ddf314efe5846688ad7c57807b1240d06b057d74) after the readers; [the
pull request](https://github.com/mohamedzhioua/ziwishop/pull/1); and
[the release](https://github.com/mohamedzhioua/ziwishop/releases/tag/v0.2.0).

**What this does not claim.** The readers are agents too: no second person has reviewed the code. Agents merge their own pull
requests once the check is green, because the owner allowed it. On 31 December 2026 that check ran 2,736 tests of the
product, 982 of them in the API on a real PostgreSQL. No person has used the admin yet: an agent that had not read its code
put one garment into the shop through its pages. Nobody has tried the shop on Safari, Firefox, a real phone or with a screen
reader yet, and nobody who reads Arabic or French every day has checked the texts.

## Start

You need Node 24.15 (or a later 24), pnpm 12 (`corepack enable` brings it) and Docker. On Windows use PowerShell or Git
Bash.

This fetches the project, starts PostgreSQL 18 for your machine only, builds the tables and writes a first product:

```sh
git clone https://github.com/mohamedzhioua/ziwishop.git
cd ziwishop
pnpm install
cp apps/api/.env.example apps/api/.env
docker compose up --detach --wait
pnpm --filter @ziwishop/api run database:migrate
pnpm --filter @ziwishop/api run database:fill ziwi
```

`database:migrate` also makes the user `ziwi_app`. The API works as this one: it owns no table, and sees one shop at a time.

Then start each part in its own terminal:

```sh
pnpm --filter @ziwishop/api run dev
pnpm --filter @ziwishop/storefront run dev
pnpm --filter @ziwishop/admin run dev
```

- The API: <http://127.0.0.1:3001/api/health/live>
- The shop: <http://localhost:3000/ziwi>
- The admin: <http://localhost:5173>, where you choose the shop

Look at <http://localhost:3000/ziwi/gb/en/products/merino-crew-neck-navy> and at "Products" in the admin. The page shows a plain
colour where the pictures above show a photograph: add your own in the admin.

`pnpm verify` is the one check. Without the database it leaves out the database tests and says so; with it, some tests
also need Chrome or Edge. `docker compose stop` stops the database and keeps what is in it.

## The parts

| Part                                                 | What it is                                        | Built with                             |
| ---------------------------------------------------- | ------------------------------------------------- | -------------------------------------- |
| [apps/api](apps/api/README.md)                       | The rules: products, prices, stock, orders        | NestJS on Fastify, Prisma, PostgreSQL  |
| [apps/storefront](apps/storefront/README.md)         | The shop buyers see                               | Next.js, Tailwind CSS                  |
| [apps/admin](apps/admin/README.md)                   | Where staff run the shop                          | Vite, React, TanStack Router and Query |
| [packages/api-client](packages/api-client/README.md) | The typed client for the API, used by both fronts | Generated from `apps/api/openapi.json` |

The rules live in the API alone, so each is written once and both fronts follow it. [Four
drawings](docs/architecture/c4-model.md) show how the parts talk to each other.

## Where to read

- [docs/](docs/README.md): one table, from a question to the page that answers it.
- [work/](work/README.md): what is asked, planned and done.
- [AGENTS.md](AGENTS.md): the rules for every agent that works here.
- [CONTRIBUTING.md](CONTRIBUTING.md): how to help. [SECURITY.md](SECURITY.md): how to report a security problem.

## The author

ZIWI is a project of [Mohamed Zhioua](https://www.mohamedzhioua.com), who decides what is built and why, and directs the AI agents that build it.
More of the same author: [the portfolio](https://www.mohamedzhioua.com) and [GitHub](https://github.com/mohamedzhioua).

## Licence

[MIT](LICENSE) for our own code and texts: you may use them, also in a product you sell, as long as the licence with the
author's name stays with every copy or large part of them. The sample photograph and the skills copied from the makers of our tools
[keep their own terms](THIRD_PARTY_NOTICES.md).
