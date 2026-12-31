# Roadmap

Seven steps, as shown to the owner on the concept page, and one that the owner added on 2026-12-31 (3b). Each step ends with a test that can fail. Admin screens are built
inside every step, never left to the end. Where each plan stands is in [the index](INDEX.md); this page does not say it.

| Step | Name                   | What it holds                                                                                             | The test that ends it                                    | Version  | Plan                                                                                                                                                                                         |
| ---- | ---------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Foundation and starter | The repository, the three apps, the contract, the checks, full docs, three languages, the check on GitHub | `pnpm verify` passes on a fresh clone                    | `v0.1.0` | [00](plans/done/00-foundation.md), [08](plans/done/08-docs-and-work.md), [09](plans/done/09-languages.md), [10](plans/done/10-devops-base.md), [11](plans/done/11-structure-and-releases.md) |
| 1    | First product          | The database, and one product all the way through                                                         | It shows in the shop and in the admin, from the database | `v0.2.0` | [01](plans/done/01-first-product.md)                                                                                                                                                         |
| 2    | Products and stock     | Sizes, colours, photos, stock, categories, size guides                                                    | A real product is added with nothing but the admin       | `v0.3.0` | [02](plans/done/02-products-and-stock.md)                                                                                                                                                    |
| 3    | Buying                 | Bag, buying without an account, the first way to pay                                                      | 50 buyers want 5 pieces. Only 5 are sold                 | `v0.4.0` | [03](plans/active/03-buying.md)                                                                                                                                                              |
| 3b   | Many shops             | One program, one database and one address for many shops, each with its own look                          | Of two shops, none ever shows anything of the other      | `v0.5.0` | [12](plans/active/12-many-shops.md)                                                                                                                                                          |
| 4    | Online payment         | Pay online through one payment company                                                                    | Repeated or fake payment messages change nothing         | `v0.6.0` | [04](plans/active/04-online-payment.md)                                                                                                                                                      |
| 5    | After the sale         | Sending, returns                                                                                          | Returning part of an order pays back the right amount    | `v0.7.0` | [05](plans/active/05-after-the-sale.md)                                                                                                                                                      |
| 6    | Find and sell          | Search, filters, offers, looks, home page content                                                         | Filters show only sizes in stock                         | `v0.8.0` | [06](plans/active/06-find-and-sell.md)                                                                                                                                                       |
| 7    | Safe to open           | Staff roles, second code, legal pages, access for everyone, our own server                                | A backup is really restored                              | `v1.0.0` | [07](plans/active/07-safe-to-open.md)                                                                                                                                                        |

Step 2 also brings the three countries, each with its own prices
([decision 0032](../docs/adr/0032-countries-chosen-first.md)). So no step waits for a country any more.

When a step is finished, the owner releases it under its version: [how](../docs/how-to/release.md).

## Order

The steps are built in this order. A checkout cannot be trusted before variants, stock per place, whole-number money and
order copies exist, so step 3 never starts before step 2 is done. Step 3b comes before step 4, because each later step adds
tables, and a table is cheaper to build for many shops than to change.

## After Version 1

The "Next" and "Later" lists in [the requirements](../docs/requirements.md). None of them has a plan yet.
