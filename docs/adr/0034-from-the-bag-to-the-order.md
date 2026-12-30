# 0034. From the bag to the order

- **State:** Proposed. Plan 03 rests on it, and the owner's yes to that plan accepts it
- **Date:** 2026-12-30
- **Rests on:** needs B1, B2, D5, R2, R3 and R5; decisions 0009, 0012, 0024 and 0025; `research/03-architecture-and-build.md`, C4 and C9

## Context

Nobody signs in to buy, and still each bag must belong to one person. A button is pressed twice. Somebody leaves in the
middle. Earlier records ask for promised pieces and a key, but not who holds them, how long, or where the key comes from.

## Decision

- **A bag is found by a cookie that nobody can guess.** The database keeps its fingerprint only. One cookie serves all three
  countries, with a bag for each. Unchanged for 30 days, a bag is deleted. It has at most 30 pieces, 10 of a variant.
- **A bag promises nothing; its checkout does,** all pieces or none, for 15 minutes. Neither a reload nor a change of the bag
  brings new minutes. An order takes the promise over, without an end.
- **The key of a purchase is the id of its bag,** and counts only with its cookie. A bag is bought once. The order keeps both,
  so the same key again gets the same number, also after a lost answer.
- **The buyer sends back a mark of what they saw:** lines, prices, delivery, total and return rule. Another one is refused.
- **A purchase begins in the module `payment`,** because only that one knows the way to pay. It tells `order` one thing about
  it: whether the order needs a call. So `order` still knows no way to pay.
- **What an order was promised, it keeps:** beside names, prices, tax and address also its language and the return rule.
  `order` and the page of a product ask for that rule, so it is kept in `pricing`, with the cost of delivery.

How a promise lives, and who locks what, stands once: in `docs/architecture/order-and-stock.md`, part 7.

## Other options, and why not

- **Pieces promised when they go into the bag:** many are never bought, and a size would look sold out for hours.
- **Pieces promised only at the last click:** a buyer types an address for a piece that is gone. The research advises 15 minutes.
- **Comparing the total alone:** a second tab swaps M for L at the same price, and the buyer gets L.
- **A key that the browser makes:** nothing ties it to the bag, so two tabs buy one bag twice.
- **The rule for returns in the module `returns`:** `returns` uses `order`, so `order` cannot ask it. That is a circle.

## What follows

There are two cookies, the country and the bag. The lawyer of plan 07 says whether the shop must ask first. There, nginx
limits how often one visitor may ask: new bags are free to make. A card that is refused (plan 04) is tried again on the same order.
