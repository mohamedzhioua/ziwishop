# 04. Online payment

- **Step:** 4 of the roadmap
- **Approved:** <!-- the owner writes his name and the date here. An agent never fills this line. -->
- **Needs first:** plan 03 done; the answer to Q1 (country); an account at the chosen payment company (the owner opens it)
- **Covers:** B3; rule R7; decision 0012

## Goal

A buyer pays online. An order is paid only when the payment company's checked message says so.

## Done means

- [ ] **The step's test:** the same payment message sent twice changes the order once. A message with a wrong signature changes nothing. A message for an unknown order changes nothing and is recorded.
- [ ] A buyer pays with the company's test cards from the checkout and lands on the confirmation.
- [ ] Opening the "success" page by hand does not mark an order paid.
- [ ] A payment that fails or is left open frees the promised pieces after the set time.
- [ ] A daily check compares our paid orders with the company's list and reports any difference.
- [ ] A refund from the admin goes to the company and shows in the payment state (full and in part).
- [ ] No card number ever reaches our server or our logs.

## Slices

1. The payment company behind the payment interface: start a payment, the return to the shop.
2. The company's messages: signature check, each message handled once, the order's payment state.
3. Failed and abandoned payments.
4. Refunds from the admin.
5. The daily comparison.

## Not in this plan

A second payment company. Pay in parts and gift cards (Next list).

## Open points

1. **Which company?** Suggested by country: France or the EU → Stripe (or Adyen); Tunisia → Konnect or Flouci; Morocco → to be researched on the day. Stripe and Shopify Payments do not serve Tunisia or Morocco.
2. **Which methods (B3)?** Suggested: what the chosen company offers in that country with no extra contract: card first, then the wallets (Apple Pay, Google Pay) and PayPal where they exist.
