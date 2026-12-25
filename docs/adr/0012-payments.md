# 0012. Payments behind one interface

- **State:** Proposed (waits for question Q1, the first country)
- **Date:** 2026-12-24
- **Rests on:** the concept page ("Payments: easy to change"); requirements B3 and B9; `research/03`, "Payment reach decides more than features"

## Decision

The order code talks to one payment interface. Behind it sit the ways to pay. The first way to pay is built in
step 3, an online payment company in step 4:

- First country in the EU: card and wallets through a company such as Stripe or Adyen.
- First country Tunisia or Morocco: cash on delivery first, with a list of orders to confirm by phone, then a local company (in Tunisia: Konnect or Flouci). Stripe and Shopify Payments do not serve these countries.

## Other options, and why not

- **Write straight against one company's library:** the country is not known, and a shop often adds a second way to pay later.

## What follows

No payment library is chosen before the owner names the country. Step 4's test does not depend on the company:
repeated or forged payment messages change nothing.
