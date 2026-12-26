# Code map

Written by `scripts/map.mjs` from the code and from each part's `README.md`. Do not edit it: run `pnpm run map`.

| Part | What it does | Uses | Files |
| --- | --- | --- | --- |
| [apps/admin/](../apps/admin/README.md) | Lets staff run the shop: products, stock, orders, returns, discounts, content. | api-client | 39 |
| [apps/api/](../apps/api/README.md) | Holds every rule about prices, stock and orders, and answers the shop front and the admin. | catalogue, pricing | 51 |
| [apps/api/src/modules/catalogue/](../apps/api/src/modules/catalogue/README.md) | Owns the products with their colours, sizes, variants and texts, and shows them to the shop and to the admin. | pricing | 8 |
| [apps/api/src/modules/pricing/](../apps/api/src/modules/pricing/README.md) | Owns the prices: what each variant costs at a given moment, in the one currency of the shop. | none | 5 |
| [apps/storefront/](../apps/storefront/README.md) | Shows the shop to buyers. | none | 30 |
| [packages/api-client/](../packages/api-client/README.md) | Gives the admin, and from plan 01 on the shop front, one typed function for each route of the API. | none | 21 |

Other folders: `scripts/` 18 files.
