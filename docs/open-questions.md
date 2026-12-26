# Open questions

Questions only the owner can answer. Until there is an answer, we work with the assumption written beside each one. An
assumption is not a decision: the plan it touches says so, and that plan is not approved before the answer.

Q11 to Q17 have a **card** below: a small story, a suggestion, and what is built until the answer. The older ones have none
yet.

An answer is an owner decision: record it in [owner decisions](client-decisions/), word for word and together with its card,
and move the question to "Answered".

| #   | Question                                                  | Assumption for now                                                                                                                                                                                                                                                                                                                  | What it changes                                                                                          | Blocks step |
| --- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------- |
| Q1  | Which country sells first?                                | EUR as the one currency of the shop, a setting (plan 01). Money is built for any currency (also 3 decimals, as the dinar)                                                                                                                                                                                                           | The payment company, cash on delivery, EU price and withdrawal rules, tax, the language that opens first | 3 to 7      |
| Q2  | A real shop with stock, or a showcase?                    | A real shop: every rule is built for real orders                                                                                                                                                                                                                                                                                    | A showcase can use test payments and sample products, and must say so                                    | 3, 4        |
| Q3  | Men, women, or both?                                      | The menu is data, not code, so either works                                                                                                                                                                                                                                                                                         | The first menu and the photographs needed                                                                | 2           |
| Q4  | Is there a physical shop?                                 | No. One stock place at the start; the tables keep a place column                                                                                                                                                                                                                                                                    | Stock per shop, pick-up in a shop                                                                        | 2           |
| Q6  | Is the name ZIWI free to use?                             | Yes for now. A pet-food brand from New Zealand uses ZIWI; WiziShop is a French shop platform                                                                                                                                                                                                                                        | Check the trademark before anything is printed or a domain is bought                                     | 7           |
| Q7  | Which three real shops does the owner like most?          | The Atelier look stands as accepted                                                                                                                                                                                                                                                                                                 | Fine tuning of the look                                                                                  | none        |
| Q9  | Which Arabic typeface?                                    | The typeface of the reader's own device. Three are proposed on [the architecture page](https://claude.ai/artifact/ACCyYrciGaYgpFghhbcAzj), after pictures of real Arabic shops: Amiri for titles with IBM Plex Sans Arabic for texts (suggested), IBM Plex Sans Arabic alone, or Noto Kufi Arabic, which Ounass and Level Shoes use | The Arabic pages                                                                                         | none        |
| Q10 | Which two addresses: one for the shop, one for the admin? | Two names under the domain of the owner's portfolio                                                                                                                                                                                                                                                                                 | The nginx files, sign-in, the links in e-mails                                                           | 7           |
| Q11 | How many products, and how many visitors at once?         | A few thousand products and steady visits, no launches at a set hour                                                                                                                                                                                                                                                                | The number for the load test; a queue and protection against robots                                      | 7           |
| Q12 | May staff prepare a product that buyers do not see yet?   | Yes: hidden until somebody presses "Show in the shop"                                                                                                                                                                                                                                                                               | One column more in plan 02, and a button in the admin                                                    | 2           |
| Q13 | Who works in the admin, and what may each of them do?     | Three roles: the owner with everything, one for orders, one for products                                                                                                                                                                                                                                                            | The roles, and the test of every route                                                                   | 7           |
| Q14 | Who may cancel an order, and until when?                  | Staff, as long as the parcel is not sent. A cash order that nobody confirms by phone is cancelled too                                                                                                                                                                                                                               | The states of an order; one page more if the buyer may                                                   | 3           |
| Q15 | Do buyers get an account in Version 1?                    | None is built. Suggested: no                                                                                                                                                                                                                                                                                                        | One slice of plan 03, the library for sign-in, more personal data                                        | 3, slice 8  |
| Q16 | Do search engines get a list of pages and product facts?  | Nothing is built for it. Suggested: yes, as a new need, S22                                                                                                                                                                                                                                                                         | Small pieces in plans 01 and 02                                                                          | none        |
| Q17 | What should Reports show?                                 | Its page says that it is not built yet. Suggested: out of the menu until there is an answer                                                                                                                                                                                                                                         | A slice in plan 06                                                                                       | none        |

## More on Q1 and Q10

**The first country (Q1)** also answers these:

- Which tax rate holds, and what must an invoice say? (plan 03)
- How long are names, addresses and orders kept? (plan 03, and the legal pages of plan 07)
- When a whole order comes back, does its cost of delivery go back too? In the EU it does. (plan 05)
- Do we show who made each garment, with an address? In the EU that is a duty, and no need asks for it yet. (plan 02)

The two about the EU come from `docs/research/02-admin-and-operations.md`, sections 1 and 4.

**The two addresses (Q10):** the API gets none of its own. It answers under the address of the shop and of the admin
([decision 0024](adr/0024-rules-of-the-contract.md), proposed).

## The cards

An answer can be as short as "Q12 A". They speak to the owner.

### Q11. How many people at once

- **Story:** at eight in the evening a new collection goes online, and everybody who follows you comes in the same minute.
- **A, suggested:** no launches at a set hour. A few thousand products and steady visits: one server is enough.
- **B:** such launches. Then a queue, a test with many visitors and protection against robots are planned.
- **Until you answer:** built as in A. Plan 07 waits for a number to test with.

### Q12. Products that are not ready yet

- **Story:** on Monday somebody types in a new jacket. Its photographs come on Thursday. Until then no buyer should see it.
- **A, suggested:** a new product is hidden until somebody presses "Show in the shop".
- **B:** a product is in the shop as soon as it is saved.
- **Until you answer:** plan 02 is written as in A, and waits.

### Q13. Who works in the admin

- **Story:** somebody helps you pack. Should they see what you earned this month, or change a price?
- **A, suggested:** three roles: you with everything, one for orders, one for products.
- **B:** everybody who signs in may do everything. The history still says who did what.
- **Until you answer:** plan 07 is written as in A, and waits. The admin is not online before it.

### Q14. Who may cancel an order

- **Story:** a buyer orders at noon and writes an hour later: "Sorry, wrong size, please cancel."
- **A, suggested:** staff cancel it, as long as the parcel is not sent. An order to be paid at the door that nobody confirms by phone is cancelled too.
- **B:** the buyer cancels with a button, as long as the parcel is not sent. That is one page more.
- **Until you answer:** plan 03 is written as in A, and waits.

### Q15. Accounts for buyers

- **Story:** somebody bought a shirt and comes back a month later.
- **A, suggested:** no account in the first version. They buy with their e-mail address, and follow an order with that address and the order number. No need on the list asks for accounts.
- **B:** an account for those who want one: a password, old orders, saved addresses. That is one slice more in plan 03, and more personal data to protect.
- **Until you answer:** the slice in plan 03 says "waits for Q15", and is not built.

### Q16. Search engines

A search engine understands a shop better when it gets a list of all pages and the facts of each product: name, price, sizes, in stock or not.

- **Story:** somebody searches for "black linen shirt". With the facts, the result can show our price and that the shirt is in stock. Without them it is a plain link.
- **A, suggested:** yes, as a new need (S22), in small pieces with plans 01 and 02.
- **B:** not in the first version.
- **Until you answer:** nothing is built for it.

### Q17. What Reports shows

- **Story:** on Monday morning you click "Reports" in the admin. What do you want to see first?
- **A, suggested:** the entry leaves the menu until you say what you want there. Home shows the tasks of the day and four numbers anyway.
- **B:** you name the two or three numbers that you look at every week, and plan 06 builds them.
- **Until you answer:** the page says that it is not built yet, as today.

## Answered

| Date       | Question                                                                                                                                                             | Answer                                                                                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 2026-12-24 | Which look, which features, which stack?                                                                                                                             | As recommended ([owner decision 0001](client-decisions/0001-the-recommended-design.md))                                  |
| 2026-12-24 | One repository, or one per app?                                                                                                                                      | One, as recommended ([owner decision 0002](client-decisions/0002-one-repository.md))                                     |
| 2026-12-24 | Q5. Arabic as well?                                                                                                                                                  | Yes: "arabe , french ,english" ([owner decision 0003](client-decisions/0003-three-languages.md))                         |
| 2026-12-24 | Q8. Who hosts it, and where?                                                                                                                                         | "we are going to be the devops", on his own server ([owner decision 0004](client-decisions/0004-our-own-server.md))      |
| 2026-12-24 | Is the admin in three languages too, which language opens when a browser asks for none of the three, which package for the admin, and does GitHub run the check now? | The suggested answers: yes, English, `use-intl`, yes ([owner decision 0005](client-decisions/0005-build-the-starter.md)) |
