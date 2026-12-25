# 04: Online payment

Approved:

Needs: B3, R7

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 4 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plan 03, the answer to Q1 (country), and an account at the chosen payment company, which the owner opens
- **Rests on:** decisions 0011 and 0012, and 0024 and 0025 once they are accepted

## The request, word for word

> go ahead write the starters repo and the plans that going to be excuted

## Goal

A buyer pays online. An order is paid only when the checked message of the payment company says so.

## Done means

- [ ] **The step's test:** the same payment message sent twice changes the order once. A message with a wrong signature changes nothing. A message for an unknown order changes nothing and is recorded. (R7)
- [ ] A buyer pays with the company's test cards from the checkout and lands on the page with the order number. (B3)
- [ ] Opening that page by hand does not mark an order as paid. (R7)
- [ ] A payment that fails or is left open frees the promised pieces after the set time.
- [ ] A payment that arrives after its pieces were freed promises them again. When none is free, the money goes back by itself, staff get a task, and the buyer gets an e-mail. (R7)
- [ ] Once a day our paid orders are compared with the company's list, and any difference is reported.
- [ ] A refund from the admin, full or in part, goes to the company and shows in the payment state.
- [ ] No card number ever reaches our server or our logs.
- [ ] The payment page is asked for in the buyer's language, when the company has it.

## Slices

1. The company behind the payment interface: start a payment, and the way back to the shop.
2. The company's messages: check the signature, handle each one once, set the payment state.
3. Failed, abandoned and late payments.
4. Refunds from the admin.
5. The daily comparison.

## Not in this plan

- A second payment company.
- Paying in parts, and gift cards: the "Next" list of [the requirements](../../../docs/requirements.md).

## Open points

1. **Which company?** Suggested by country: France or the EU, Stripe or Adyen. Tunisia, Konnect or Flouci. Morocco, to be researched on the day. Stripe does not serve Tunisia or Morocco.
2. **Which ways to pay (B3)?** Suggested: what the chosen company offers in that country without another contract. Card first, then Apple Pay, Google Pay and PayPal where they exist.
3. **How do the company's messages reach a laptop?** Suggested: they do not. The tests send signed messages by themselves; the real ones are tried on the server in plan 07.

## Docs that change

- `docs/architecture/backend-design.md`, `docs/architecture/data-model.md` and `docs/architecture/c4-model.md`: what stands there as step 4 becomes today.
- `docs/adr/`: a new record says which company, and why.
- `docs/reference/env.md`, `docs/reference/problem-codes.md` and `docs/reference/docs-sources.md`: the new settings, errors and packages.
- `apps/api/README.md`: what the API can do today.

## Risks

- **Paid too late.** A buyer starts to pay for the last piece. The set time ends and frees it, and somebody else buys it. Then the message "paid" arrives. Without a rule this order is paid and has no piece, and the daily comparison sees nothing, because both lists say "paid". So the message promises the piece again, with the same statement and the same condition. When it changes no row, the money goes back by itself, staff get a task on Home, and the buyer gets an e-mail. `R7-paid-too-late` proves it.
- **A message gets lost.** The daily comparison finds the order.
- **The messages of the company differ from those in our tests.** Real ones come only with plan 07 (open point 3), before the shop is open.

## Tests and settings that change

- Packages: the company's own library, read whole before it goes in.
- New, in the API:
  - `R7-paid-by-message`: "a repeated, a forged and an unknown message change nothing".
  - `R7-paid-too-late`: "a payment for a piece that somebody else has bought goes back, and nobody gets a piece twice".
  - `B3-pay-online`: "a payment with a test card makes the order paid, once".
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form.
- 2026-12-26, from the review in plan 11: what happens when a payment comes too late, with its test, and the risks.

## Proof

_The command that shows it works, and the line it printed._
