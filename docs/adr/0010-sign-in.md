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

Buyers never need an account to buy. Whether they may have one is question Q15 of
[the open questions](../open-questions.md); until it is answered, none is built. Staff are a separate kind of account with
roles and a second code at sign-in, never the same table or session as buyers.

The recommended library is Better Auth. Before it is installed, a short test checks that it fits NestJS on
Fastify and the chosen Prisma version. On 2026-12-23, Better Auth 1.7.31 accepted Prisma only up to 7: its
`peerDependencies` on the npm registry name `^5.0.0 || ^6.0.0 || ^7.0.0`, and 1.7.32 of that day names the same (read on
2026-12-25).

## Other options, and why not

- **Our own sessions and passwords:** possible, and the fallback if the fit test fails. More code that must be right.
- **A hosted sign-in service:** a monthly cost and buyer data in another company's hands, for a need this small.

## What follows

Nothing is installed yet. The library, its test, staff roles and the second code come with step 7. Only if the owner says
yes to Q15 do the library and its test come earlier, with accounts for buyers in step 3. Until step 7 the admin has no
sign-in and stays off the internet.
