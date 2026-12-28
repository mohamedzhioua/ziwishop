# Stock

## Purpose

Owns how many pieces of each variant lie at the stock place, and the history of every change.

## What others may use

- `./stock.module.ts`: the module, for `imports`.
- `./stock.service.ts`: `addLines` gives new variants their stock line inside the transaction of the caller, and `linesOf`
  says how many pieces there are. `canBeBought` says only which variants a buyer can have now: that is all the shop may know.
  `receive` lets the first pieces come in with a product that the command fills in.
- `./answers.ts`: `StockLine`, a variant with its pieces, as the contract shows it.

## Rules for this part

- **One statement changes the number and writes its line of the history.** Never read, compute, write. It stands once, in
  `stock.repository.ts`, and every reason goes through it. So the number is always the sum of its history.
- A line of the history is never changed and never deleted. A wrong number is put right by a count.
- Every variant has a stock line, with 0 pieces at first. The migration gave one to those from before. No line would mean
  a fault, never "sold out".
- `received` and `damaged` say how many pieces came or went: at least one. `counted` says how many there are, and brings
  the number that the person saw. A count that finds that number writes no line and is not refused.
- One action is one transaction, with one reason for all its variants: every line is written, or none. The variants come
  in the order of their ids, so two actions wait in line and never for each other.
- A line holds at most 1,000,000 pieces (`pieces.ts`), typed or added up. A larger number is a mistake of whoever types.
- It knows a variant by its id only, and never looks into the catalogue. So it answers with ids, and the page that shows
  them has the names.
- There is one place. It is found here, and no route and no caller names it.
- `imported` is on the list of reasons for the file with products. No route takes it yet.

## Check

`pnpm --filter @ziwishop/api exec vitest run stock D5-R2`

## What can fail

- **`not-enough` at `/lines/0/pieces`**: fewer pieces are there than should go. Nothing is written.
- **`changed` at the same place**: the number is not the one that the person saw. Somebody has to look again, and nothing is
  written.
- **`too-large` there**: with the new ones the line would hold more than it can. Nothing is written.
- **The same delivery is there twice**: it was sent again after no answer had come. The history shows both. A count puts the
  number right.
