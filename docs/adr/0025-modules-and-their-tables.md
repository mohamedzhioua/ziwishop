# 0025. Modules, and the tables they own

- **State:** Accepted ([owner decision 0007](../client-decisions/0007-what-was-recommended.md))
- **Date:** 2026-12-25
- **Rests on:** needs R2, R3 and D5; decisions 0001, 0009, 0011 and 0012; the review of 2026-12-25

## Context

Decision 0001 names ten modules and says nothing about tables. A check refuses an import across a border, but it cannot see
one module writing into the table of another, and the NestJS skill in `apps/api` even allows reading there. Discounts,
search, pictures, settings and the history of staff had no home.

## Decision

**Each table has one owner.** Only the owner's code reads or writes it. Others ask its service, in the same transaction.
A table may point to a row of another owner, so that the database keeps the data whole, but code never follows that pointer
into the other table.

**Who may use whom**, and no circle: Pricing, Stock and Identity use nobody. Catalogue uses Pricing and Stock. Content uses
Catalogue. Bag uses Catalogue, Pricing and Stock. Order uses the same three and Bag. Payment uses Order. Delivery uses
Order and Stock. Returns uses Order, Payment and Stock. Pricing and Stock know a variant only by its id.

**Homes:** discounts, sale prices and the cost of delivery in Pricing; search and pictures in Catalogue; a setting with the
module that uses it; the history of staff in Identity. E-mail is shared code of the app, like the settings it starts with.

**Inside a module:** controller, service, repository. Background work runs inside the program of the API.

## Other options, and why not

- **Every module may read every table:** a change of one table then breaks code that nobody thought of.
- **The cost of delivery in Delivery:** Order asks for the cost and Delivery reads the order it sends. That is a circle.
- **Order calls Payment:** Payment sets the state of the order when the money came. That is a circle too.

## What follows

Some questions take two steps where one query would do. Plan 06 decides whether the filters may read across tables in one
query, because they are the first place where it could be slow. The checks still see imports only, so a reader of a change
looks for the tables. Reports have no home until question Q17 is answered.
