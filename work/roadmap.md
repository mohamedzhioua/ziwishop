# Roadmap

Seven steps, as shown to the owner on the concept page. Each step ends with a test that can fail. Admin screens
are built inside every step, never left to the end.

| Step | Name               | What it holds                                                                   | The test that ends it                                    | Plan                                        | State                                       |
| ---- | ------------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------- | ------------------------------------------- |
| 0    | Foundation         | The repository, the three apps as skeletons, the contract, the checks, the docs | `pnpm verify` passes on a fresh clone                    | [00](plans/active/00-foundation.md)         | Built 2026-12-24; lint waits for ticket 001 |
| 1    | First product      | The database, and one product all the way through                               | It shows in the shop and in the admin, from the database | [01](plans/active/01-first-product.md)      | Waits for approval                          |
| 2    | Products and stock | Sizes, colours, photos, stock, categories, size guides                          | Staff add a real product without a developer             | [02](plans/active/02-products-and-stock.md) | Waits for approval                          |
| 3    | Buying             | Bag, buying without an account, the first way to pay                            | 50 buyers want 5 pieces. Only 5 are sold                 | [03](plans/active/03-buying.md)             | Waits for Q1, Q2                            |
| 4    | Online payment     | Pay online through one payment company                                          | Repeated or fake payment messages change nothing         | [04](plans/active/04-online-payment.md)     | Waits for Q1                                |
| 5    | After the sale     | Sending, returns, exchanges                                                     | Returning part of an order pays back the right amount    | [05](plans/active/05-after-the-sale.md)     | Waits for approval                          |
| 6    | Find and sell      | Search, filters, offers, looks, home page content                               | Filters show only sizes in stock                         | [06](plans/active/06-find-and-sell.md)      | Waits for approval                          |
| 7    | Safe to open       | Staff roles, second code, legal pages, access for everyone                      | A backup is really restored                              | [07](plans/active/07-safe-to-open.md)       | Waits for Q1, Q8                            |

Q1, Q2, Q8: see `docs/open-questions.md`.

## Order

The steps are built in this order. A checkout cannot be trusted before variants, stock per place, whole-number
money and order copies exist, so step 3 never starts before step 2 is done.

## After Version 1

The "Next" and "Later" lists in `docs/requirements.md`. None of them has a plan yet.
