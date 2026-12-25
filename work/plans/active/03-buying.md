# 03: Buying

Approved:

Needs: S9, S16, S19, B1, B2, B4, B5, B8, B9, D5, D6, D7, D8, D9, D14, D17, R2, R3, R5, R6

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 3 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 02, and the answers to Q1 (country) and Q2 (a real shop or a showcase)
- **Rests on:** decisions 0009, 0010, 0011 and 0012

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

A buyer puts pieces in the bag and buys them without an account, with the first way to pay. Staff see the order and act on
it. A piece is never sold twice.

## Done means

- [ ] **The step's test:** 50 buyers try to buy 5 pieces at the same moment. Exactly 5 orders exist, the stock is 0, and nothing is promised twice. It runs on a real PostgreSQL. (R3)
- [ ] The bag shows size, colour, quantity and the full cost (pieces, delivery, total) before the checkout. (B1) An empty bag offers a next step. (B8)
- [ ] A buyer finishes a purchase without an account: contact, address, delivery, way to pay, and a page with the order number. (B2, B4)
- [ ] The size can be chosen on the card. (S9) The cost of delivery and the return rule are on the product page. (S16)
- [ ] Delivery is free above an amount that is set in the admin. (B5)
- [ ] Pieces in a checkout are promised for a set time, and are free again when the checkout is left. (R2, D5)
- [ ] The order keeps its own copy of names, prices, tax and address. Changing the product later does not change it. (R5)
- [ ] Payment state and delivery state are separate, and each change is in the order's history. (R6, D6)
- [ ] The buyer gets an e-mail in the language of the purchase. The job that sends it is made in the same transaction as the order.
- [ ] The "few left" sign shows only when the stock is under the low level. (S19)
- [ ] Admin: the order list with tabs and counts and actions on many orders (D7), the order page with one next action and the history (D8), private and customer notes (D9), a customer page with past orders (D14), Home with tasks and four numbers (D17).
- [ ] If the first country is Tunisia or Morocco: cash on delivery, with a list of orders to confirm by phone. (B9)

## Slices

1. The bag: add, change, remove, and its page.
2. Promised pieces and the one SQL statement that lowers stock, with the 50-buyers test first.
3. The checkout without an account; the ways to deliver and what they cost.
4. The first way to pay, behind the payment interface.
5. The order: its copy of the facts, its states, its history, and the e-mail as background work.
6. Admin: the order list and the order page.
7. Admin: customers and Home.
8. A buyer's account, for those who want one, after the fit test of decision 0010.

## Not in this plan

- Paying online through a payment company: plan 04.
- Sending and returns: plan 05.
- Discount codes: plan 06.

## Open points

1. **Q1, the first country.** It decides the first way to pay. Suggested: Tunisia or Morocco, cash on delivery with a list of orders to confirm by phone. A country of the EU: plan 04 is built together with this one, because cash on delivery is rare there (France: 4%). If B9 falls away, its number leaves the `Needs:` line before the owner approves.
2. **Q2, a real shop or a showcase?** Suggested: real. A showcase uses a test way to pay and says so on every page.
3. **Pick-up points (B4).** Suggested: home delivery first. Pick-up points come from the list of the courier, so they wait until one is chosen. If they wait, the owner's yes to that is recorded as an owner decision that changes B4, before he approves.
4. **Who sends the e-mails?** Suggested: chosen in slice 5 among the services that deliver to the first country, as a decision record.

## Tests and settings that change

- Packages: pg-boss, the sender of e-mails, and the sign-in library for slice 8. Each is read again on the day it is added.
- New, in the API:
  - `R3-fifty-buyers-five-pieces`: "50 at once want 5 pieces: 5 orders, stock 0".
  - `D5-R2-promised-pieces`: "a piece in a checkout is not free, and is free again after the set time".
  - `R5-order-keeps-its-copy`: "a changed product does not change an old order".
  - `D6-R6-states-apart`: "a payment does not move the delivery, and a delivery does not move the payment".
  - `B5-free-delivery`: "delivery costs nothing from the amount on, and its price one coin below it".
  - `B9-cash-on-delivery`: "an order to pay in cash waits on the list to confirm by phone".
- New, in the shop front:
  - `B1-B8-bag`: "the bag shows every cost, and an empty bag leads on".
  - `B2-B4-buy-without-account`: "a buyer without an account gets an order number".
  - `S9-size-on-card`, `S16-delivery-and-return-rule`, `S19-few-left`: "each shows only what the API says".
- New, in the admin:
  - `D7-order-list`, `D8-order-page`, `D9-notes`, `D14-customer`, `D17-home`: "each shows and does what its need says".
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form.

## Proof

_The command that shows it works, and the line it printed._
