# 0001. Our own code, one core with modules

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the concept page ("How it is built: our own code"), accepted by the owner; `research/03-architecture-and-build.md`, parts B and Recommendation

## Decision

We write the shop ourselves, with a deliberately small first version. One API holds every rule about prices,
stock and orders, split into modules (catalogue, pricing, stock, bag, order, payment, delivery, returns, identity,
content). A module is created when its roadmap step starts, not before.

## Other options, and why not

- **Shopify:** fastest to sell, but its payments do not serve Tunisia or Morocco, and the owner wants a project he owns and can show.
- **Medusa or Vendure:** good engines. Chosen instead if the goal becomes sales within weeks, or if one part-time person builds it.
- **Several services:** more parts to run with no need yet.

## What follows

The hard parts are ours to get right: stock under load and money. Step 3 has the test for it (50 buyers, 5
pieces). If step 3 cannot pass that test in reasonable time, we stop and move the core to Vendure; the shop front
and admin survive because they talk to the contract (0008).
