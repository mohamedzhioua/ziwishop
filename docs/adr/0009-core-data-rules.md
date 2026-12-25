# 0009. Money, variants, stock and order states

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** rules R1 to R7 in `requirements.md`; `research/03`, C2 and C4, and "Classic mistakes, and where ZiwiShop stood"

## Context

About one piece of clothing in five that is bought online in Europe comes back, and an order can be paid, half sent and
partly returned at the same time (`research/02-admin-and-operations.md`, "Finding first" and section 3). In October 2026
the makers of a ready shop engine published a warning: two people at the checkout at the same moment could be sold the
same piece (`research/03-architecture-and-build.md`, "Finding first" and C4). The first country, and with it the
currency, was not known (question Q1).

## Decision

1. **Money** is a whole number of the smallest coin plus a currency code. The number of decimals comes from the currency (2 for the euro, 3 for the Tunisian dinar).
2. **The variant** (one product, one colour, one size) is what is sold, priced and stocked.
3. **Stock** is kept per variant and per stock place, with a history of every change. Pieces in an unpaid bag at checkout or an unsent order are "promised".
4. **Lowering stock** is one SQL statement with a condition, never read, compute, write.
5. **An order** copies names, prices, tax and address at purchase.
6. **Payment, delivery and return** are three separate states.
7. **Paid** means the payment company's checked message said so.

## Other options, and why not

Each of these replaces something the old project did: decimal prices, one stock number on the product, `isPaid`
and `isDelivered` flags. They were the old project's weak points.

## What follows

The stock place column exists from the first table even with one place (question Q4). These rules get their
tables in steps 1 to 3, and the test "50 buyers want 5 pieces, only 5 are sold" proves rules 3 and 4.
