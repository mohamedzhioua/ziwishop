# Words

One word for one thing, in the code, the admin and the docs.

## The shop

| Word               | Meaning                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Shop               | One business on this program, with its own products, orders and staff. ZIWI is the first.                               |
| Address, of a shop | One word, such as `ziwi`: the first part of its addresses. It stands in its cookies and folders too, and never changes. |
| The shop           | The pages that a buyer sees: the shop front. "In the shop" below means there.                                           |
| Product            | A garment as the buyer thinks of it: "Merino crew-neck". It is not sold directly.                                       |
| Variant            | One product in one colour and one size. The thing that is sold, stocked and priced.                                     |
| SKU                | The code of a variant.                                                                                                  |
| Colour             | A colour of a product. Pictures belong to a colour.                                                                     |
| Address            | The last part of the link to a colour, a category or a collection: `merino-crew-neck-navy`.                             |
| In the shop        | Staff have shown the product. Before that it is not shown yet; later it can be hidden.                                  |
| For sale           | A variant that we still sell. A sold-out one is for sale: it has no free piece at the moment.                           |
| Size               | S, M, 42: one list for all products. It may have a name in a language, such as "Taille unique".                         |
| Sold out           | No piece of a size, or of any size of a product, can be bought now. It stays visible.                                   |
| Few left           | Some pieces of a size are free, but fewer than its low level. The shop says so, and never how many.                     |
| New                | First shown in the last 30 days. Hidden and shown again, a product is not new again.                                    |
| Size guide         | A table of garment measurements, not of the body. Each product names one or none.                                       |
| Measure            | One column of a size guide, such as chest width. Its numbers are kept in whole millimetres.                             |
| Fabric             | What a product is made of: its fibres, each with its share. The main lining has one of its own.                         |
| Fibre              | Wool, cotton, polyester: one of the names that a label may use. The list is in the code.                                |
| Fit                | How a piece sits on the body: slim, regular or relaxed.                                                                 |
| Origin             | The country where a piece was made.                                                                                     |
| Model              | The person who wears a colour in its pictures: how tall, and in which size.                                             |
| Category           | Where a product sits in the menu: person, then type, then a smaller group.                                              |
| Collection         | A hand-made group of products for a page or a campaign.                                                                 |
| Look               | A hand-made set of products worn together ("shop the look").                                                            |
| Stock place        | A place that holds pieces. One at the start.                                                                            |
| Stock              | Pieces of a variant at a stock place.                                                                                   |
| Stock line         | One variant at one stock place, with its pieces, how many of them are promised, and its low level.                      |
| Low level          | With fewer free pieces than this, a variant sold in the shop stands on the list of low stock.                           |
| Promised           | Pieces held for a checkout or an order not yet sent. Not free to sell.                                                  |
| Free               | Stock minus promised: the pieces that can still be bought.                                                              |
| Stock history      | Every change of stock with its reason.                                                                                  |
| Bag                | What a buyer has chosen before paying. Shops call it cart or basket; we say bag.                                        |
| Checkout           | Where a bag is paid. It holds the pieces for 15 minutes, until its end.                                                 |
| Holder             | For whom a piece is promised: a bag or an order.                                                                        |
| Key                | What a purchase is known by: the id of its bag. The same key again buys nothing more.                                   |
| Mark               | A fingerprint of what a buyer saw at the checkout. Another one is refused.                                              |
| Order              | A bag that was bought. It keeps its own copy of names, prices, tax, delivery, return rule and address.                  |
| Order address      | Who bought and where the parcel goes: e-mail, name, phone, two lines, postcode, town.                                   |
| To confirm         | An order in cash that nobody has called about yet. Staff call the buyer, then confirm or cancel it.                     |
| Country rule       | What a country asks: its delivery, the amount from which that is free, the days and the fee of a return.                |
| Payment state      | Where the money is: waiting, paid, refunded in part, refunded.                                                          |
| Delivery state     | Where the pieces are: not sent, sent in part, sent, delivered.                                                          |
| Return             | Pieces coming back, with a reason, a fee and a refund total.                                                            |
| Minor units        | Money as a whole number of the smallest coin: 1999 for 19.99 EUR, 19990 for 19.990 TND.                                 |
| Sale price         | A lower price for a time. The old price stays beside it.                                                                |
| Announcement bar   | The bar on top of the shop: delivery, returns, end dates. Each country has its own, with a text in each language.       |
| Buyer              | Whoever uses the shop front, with or without an order.                                                                  |
| Customer           | A buyer with an order, as staff see them in the admin.                                                                  |
| Country            | Where we sell: Tunisia, France, the United Kingdom. In each link it stands behind the shop: `/ziwi/tn`.                 |
| Main language      | The one whose text must always be there: English, in every country.                                                     |
| Version            | Goes up when a product, a category, a collection or a size guide is saved, or a size changes. An old one is refused.    |
| Staff              | A person who signs in to the admin. Never the same account as a buyer.                                                  |

## The code

| Word          | Meaning                                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Front         | The shop front or the admin. "Both fronts" means the two together.                                                           |
| Contract      | `apps/api/openapi.json`: what the API promises. Both fronts talk to it through `packages/api-client`.                        |
| Schema file   | `apps/api/src/database/contract.prisma`: the tables. Prisma calls it a contract; we do not. It writes two files beside it.   |
| Migration     | One change of the tables, as files in `apps/api/migrations/`. Each database is brought up to date with them, in their order. |
| Module        | One subject inside the API, such as stock or order, in a folder of its own.                                                  |
| Part          | An app, a package or a module: a folder with one job and its own `README.md`.                                                |
| The one check | `pnpm verify`: every check, the cheapest first. It passes or fails.                                                          |
| Guard         | `scripts/guard.mjs`: it stops an AI agent before a forbidden act, or makes it ask.                                           |

## The work

| Word           | Meaning                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| Need           | One line of [the requirements](docs/requirements.md), with a number that never changes, such as S11. |
| Owner decision | Something the owner decided about the shop, in his own words.                                        |
| Decision       | A technical choice that is costly to undo, with the options that were not taken.                     |
| Step           | One of the seven steps of [the roadmap](work/ROADMAP.md). Each ends with a test that can fail.       |
| Plan           | Big work. It waits for the owner's approval.                                                         |
| Ticket         | Small work.                                                                                          |
| Slice          | A piece of a plan that ends with the one check passing.                                              |
| Proof          | The command that showed the work is done, and the line it printed.                                   |
