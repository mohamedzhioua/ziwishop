# Code map

Written by `scripts/map.mjs` from the code and from each part's `README.md`. Do not edit it: run `pnpm run map`.

| Part | What it does | Uses | Files |
| --- | --- | --- | --- |
| [apps/admin/](../apps/admin/README.md) | Lets staff run each shop: products, stock, orders, returns, discounts, content. | api-client | 223 |
| [apps/api/](../apps/api/README.md) | Holds every rule about prices, stock and orders, and answers the shop front and the admin. | bag, catalogue, content, order, payment, pricing, stock | 282 |
| [apps/api/src/modules/bag/](../apps/api/src/modules/bag/README.md) | Owns what a buyer has chosen before paying, in each country, and finds it by the cookie of their browser. | catalogue, pricing, stock | 7 |
| [apps/api/src/modules/catalogue/](../apps/api/src/modules/catalogue/README.md) | Owns the products with their colours, sizes, variants, pictures and texts, the tree of the categories, the... | pricing, stock | 62 |
| [apps/api/src/modules/content/](../apps/api/src/modules/content/README.md) | Owns the bar on top, and answers for what stands around every page of the shop: today that bar and the menu. | catalogue | 8 |
| [apps/api/src/modules/order/](../apps/api/src/modules/order/README.md) | Owns the orders: each is a bag that was bought, with its own copy of what was bought, who bought it and where to,... | bag, catalogue, pricing, stock | 32 |
| [apps/api/src/modules/payment/](../apps/api/src/modules/payment/README.md) | Owns the ways to pay and what is to be paid for each order, and begins every purchase, because only it knows how it... | order | 6 |
| [apps/api/src/modules/pricing/](../apps/api/src/modules/pricing/README.md) | Owns the prices: what each variant costs at a given moment, in each currency of the countries that the shop sells in. | none | 9 |
| [apps/api/src/modules/stock/](../apps/api/src/modules/stock/README.md) | Owns how many pieces of each variant lie at the stock place, the history of every change, how many of them are... | none | 7 |
| [apps/storefront/](../apps/storefront/README.md) | Shows the shop to buyers. | api-client | 158 |
| [packages/api-client/](../packages/api-client/README.md) | Gives both fronts one typed function for each route of the API. | none | 21 |

Other folders: `scripts/` 18 files.
