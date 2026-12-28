# 0022. Ids and rules for every table

- **State:** Accepted ([owner decision 0007](../client-decisions/0007-what-was-recommended.md)). 0032 changes two lines. A price includes its country's tax, each country has one rate in the list of countries (plan 03), and the law of any of the countries can ask for prices without tax.
- **Date:** 2026-12-25
- **Rests on:** needs A1, R2, R4 and R5; decision 0009; `research/03-architecture-and-build.md`, C2 and "Tax"; `research/02-admin-and-operations.md`, version 1, items 10 and 14

## Context

Plan 01 makes the first tables, and every later plan builds on them. The rules on money and stock were fixed (0009), but no
page said how a row is numbered, how a price is kept, or what may be deleted. The review of 2026-12-25 found this.

## Decision

- **An id** is made by the database with `uuidv7()` of PostgreSQL 18. An order also has a short number for people (A1).
  It is drawn at random and does not count up.
- **A price** is a row with a start date. A new price is a new row, and no price is overwritten.
- **Tax:** a price includes it. The rate and the amount are copied to each order line (R5). The rate waits for question Q1.
- **Taken off sale, never deleted:** everything that was sold or has a stock history.
- **A history** has a line for each change, with a "who" that stays empty until staff can sign in (plan 07). A number and
  its line in the history change in one transaction.
- **A migration only adds, from the first version that the server runs.** What it adds, the version before can leave empty.
  What is no longer used goes one release later, so that the version before still runs. Before that version no database
  holds anything we keep, so a migration may also change or remove.

## Other options, and why not

- **Ids that count 1, 2, 3:** whoever sees two of them can tell how much we sell in between.
- **Fully random ids:** new rows land all over the index, and a big table gets slow. The database skill in `apps/api` advises against them.
- **One price on the variant, and a history later:** the past cannot be rebuilt. In the EU a sale has to name the lowest price of the last 30 days (S10).
- **Prices without tax:** the buyer pays the price with tax, so that is the number that has to be exact.

## What follows

To ask for "the price now" is to ask for the row with the latest start that has begun, not to read a column. A wrong price
is corrected by a new row. Once the server runs, taking something out of a table needs two releases. We change this record
if PostgreSQL is replaced, or if the law of the first country asks for prices without tax.
