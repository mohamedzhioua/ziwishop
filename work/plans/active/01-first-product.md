# 01: First product

Approved:

Needs: R1, R4

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 1 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 10, and a running PostgreSQL on the builder's machine (open point 1)
- **Rests on:** decisions 0004, 0005, 0006, 0009 and 0018

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

The database joins the project, and one product travels the whole way: saved in PostgreSQL, served by the API, shown on a
shop page and in the admin, in three languages.

## Done means

- [ ] **The step's test:** one product shows in the shop and in the admin, and both get it from the database.
- [ ] One command starts PostgreSQL 18, open to this machine only. `GET /api/health/ready` says that the database answers, and says that it does not when it is stopped. Both are tested.
- [ ] The three tests of [decision 0005](../../../docs/decisions/0005-prisma-version-by-test.md) ran on Prisma 8. Their result is written there: 8 is taken, or 7 with the failing test named.
- [ ] A command fills in one product with two colours and three sizes: six variants, each with its own code. (R1)
- [ ] Each variant has its price as a whole number of the smallest coin, with its currency. The same test runs with a currency of two decimals and one of three. (R4)
- [ ] The product's name and description are kept once per language, so that D23 needs no new table in plan 02.
- [ ] The shop shows the product on its own page in all three languages, made on the server: name, colours, sizes, price. The test fetches the built pages and finds them.
- [ ] The Products page of the admin lists the product with its six variants.
- [ ] A wrong parameter gets a 400 that names it, in the one error shape, and an unknown product a 404. Each front says it in the reader's language.
- [ ] The database tests run on a real PostgreSQL. GitHub always runs them. On a machine without a database `pnpm verify` says in one line that they did not run, and does not count them as passed.

## Slices

1. **Database up.** The file that starts PostgreSQL, its address among the API's settings, the ready route, and the same database beside the check on GitHub.
2. **The Prisma choice.** The three tests, in a scratch folder. Record the result. Read and add the makers' skills of the chosen version: [the list](../../../docs/reference/agent-material.md) names them.
3. **First tables.** Product, its texts per language, colour, size, variant with its price. The first migration, and the command that fills in the product.
4. **API.** The product list and one product, in the module catalogue. The contract and the client in the same commit.
5. **Shop front.** The product page in the Atelier look, with the sample photographs.
6. **Admin.** The Products list.

## Not in this plan

- Creating or editing a product, stock and its history, categories and the menu: plan 02.
- The bag: plan 03.

## Open points

1. **Which PostgreSQL does the builder use?** Suggested: Docker Desktop, already on the owner's laptop. The owner starts it before the session.
2. **The currency of the first product.** Suggested: EUR until question Q1 is answered. The tables accept any currency.
3. **How long may a shop page be kept before it asks the API again?** Decision 0006 leaves this to the first real data. Suggested: decided in slice 5 from Next's own docs of that day, as a decision record. A price in the bag is always asked again.

## Tests and settings that change

- Packages: Prisma with its client and the PostgreSQL driver it asks for. Each version is read on the day it is added.
- New:
  - `R1-variant-is-sold` in the API: "a product has one variant per colour and size, each with its own code and price".
  - `R4-whole-coins` in the API: "a price is a whole number and a currency, for two and for three decimals".
- Changed:
  - `.github/workflows/verify.yml`: from no database to a PostgreSQL 18 beside the one job.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with three languages.

## Proof

_The command that shows it works, and the line it printed._
