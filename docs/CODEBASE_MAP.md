# Code map

Written by `scripts/map.mjs` from the code and from each part's `README.md`. Do not edit it: run `pnpm run map`.

| Part | What it does | Uses | Files |
| --- | --- | --- | --- |
| [apps/admin/](../apps/admin/README.md) | Lets staff run the shop: products, stock, orders, returns, discounts, content. | api-client | 133 |
| [apps/api/](../apps/api/README.md) | Holds every rule about prices, stock and orders, and answers the shop front and the admin. | catalogue, pricing, stock | 141 |
| [apps/api/src/modules/catalogue/](../apps/api/src/modules/catalogue/README.md) | Owns the products with their colours, sizes, variants, pictures and texts, the tree of the categories, and the size... | pricing, stock | 41 |
| [apps/api/src/modules/pricing/](../apps/api/src/modules/pricing/README.md) | Owns the prices: what each variant costs at a given moment, in each currency of the countries that the shop sells in. | none | 5 |
| [apps/api/src/modules/stock/](../apps/api/src/modules/stock/README.md) | Owns how many pieces of each variant lie at the stock place, the history of every change, and the low level of each. | none | 7 |
| [apps/storefront/](../apps/storefront/README.md) | Shows the shop to buyers. | api-client | 67 |
| [packages/api-client/](../packages/api-client/README.md) | Gives both fronts one typed function for each route of the API. | none | 21 |

Other folders: `scripts/` 18 files.
