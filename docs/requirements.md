# Requirements

What ZIWI is, for whom, and what it must do.

## What it is

ZIWI is an online clothes shop with its own admin. It replaces the old practice project `ZiwiShop-ecommerce`
(React, Express, MongoDB). The brand on the pages is **ZIWI**. The code project is **ZiwiShop**.

It sells in three countries, Tunisia, France and the United Kingdom, and the buyer chooses the country first
([owner decision 0008](client-decisions/0008-three-countries.md)).

**The goal** is a shop of the same class as the fashion shops we studied (Mango, Les Deux, NN07, Buck Mason, Zara and
others), built as our own code, that the owner can own and show. It is not a goal to sell within weeks. If that becomes
the goal, a ready engine (Shopify or Medusa) is the better road: see [decision 0001](adr/0001-own-code-one-core.md).

**Who uses it:**

- **Buyers**, mostly on a phone. About 8 in 10 visits to fashion sites come from a phone (Contentsquare, a vendor's
  figure; `docs/research/01-storefront-offer.md`).
- **Shop staff**, in the admin: products, stock, orders, returns, discounts, content.

**Version 1 leaves out** what stands under "Next" and "Later" below, and also several warehouses and a marketplace.

**The look** is Atelier, taken from real shops (Les Deux, NN07, Buck Mason): [design/README.md](design/README.md).

**Still open** are answers of the owner that change what we build, above all a real shop or a showcase, men or women, and a
physical shop. [The open questions](open-questions.md) say what we work with until then.

## How to read the lists

Every need keeps its number for good. The lists come from
[the concept page](https://claude.ai/artifact/XqKgugxCgqwMNiTmq3EHUD) the owner accepted on 2026-12-24, and behind it from `docs/research/04-features-seen-on-real-shops.md` (Part C and the feature table).
"Seen in" says in how many real shops we saw it. Nothing here is invented: an idea that was not seen is marked
**idea**. The last column is the step of [the roadmap](../work/ROADMAP.md) that builds it.

A need changes only when the owner decides it. Record his words in [owner decisions](client-decisions/), write the new
text here, and name the record in the same line, as "owner decision" with its number. A need that is dropped keeps its
line, which then begins with "Dropped". A new need takes the number after the highest of its letter.

## Shop front, Version 1

| #   | Need                                                                                                                                                           | Seen in   | Step    |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------- |
| S1  | Menu by person, then type, with New and Sale (owner decision 0007)                                                                                             | 6 shops   | 2, 6    |
| S2  | Search                                                                                                                                                         | 11 of 11  | 6       |
| S3  | Bar on top: delivery, returns, end dates                                                                                                                       | 6 of 10   | 2       |
| S4  | Filters: size, colour, fit, price, fabric                                                                                                                      | 11 of 11  | 6       |
| S5  | Sort: recommended, newest, price                                                                                                                               | 7 of 8    | 6       |
| S6  | Number of products shown                                                                                                                                       | 7 of 9    | 6       |
| S7  | Links to smaller groups above the products                                                                                                                     | 8 of 9    | 2       |
| S8  | Colours and a label on each card                                                                                                                               | 7 of 9    | 2       |
| S9  | Choose the size from the card                                                                                                                                  | 7 of 8    | 3       |
| S10 | Old price beside the sale price, with the lowest price of the last 30 days, in every country (owner decision 0008)                                             | 5 of 5    | 6       |
| S11 | Size buttons. Sold-out sizes stay visible                                                                                                                      | 9 of 10   | 2       |
| S12 | Size guide with garment measurements                                                                                                                           | 9 of 9    | 2       |
| S13 | Height of the model and size worn                                                                                                                              | 8 of 10   | 2       |
| S14 | Fit in words: slim, regular, relaxed                                                                                                                           | 9 of 9    | 2       |
| S15 | Fabric, care and origin                                                                                                                                        | 9 of 9    | 2       |
| S16 | Delivery cost and return rule on the product page, with the days counted from the day the parcel arrives (owner decision 0010)                                 | 10 of 11  | 3       |
| S17 | Shop the look, chosen by hand                                                                                                                                  | 6 of 8    | 6       |
| S18 | Similar products                                                                                                                                               | 8 of 9    | 6       |
| S19 | "Few left" sign, only when it is true                                                                                                                          | 3 of 5    | 3       |
| S20 | Wishlist                                                                                                                                                       | 7 of 11   | 6       |
| S21 | The whole shop front in Arabic, French and English, each at its own address, in every country; Arabic reads from right to left (owner decisions 0003 and 0008) | the owner | 0       |
| S22 | Search engines get a list of the pages and the facts of each product; price and "in stock" only once orders are real (owner decision 0007)                     | the owner | 1, 2, 3 |
| S23 | The buyer chooses the country first. Each country has its own addresses, and its prices in its currency (owner decision 0008)                                  | the owner | 2       |
| S24 | Each shop stands at its own place under one address, with its own name, icon and list of pages (owner decision 0011)                                           | the owner | 3b      |

S1 comes in two parts: New with step 2, and Sale with the sale prices of step 6.

S22 comes in three parts: the list of pages with step 1, the facts of each product with step 2, and price and "in stock" with step 3.

## Buying and paying, Version 1

| #   | Need                                                                                                                   | Seen in                      | Step |
| --- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ---- |
| B1  | Bag with size, colour, quantity, full cost                                                                             | Macy's                       | 3    |
| B2  | Buy without an account                                                                                                 | Macy's and seven help pages  | 3    |
| B3  | Card, PayPal, Apple Pay, Google Pay                                                                                    | H&M, Colorful Standard       | 4    |
| B4  | Home delivery first, and pick-up points later (owner decision 0009)                                                    | 5 of 5                       | 3    |
| B5  | Free delivery above an amount                                                                                          | 10 of 11                     | 3    |
| B6  | Discount code                                                                                                          | Macy's                       | 6    |
| B7  | 10% for the first e-mail sign-up                                                                                       | 6 of 9                       | 6    |
| B8  | Empty bag that offers a next step                                                                                      | Represent, Colorful Standard | 3    |
| B9  | Cash on delivery in Tunisia, with orders to confirm by phone. **Idea**, advised for that country (owner decision 0008) | not seen                     | 3    |

Which ways to pay are possible depends on the country: [decision 0012](adr/0012-payments.md).

## After the sale, Version 1

| #   | Need                                                                        | Seen in                            | Step |
| --- | --------------------------------------------------------------------------- | ---------------------------------- | ---- |
| A1  | Follow an order with e-mail and order number                                | 5 of 7                             | 5    |
| A2  | Start a return online                                                       | 8 of 9                             | 5    |
| A3  | "Withdraw from purchase" link, in every country (owner decision 0008)       | 4 of 9                             | 7    |
| A4  | Clear page: days, cost, time to refund                                      | 9 shops, in part                   | 5    |
| A5  | Longer returns at Christmas                                                 | 6 of 6                             | 5    |
| A6  | Page about access for people with disabilities                              | 8 of 12                            | 7    |
| A7  | Refuse cookies on the first screen                                          | Mango, Colorful Standard           | 7    |
| A8  | Contact page: who runs the shop and how to reach them (owner decision 0008) | not seen; the research asks for it | 7    |

A1 comes in two parts: the page with the order with step 3, and its parcel with step 5.

## Admin, Version 1

Menu: Search (Ctrl+K), Home, Orders, Products, Customers, Discounts, Content, Reports, Settings.

| #   | Need                                                                                                                | Seen in                             | Step |
| --- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---- |
| D1  | Sizes and colours in one table, with a code and a price in each currency (owner decision 0008)                      | Medusa                              | 2    |
| D2  | Pictures for each colour                                                                                            | Medusa                              | 2    |
| D3  | Import and export                                                                                                   | Medusa, Shopify                     | 2    |
| D4  | Categories and collections                                                                                          | Medusa, Saleor, Shopify             | 2    |
| D5  | Stock, with pieces already promised and a low level                                                                 | Vendure, Medusa                     | 2    |
| D6  | Payment state and delivery state kept apart                                                                         | Medusa, Shopify                     | 3    |
| D7  | Tabs with counts, actions on many orders                                                                            | WooCommerce                         | 3    |
| D8  | Order page with one next action and a history                                                                       | Medusa, Shopify, Saleor             | 3    |
| D9  | Notes: private, or sent to the customer                                                                             | WooCommerce                         | 3    |
| D10 | Send part of an order, add tracking                                                                                 | Saleor, Medusa                      | 5    |
| D11 | Return with reason, fee and refund total                                                                            | Medusa                              | 5    |
| D12 | Discounts: percent, amount, free delivery                                                                           | Medusa                              | 6    |
| D13 | Lists of sale prices                                                                                                | Medusa                              | 6    |
| D14 | Customer page with past orders                                                                                      | Shopify, Saleor                     | 3    |
| D15 | Home page pictures, menus, pages                                                                                    | Shopify, WooCommerce                | 6    |
| D16 | Hand-made "looks" and size guides                                                                                   | not seen; the shop front needs them | 2, 6 |
| D17 | Home with tasks and four numbers                                                                                    | Vendure, Shopify                    | 3    |
| D18 | Checklist for a new shop                                                                                            | WooCommerce                         | 7    |
| D19 | Staff accounts with roles                                                                                           | Medusa, Shopify                     | 7    |
| D20 | Search everywhere, Ctrl+K                                                                                           | Medusa, Shopify, Saleor             | 6    |
| D21 | Staff sign-in with a second code, and a history of what staff changed. **Idea**, advised for safety                 | not seen                            | 7    |
| D22 | The admin in the same three languages, changed from its top bar (owner decision 0003)                               | the owner                           | 0    |
| D23 | Names and texts of products, sizes, categories and pages, written once per language (owner decisions 0003 and 0008) | the owner                           | 2, 6 |
| D24 | Staff set the name, logo, colours, texts and countries of their shop (owner decision 0011)                          | the owner                           | 3b   |
| D25 | The owner opens a new shop (owner decision 0011)                                                                    | the owner                           | 3b   |

D5 comes in two parts: stock with its history and the low level with step 2, and the promised pieces with step 3.

D23 for a size: its shared name, such as M or 42, holds in every language, and a name that it has in one language wins there.

## Rules that hold everywhere

From `docs/research/03-architecture-and-build.md` (parts C2 and C4) and the old project's weak points:

- R1. The thing that is sold is a **variant**: one product in one size and one colour.
- R2. Stock is kept per variant and per place, with a history. A piece in a bag being paid is promised, not free.
- R3. Fifty buyers who want five pieces get five. Stock is lowered by one database statement with a condition.
- R4. Money is a whole number of the smallest coin, with its currency. Never a decimal.
- R5. An order keeps its own copy of name, price, tax and address from the moment of purchase.
- R6. Payment state, delivery state and return state are three separate things.
- R7. An order is paid when the payment company's checked message says so, never because a page was opened.
- R8. Every action can be done with the keyboard, and text stays readable (EU accessibility duty).
- R9. Many shops share one program and one database. None of them ever sees what belongs to another (owner decision 0011).

R2 comes in two parts as well: the history with step 2, and the promised pieces with step 3.

## Next: the first months after opening

Shop front: "tell me when it is back" by size (4 of 5), expected delivery date (3 of 5), buyer reviews with fit
(5 of 11), campaign picture between products (3 of 5), switch between model and product pictures (2 of 7),
recently viewed (3 of 9). Buying: line "how much is left until free delivery" (Everlane), express delivery
(5 of 5), pay in parts (8 of 8), gift card (9 of 12), offer for buying several (3 of 3). After the sale: free
exchange for another size (5 of 7). Admin: quick look at an order, draft orders, change an order after purchase,
customer groups, buy some get some, gift cards, saved views.

## Later: when size or demand asks for it

Choice of small or large pictures, size recommendation tool (2 of 8), shopping assistant, phone app, gift
receipt, points or membership, student discount, stock in a physical shop, repair and second-hand, risk level of
an order, orders to suppliers, assistant in the admin.

## Could not be seen

Celio and Jules refused automated visits, so nothing here is about them. Zara was seen only through its app
pictures and one archived page. Full bags and checkouts were not seen (they need an account or a real order).
