# 01. First product

- **Step:** 1 of the roadmap
- **Approved:** <!-- the owner writes his name and the date here. An agent never fills this line. -->
- **Needs first:** a running PostgreSQL on the builder's machine (Docker Desktop started, or the owner's word to use another one)
- **Covers:** rules R1, R2, R4 (first tables only); decisions 0004, 0005, 0009

## Goal

The database joins the project, and one product travels the whole way: saved in PostgreSQL, served by the API,
shown on a shop page and in the admin.

## Done means

- [ ] `docker compose up` (or the documented other way) gives a PostgreSQL 18 that the API connects to; `GET /api/health/ready` says the database answers, and says it does not when the database is stopped.
- [ ] The three Prisma tests of decision 0005 ran on Prisma 8.0.1 and their result is written into that decision: 8 is taken, or 7.10.1 with the failing test named.
- [ ] A seed command creates one product with two colours and three sizes (six variants), each with a price in minor units and a currency.
- [ ] The shop front shows that product on its own page, rendered on the server: name, colours, sizes, price. The page test fetches the built page and finds them.
- [ ] The admin's Products page lists that product with its six variants. Its test stubs the network at the `fetch` level.
- [ ] Both fronts read it only through `@ziwishop/api-client`; `pnpm verify` fails when the contract and the client are out of step.
- [ ] An integration test runs against a real PostgreSQL and is part of `pnpm verify` when a database is reachable; when none is, `verify` says so in one line and does not report those tests as passed.

## Slices

1. **Database up.** Compose file for PostgreSQL 18 on 127.0.0.1 only, the API's `DATABASE_URL` in its settings, the ready check.
2. **The Prisma choice.** The three tests of decision 0005, in a scratch branch of the schema. Record the result. Install the chosen version's agent skills after reading what they contain (`docs/reference/agent-material.md`).
3. **First tables.** Product, colour, size, variant with price in minor units, stock place (one). The first migration. The seed.
4. **API.** Read routes for one product and the product list. The contract and the client updated in the same commit.
5. **Shop front.** The product page in the Atelier look, with the sample photographs.
6. **Admin.** The Products list.

## Not in this plan

Creating or editing a product in the admin (step 2). Stock numbers and their history (step 2). Categories and the
menu (step 2). The bag (step 3).

## Open points

1. **Which PostgreSQL does the builder use?** Suggested: Docker Desktop, already installed on the owner's laptop, started by the owner before the session.
2. **The currency of the seeded product.** Suggested: EUR until question Q1 is answered; the tables accept any currency.
