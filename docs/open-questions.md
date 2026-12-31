# Open questions

Questions only the owner can answer. Until there is an answer, we work with the assumption written beside each one. An
assumption is not a decision: the plan it touches says so, and that plan is not approved before the answer.

**One exception.** On 2026-12-26 the owner said to build what is recommended
([owner decision 0007](client-decisions/0007-what-was-recommended.md)). So no plan waits for Q2, Q3, Q4, Q13 or Q17 any more, and
Q6, Q10 and Q11 are planned as written here. They stay on this page because they are facts of the business: only the owner
knows them, and an answer can still change the plan.

Q11, Q13 and Q17 have a **card** below: a small story, a suggestion, and what is built until the answer. The older ones have
none yet.

An answer is an owner decision: record it in [owner decisions](client-decisions/), word for word and together with its card,
and move the question to "Answered".

| #   | Question                                                                                                            | Assumption for now                                                                                      | What it changes                                                       | Blocks step |
| --- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------- |
| Q2  | A real shop with stock, or a showcase?                                                                              | A real shop: every rule is built for real orders                                                        | A showcase can use test payments and sample products, and must say so | none        |
| Q3  | Men, women, or both?                                                                                                | Both, as two entries of the menu. The menu is data, not code, so one can go                             | The first menu and the photographs needed                             | none        |
| Q4  | Is there a physical shop?                                                                                           | No. One stock place at the start; the tables keep a place column                                        | Stock per shop, pick-up in a shop                                     | none        |
| Q6  | Is the name ZIWI free to use?                                                                                       | Yes for now. A pet-food brand from New Zealand uses ZIWI; WiziShop is a French shop platform            | Check the trademark before anything is printed or a domain is bought  | 7           |
| Q7  | Which three real shops does the owner like most?                                                                    | The Atelier look stands as accepted                                                                     | Fine tuning of the look                                               | none        |
| Q10 | Which two addresses: one for the shop, one for the admin?                                                           | Two names under the domain of the owner's portfolio                                                     | The nginx files, sign-in, the links in e-mails                        | 7           |
| Q11 | How many products, and how many visitors at once?                                                                   | A few thousand products and steady visits, no launches at a set hour                                    | The number for the load test; a queue and protection against robots   | 7           |
| Q13 | Who works in the admin, and what may each of them do?                                                               | Three fixed roles, each a list of modules: the owner with everything, one for orders, one for products  | The roles, and the test of every route                                | none        |
| Q17 | What should Reports show?                                                                                           | Its page says that it is not built yet. If no numbers are named when plan 06 begins, it leaves the menu | A slice in plan 06                                                    | none        |
| Q18 | What are the official facts of the business: name, legal form, registration and VAT number, address, e-mail, phone? | They stay empty in `apps/api/src/business.ts`, and no e-mail names them                                 | The foot of each e-mail, the legal pages                              | 7           |

## More on Q10

**The two addresses (Q10):** the API gets none of its own. It answers under the address of the shop and of the admin
([decision 0024](adr/0024-rules-of-the-contract.md)).

## The cards

An answer can be as short as "Q11 A". They speak to the owner.

### Q11. How many people at once

- **Story:** at eight in the evening a new collection goes online, and everybody who follows you comes in the same minute.
- **A, suggested:** no launches at a set hour. A few thousand products and steady visits: one server is enough.
- **B:** such launches. Then a queue, a test with many visitors and protection against robots are planned.
- **Until you answer:** built as in A. Plan 07 waits for a number to test with.

### Q13. Who works in the admin

- **Story:** somebody helps you pack. Should they see what you earned this month, or change a price?
- **A, suggested:** three roles: you with everything, one for orders, one for products.
- **B:** everybody who signs in may do everything. The history still says who did what.
- **Until you answer:** plan 07 is written as in A. The admin is not online before it.

### Q17. What Reports shows

- **Story:** on Monday morning you click "Reports" in the admin. What do you want to see first?
- **A, suggested:** the entry leaves the menu until you say what you want there. Home shows the tasks of the day and four numbers anyway.
- **B:** you name the two or three numbers that you look at every week, and plan 06 builds them.
- **Until you answer:** the page says that it is not built yet, as today. Plan 06 takes it out of the menu.

## Answered

| Date       | Question                                                                                                                                                             | Answer                                                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-24 | Which look, which features, which stack?                                                                                                                             | As recommended ([owner decision 0001](client-decisions/0001-the-recommended-design.md))                                                                          |
| 2026-12-24 | One repository, or one per app?                                                                                                                                      | One, as recommended ([owner decision 0002](client-decisions/0002-one-repository.md))                                                                             |
| 2026-12-24 | Q5. Arabic as well?                                                                                                                                                  | Yes: "arabe , french ,english" ([owner decision 0003](client-decisions/0003-three-languages.md))                                                                 |
| 2026-12-24 | Q8. Who hosts it, and where?                                                                                                                                         | "we are going to be the devops", on his own server ([owner decision 0004](client-decisions/0004-our-own-server.md))                                              |
| 2026-12-24 | Is the admin in three languages too, which language opens when a browser asks for none of the three, which package for the admin, and does GitHub run the check now? | The suggested answers: yes, English, `use-intl`, yes ([owner decision 0005](client-decisions/0005-build-the-starter.md))                                         |
| 2026-12-26 | Q9, Q12, Q14, Q15, Q16: the Arabic typeface, products not ready yet, who cancels an order, accounts for buyers, search engines                                       | As recommended ([owner decision 0007](client-decisions/0007-what-was-recommended.md))                                                                            |
| 2026-12-27 | Q1. Which country sells first?                                                                                                                                       | Three at once, and the buyer chooses the country first: Tunisia, France and the United Kingdom ([owner decision 0008](client-decisions/0008-three-countries.md)) |
| 2026-12-31 | How many days has a buyer to send a piece back, and from which day?                                                                                                  | 15 days, from the day the parcel arrives ([owner decision 0010](client-decisions/0010-returns-and-three-tests.md))                                               |
| 2026-12-31 | One shop, or many shops in one program?                                                                                                                              | Many, all under one address for now ([owner decision 0011](client-decisions/0011-many-shops.md))                                                                 |

### What Q1 also answers

- **Which tax rate holds, and what must an invoice say?** Each country has one rate, and its prices include it. To start: 19%
  in Tunisia, 20% in France and the United Kingdom. The accountant of the business confirms them. Each line of an order
  keeps the rate and the amount. What else an invoice must say is for the accountant to name. (plan 03)
- **How long are names, addresses and orders kept?** As long as the law on accounts asks of the business. As we read it, that
  is 10 years in France and Tunisia and 6 in the United Kingdom. (plan 03, and the legal pages of plan 07)
- **When a whole order comes back, does its cost of delivery go back too?** Yes, the standard cost, in every country.
  (plan 05)
- **Do we show who made each garment, with an address?** Yes, on the product page in France. (plan 07)

The research on the law is in `docs/research/02-admin-and-operations.md`, sections 1 and 4.
