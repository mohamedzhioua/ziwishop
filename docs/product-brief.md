# Product brief

## What it is

ZIWI is an online clothes shop with its own admin. It replaces the old practice project `ZiwiShop-ecommerce`
(React, Express, MongoDB). The brand on the pages is **ZIWI**. The code project is **ZiwiShop**.

## The goal

A shop of the same class as the fashion shops we studied (Mango, Les Deux, NN07, Buck Mason, Zara and others),
built as our own code, that the owner can own and show. It is not a goal to sell within weeks. If that becomes the
goal, a ready engine (Shopify or Medusa) is the better road: see [decision 0001](decisions/0001-own-code-one-core.md).

## Who uses it

- **Buyers**, mostly on a phone. About 8 in 10 visits to fashion sites come from a phone (Contentsquare, a
  vendor's figure; `docs/research/01-storefront-offer.md`).
- **Shop staff**, in the admin: products, stock, orders, returns, discounts, content.

## What Version 1 does

The full list with its sources is in [requirements.md](requirements.md). In short:

- A shop front where a buyer finds a product, sees size, fit, fabric, delivery cost and the return rule, and
  buys without an account.
- An admin where staff add products with sizes and colours, keep stock, handle orders and returns.
- Rules that are strict about stock and money: a piece is never sold twice, and prices are whole numbers of the
  smallest coin.
- Three languages everywhere: Arabic (from right to left), French and English.

## What Version 1 does not do

Buyer reviews, a size recommendation tool, points or membership, a phone app, a shopping assistant, gift cards,
several warehouses, a marketplace. They are listed as Next or Later in [requirements.md](requirements.md).

## The look

**Atelier**: a warm off-white page, near-black text, one bottle green, a serif for titles, large photographs.
It comes from real shops (Les Deux, NN07, Buck Mason). See [design/atelier.md](design/atelier.md).

## What is still open

Four answers of the owner that change what we build are not in yet: the first country, a real shop or a showcase, men or
women, a physical shop. Each has an assumption we work with until he answers: [open-questions.md](open-questions.md).

## Where this comes from

- The owner's words: [his requests](../work/requests/2026-12-24-owner-requests.md) and [his decisions](owner-decisions/).
- The research of 2026-12-24: `docs/research/` (four reports).
- The concept page he accepted: <https://claude.ai/artifact/XqKgugxCgqwMNiTmq3EHUD>. On 2026-12-24 he wrote
  "im with everything recomended".
