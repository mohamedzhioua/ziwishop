# 03. Buying

- **Step:** 3 of the roadmap
- **Approved:** <!-- the owner writes his name and the date here. An agent never fills this line. -->
- **Needs first:** plan 02 done; answers to Q1 (country) and Q2 (real shop or showcase)
- **Covers:** S9, S16, S19; B1, B2, B4, B5, B8, B9; D6 to D9, D14, D17; rules R2 to R6

## Goal

A buyer puts pieces in the bag and buys them without an account, with the first way to pay. Staff see the order
and act on it. A piece is never sold twice.

## Done means

- [ ] **The step's test:** 50 buyers try to buy 5 pieces at the same moment. Exactly 5 orders exist, stock is 0, and nothing is promised twice. It runs against a real PostgreSQL.
- [ ] The bag shows size, colour, quantity and the full cost (pieces, delivery, total) before the checkout. An empty bag offers a next step.
- [ ] A buyer completes a purchase with no account: contact, address, delivery choice, way to pay, confirmation with an order number.
- [ ] The size can be chosen from the product card; delivery cost and the return rule are on the product page.
- [ ] Free delivery above an amount set in the admin.
- [ ] Pieces in a checkout are promised for a set time and are free again when the checkout is left.
- [ ] The order keeps its own copy of names, prices, tax and address: changing the product afterwards does not change the order.
- [ ] Payment state and delivery state are separate; each change is in the order's history.
- [ ] The buyer gets a confirmation e-mail; the e-mail job is created in the same transaction as the order.
- [ ] The "few left" sign shows only when stock is under the low level.
- [ ] Admin: order list with tabs and counts, actions on many orders, an order page with one next action and the history, private and customer notes, a customer page with past orders, Home with tasks and four numbers.

## Slices

1. The bag: add, change, remove; the bag page.
2. Promised stock and the conditional stock update, with the 50-buyers test first.
3. The checkout without an account; delivery choices and costs.
4. The first way to pay, behind the payment interface (decision 0012).
5. The order: its copy of the facts, its states, its history; the confirmation e-mail as a background job (decision 0011).
6. Admin: order list and order page.
7. Admin: customers and Home.
8. Optional buyer account (decision 0010, after its fit test).

## Not in this plan

Paying online through a payment company (step 4). Sending and returns (step 5). Discount codes (step 6).

## Open points

1. **Q1, the first country.** It decides the first way to pay. Suggested answers: Tunisia or Morocco → cash on delivery with a list of orders to confirm by phone; an EU country → step 4's online payment is built together with this step, because cash on delivery is rare there (France: 4%).
2. **Q2, real shop or showcase?** Suggested: real. A showcase uses a test way to pay and says so on every page.
3. **Pick-up points (B4).** Suggested: home delivery first; pick-up points when a courier is chosen, because they come from the courier's own list.
4. **Who sends e-mails?** Suggested: chosen in slice 5 from the services that deliver to the first country, as a decision record.
