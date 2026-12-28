# 0012. Payments behind one interface

- **State:** Accepted. 0032 changes its lines on the first country. Each country names its ways to pay. Tunisia: cash on delivery first (step 3). France and the United Kingdom: cards through one company (step 4). No library is chosen before the owner has an account there.
- **Date:** 2026-12-24
- **Rests on:** the concept page ("Payments: easy to change"); requirements B3 and B9; `research/03`, "Payment reach decides more than features"

## Context

How people pay depends on the country: in France 89% of online buyers use a card and 4% pay cash on delivery, in Morocco
84% pay cash on delivery (`research/02-admin-and-operations.md`, section 8). The payment companies differ as well: some
sign the message that says an order is paid, and one sends only a number, so that the shop has to ask again itself
(`research/03-architecture-and-build.md`, C4). Which country comes first was not known yet (question Q1).

## Decision

The ways to pay sit behind one interface, inside the module Payment. **Payment uses Order, never the other way round:**
it asks Order what is to be paid, and tells it when the money has come. Order knows no way to pay. The first way to pay is
built in step 3, an online payment company in step 4:

- First country in the EU: card and wallets through a company such as Stripe or Adyen.
- First country Tunisia or Morocco: cash on delivery first, with a list of orders to confirm by phone, then a local company (in Tunisia: Konnect or Flouci). Stripe and Shopify Payments do not serve these countries.

## Other options, and why not

- **Write straight against one company's library:** the country is not known, and a shop often adds a second way to pay later.
- **Order calls Payment:** the message of the company changes the state of the order. With both ways the two modules form a circle, which the check refuses (0025).

## What follows

No payment library is chosen before the owner names the country. Step 4's test does not depend on the company:
repeated or forged payment messages change nothing.
