# 0010. Sign-in: buyers and staff apart

- **State:** Proposed (the library is tested before it is taken)
- **Date:** 2026-12-24
- **Rests on:** requirements B2 (buy without an account), D19 and D21; `research/03`, C5

## Context

Of the shoppers who give up at the checkout, 18% say that they had to create an account
(`research/01-storefront-offer.md`, section 6). In the old practice shop that ZIWI replaces, the only roles were admin
and user, and everybody in the admin could do everything (`research/02-admin-and-operations.md`, "Gaps of the old
ZiwiShop admin"). The link between Better Auth, a ready library for sign-in, and an API like ours was still a beta
(`research/03-architecture-and-build.md`, C5).

## Decision

Buyers never need an account to buy. A buyer account is optional. Staff are a separate kind of account with
roles and a second code at sign-in, never the same table or session as buyers.

The recommended library is Better Auth. Before it is installed, a short test checks that it fits NestJS on
Fastify and the chosen Prisma version. On 2026-12-23, Better Auth 1.7.31 accepted Prisma only up to 7.

## Other options, and why not

- **Our own sessions and passwords:** possible, and the fallback if the fit test fails. More code that must be right.
- **A hosted sign-in service:** a monthly cost and buyer data in another company's hands, for a need this small.

## What follows

Nothing is installed yet. Buyer accounts come with step 3, staff roles and the second code with step 7. Until
step 7 the admin has no sign-in and stays off the internet.
