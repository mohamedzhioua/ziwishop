# 01: First product

Approved:

Needs: S22, R1, R4

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 1 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plans 10 and 11, and a running PostgreSQL on the builder's machine (open point 1). It builds from two pages: [how the API is built](../../../docs/architecture/backend-design.md), and [what the database keeps](../../../docs/architecture/data-model.md), parts 1 and 2
- **Rests on:** decisions 0004, 0005, 0006, 0009 and 0018, and 0022 to 0025

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

The database joins the project, and one product travels the whole way: saved in PostgreSQL, served by the API, shown on a
shop page and in the admin, in three languages.

## Done means

- [ ] **The step's test:** one product shows in the shop and in the admin, and both get it from the database.
- [ ] One command starts PostgreSQL 18, open to this machine only. `GET /api/health/ready` says that the database answers, and says that it does not when it is stopped. Both are tested.
- [ ] The four tests of [decision 0005](../../../docs/adr/0005-prisma-version-by-test.md) ran on Prisma 8. Their result is written there: 8 is taken, or 7 with the failing test named.
- [ ] A command fills in one product with two colours and three sizes: six variants, each with its own code. (R1)
- [ ] Each variant has its price as a whole number of the smallest coin, with its currency. The same test runs with a currency of two decimals and one of three. (R4) The shop has one currency, a setting of the API, EUR until question Q1 is answered, and the module pricing refuses a price in another one. The tables take any currency.
- [ ] A price is a row with the day from which it holds. A new price is a new row, and the old one is still there. The row with the latest start that has begun counts; of two with the same start, the one written last.
- [ ] The product's name and description, and the name of each colour, are kept once per language, so that D23 needs no new table for them in plan 02.
- [ ] The shop shows the product on its own page in all three languages, made on the server: name, colours, sizes, price. The page of a colour stands at `/<language>/products/<address>`, with the word `products` in all three languages. Before a size is chosen, the page shows the lowest price among the variants of this colour, with the word "from" in front when they are not all the same. The API works it out; a front never computes it. The list of the API carries the same number, for the list pages of plan 02. The test fetches the pages of the built shop and finds them, also that of a product which was added after the build.
- [ ] The shop front gives search engines a list of its pages in all three languages. A product that was added after the build is in it. (S22, first part)
- [ ] Arabic pages load Amiri for titles and IBM Plex Sans Arabic for texts. French and English pages load neither.
- [ ] The Products page of the admin lists the product with its six variants.
- [ ] A wrong parameter gets a 400 in the one error shape, with a list of fields: the name of the parameter and a code. An unknown product gets a 404, and its page says "not found" in the reader's language, from `src/app/[locale]/not-found.tsx`. Next sends these words as data that the browser draws, so the test checks the status and finds the sentence in the answer, not in an `<h1>`. Each front turns the codes into words, in the reader's language.
- [ ] The database tests run on a real PostgreSQL. GitHub always runs them: with `CI` set, a missing database fails. On a machine without a database `pnpm verify` says in one line that they did not run, and does not count them as passed.

## Slices

1. **Database up.** The file that starts PostgreSQL, its address among the API's settings, the ready route, and the same database beside the check on GitHub.
2. **The Prisma choice.** The four tests, in a scratch folder. Record the result. Read and add the makers' skills of the chosen version: [the list](../../../docs/reference/agent-skills.md) names them.
3. **First tables.** Product and colour with their texts per language, size, variant, and the price as a row with a start date. The first migration, and the command that fills in the product.
4. **API.** The product list and one product, in the modules catalogue and pricing, with one group of routes for the shop and one for the admin. The codes of a wrong field are a closed list in the contract, so a front without words for one fails the type check. The answer for one product holds its texts, the colour of the asked address in full (its variants with size, code and price), and of the other colours only name and address. It names the fields that it took from the main language, so that the page can mark them with that language. The contract and the client in the same commit.
5. **Shop front.** The product page in the Atelier look, with the sample photographs. How long it is kept, and what a buyer sees when the API is down. Its test adds a product after the build. The list of pages for search engines, and the two Arabic typefaces.
6. **Admin.** The Products list.

## Not in this plan

- Creating or editing a product, stock and its history, categories and the menu: plan 02.
- The bag: plan 03.

## Open points

1. **Which PostgreSQL does the builder use?** Suggested: Docker Desktop, already on the owner's laptop. The owner starts it before the session.
2. **The currency of the shop.** Suggested: one currency, a setting of the API, EUR until question Q1 is answered. The tables take any currency.
3. **How long is a shop page kept before the API is asked again?** A short time, and no refresh when staff save: the shop front has no route that could take such a message. The bag and the checkout ask each time. The time itself is decided in slice 5 from Next's own docs of that day, as a decision record: decision 0006 leaves it to the first real data.
4. **Do sizes come from one shared list?** Suggested: yes, sorted from small to large, because the filter and the size guide need the same ones.

## Docs that change

- `docs/architecture/c4-model.md`, `docs/architecture/backend-design.md` and `docs/architecture/data-model.md`: what stands there as step 1 becomes today.
- `docs/architecture/`: two new pages. One on the design of the shop front: its addresses, how long a page is kept, what a buyer sees when the API is down. One on the design of the admin: one form for every list, one for every detail page. `docs/README.md` leads to both.
- `docs/adr/0004-postgresql.md`: the database is there. `docs/adr/0005-prisma-version-by-test.md` and `docs/adr/0011-background-work.md`: the result of the four tests. `docs/adr/`: a new record says how long a page is kept.
- `docs/reference/env.md`, `docs/reference/problem-codes.md`, `docs/reference/docs-sources.md` and `docs/reference/agent-skills.md`: the new settings, errors, packages and skills.
- `docs/devops-ci-note.md`: the database beside the one job.
- `docs/design/README.md`: the Arabic typefaces are there. `docs/design/screens.md`: the product page and the list of products, with their pictures.
- `README.md`, `AGENTS.md`, `apps/api/README.md`, `apps/api/AGENTS.md`, `apps/storefront/README.md`, `apps/storefront/AGENTS.md` and `apps/admin/README.md`: each describes the starter of today, without a database, without a rule, and without a page for a product or for one that is gone.

## Risks

- **The API is down while a page is made.** A page that is kept still opens. For one that was never made the shop front has nothing to show: it has no error page today. The buyer then gets a page in their language that says so, with a button to try again. Its test stops the API.
- **The contract can no longer be written.** Its script starts the API without any setting (`apps/api/scripts/openapi.mjs`), and a test wants a default for each one (`apps/api/test/config.test.ts`). The address of a database breaks both, and `pnpm run contract:check` turns red in slice 1. So the API starts without reaching the database, and the ready route says that it is missing.
- **Prisma 8 is new.** The four tests come before anything is built on it. When one fails, version 7 is taken (decision 0005).
- **The check is green although no database test ran.** On GitHub a missing database is a failure. On a laptop the one line says it.

## Tests and settings that change

- Packages: Prisma with its client and the PostgreSQL driver it asks for. Each version is read on the day it is added.
- New:
  - `R1-variant-is-sold` in the API: "a product has one variant per colour and size, each with its own code and price".
  - `R4-whole-coins` in the API: "a price is a whole number and a currency, for two and for three decimals".
  - `S22-list-of-pages` in the shop front: "the list for search engines holds each page in three languages, and a product added after the build".
- Changed:
  - `.github/workflows/verify.yml`: from no database to a PostgreSQL 18 beside the one job.
  - `apps/api/package.json`, its scripts `build`, `typecheck` and `test`: from no database to one. Prisma writes its client before each of them, and the tests need PostgreSQL.
  - `apps/api/tsconfig.json` and `apps/api/eslint.config.js`: from today's folders to the settings file of Prisma as well. The lint refuses that file today (tried).
  - `apps/api/vitest.config.ts`: from tests without a database to tests that find clean tables.
  - `knip.json`: from the API's entries of today to the settings file of Prisma as well.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with three languages.
- 2026-12-26, from the review in plan 11: the pages it builds from, dated prices, the names of colours, two groups of routes, the list of fields in an error, a product added after the build, the risks, and every setting that changes. After two readers: the one currency, which price row counts, the address of the page, the price with "from", the page "not found", the four tests for Prisma, and the shared list of sizes.
- 2026-12-26, owner decision 0007: the five records are accepted, and the list for search engines (S22) and the Arabic typefaces (Q9) come here.

## Proof

_The command that shows it works, and the line it printed._
