# 05: After the sale

Approved:

Needs: A1, A2, A4, A5, D10, D11, R6

Branch:

Nothing here is built before the owner's yes stands in `Approved:`.

- **Step:** 5 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 03, and plan 04 for refunds to a card. Q1 is answered (owner decision 0008, decision 0032)
- **Rests on:** decision 0009, and 0022, 0025 and 0032

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

Staff send orders, whole or in part. Buyers follow their order and send pieces back. The money that goes back is right.

## Done means

- [ ] **The step's test:** an order of three pieces, with a discount and a cost of delivery. One piece comes back. The refund is the share that was paid for that piece, by the return rule set in the admin, with a fee and without one. The numbers are written in the test. (D11) The test fills in the discount of each line itself, because codes come with plan 06.
- [ ] Staff send a part of an order and add a tracking number. The delivery state says "sent in part", and the buyer gets an e-mail. (D10)
- [ ] Sending lowers the stock by the pieces in the parcel, with a line in the history. They are no longer promised. (R2)
- [ ] The page to follow an order, which plan 03 built, also shows each parcel with its tracking number. (A1)
- [ ] A delivery does not move the payment. Plan 03 proves the other half. (R6)
- [ ] A buyer starts a return online: which pieces, and why. Staff see it among the returns. (A2)
- [ ] Staff receive a return. The pieces go back into stock with a line in the history, or are marked as not for sale.
- [ ] A piece goes back to the country where it was bought, under that country's rule. The refund is in the currency of the order. (D11)
- [ ] When a whole order comes back, its standard delivery cost is refunded too, in every country. As we read it, EU and UK law ask for it, and one rule is simpler than three. (D11)
- [ ] The return state moves by itself: it changes neither the payment state nor the delivery state. (R6)
- [ ] The admin sets the reasons for a return, and a longer time for chosen dates such as Christmas. (A5) The days and the fee are set there since plan 03.
- [ ] Each country's page states its own days, cost and refund time, in three languages. It reads the rules that the admin sets. (A4)

## Slices

1. Sending: whole and in part, tracking, the e-mail.
2. The parcels on the page to follow an order.
3. The reasons and the longer time in the admin, and the page about returns in the shop.
4. The return itself: ask, receive, stock back, refund total.
5. The test of the partial refund, with real numbers.

## Not in this plan

- Printing labels, or talking to the courier's system: staff type the tracking number. A link to a courier is a "Next" item, chosen for each country.
- Free exchange for another size: the "Next" list.

## Open points

1. **How much longer at Christmas?** Suggested: until the end of January for orders of December.

The fee and the number of days are open points of plan 03.

## Docs that change

- `docs/architecture/backend-design.md`, `docs/architecture/data-model.md` and `docs/architecture/c4-model.md`: what stands there as step 5 becomes today.
- `docs/reference/problem-codes.md`: the new errors.
- `docs/design/screens.md`: each new screen, with its picture.
- `apps/api/README.md`, `apps/storefront/README.md` and `apps/admin/README.md`: what each can do today.

## Risks

- **A coin gets lost in the rounding.** Three pieces share one discount, and a third of a coin does not exist. Each line of an order holds its own share as a whole number, so a refund is a sum and no new calculation. The numbers of the test do not divide evenly.
- **A parcel comes back that nobody accepted.** That is no return: there is no fee, and for an order in cash no money to give back. Counted as a return it would spoil the numbers (`docs/research/02-admin-and-operations.md`, "Fulfilment state"). The page on orders and stock says before plan 03 what happens to its pieces.
- **A piece that cannot be sold goes back into stock.** Staff say for each piece whether it is fit for sale.

## Tests and settings that change

- New, in the API:
  - `D11-refund-of-a-part`: "the refund is the paid share of the piece, with the fee and without it".
  - `D10-sent-in-part`: "an order of which one piece was sent is sent in part, and its payment stays as it was".
  - `R6-return-state-apart`: "a return moves neither the payment nor the delivery".
  - `A5-longer-returns`: "an order of December can come back until the date set in the admin".
- New, in the shop front:
  - `A2-start-a-return`: "a buyer without an account sends a return".
  - `A4-return-page`: "the page says the days, the cost and the time that the admin set".
- Changed: `apps/storefront/test/acceptance/A1-follow-order.test.mjs`, from plan 03: from an order without a parcel to one with its parcel. What it proves stays.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form.
- 2026-12-26, from the review in plan 11: sending lowers the stock; the days and the fee of a return are set in plan 03; the test fills in the discount itself; it waits for Q1; and the risks.
- 2026-12-27, owner decision 0008, three countries: a piece goes back to the country where it was bought, in its currency. Open point 2 is answered: the cost of delivery of a whole order goes back in every country.
- 2026-12-30, from a reader of plan 03: that plan builds the page to follow an order, this one adds the parcel. That a delivery moves no payment is proved here.

## Proof

_The command that shows it works, and the line it printed._
