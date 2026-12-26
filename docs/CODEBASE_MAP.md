# Code map

Written by `scripts/map.mjs` from the code and from each part's `README.md`. Do not edit it: run `pnpm run map`.

| Part | What it does | Uses | Files |
| --- | --- | --- | --- |
| [apps/admin/](../apps/admin/README.md) | Lets staff run the shop: products, stock, orders, returns, discounts, content. | api-client | 39 |
| [apps/api/](../apps/api/README.md) | Holds every rule about prices, stock and orders, and answers the shop front and the admin. | none | 37 |
| [apps/storefront/](../apps/storefront/README.md) | Shows the shop to buyers. | none | 30 |
| [packages/api-client/](../packages/api-client/README.md) | Gives the admin, and from plan 01 on the shop front, one typed function for each route of the API. | none | 21 |

Other folders: `scripts/` 18 files.
