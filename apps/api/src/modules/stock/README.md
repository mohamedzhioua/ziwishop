# Stock

## Purpose

Owns how many pieces of each variant lie at the stock place, the history of every change, and the low level of each.

## What others may use

- `./stock.module.ts`: the module, for `imports`.
- `./stock.service.ts`: `addLines` gives new variants their stock line inside the transaction of the caller, `linesOf`
  says how many pieces there are, and `low` gives one page of the lines with fewer pieces than their low level.
  `canBeBought` says only which variants a buyer can have now: that is all the shop may know. `receive` lets the first
  pieces come in with a product that the command fills in. `import` sets the numbers that a file with products brings.
- `./pieces.ts`: the check of a number of pieces that staff type, here in a file.
- `./answers.ts`: `StockLine`, a variant with its pieces and its low level, as the contract shows it.

## Rules for this part

- **One statement changes the number and writes its line of the history.** Never read, compute, write. It stands once, in
  `stock.repository.ts`, and every reason goes through it. So the number is always the sum of its history.
- A line of the history is never changed and never deleted. A wrong number is put right by a count.
- Every variant has a stock line, with 0 pieces at first. The migration gave one to those from before. No line would mean
  a fault, never "sold out". It happens where an older version ran on a newer database, and this fills them in:
  `INSERT INTO stock (variant_id, place_id) SELECT v.id, p.id FROM variant v, stock_place p ON CONFLICT DO NOTHING`.
- `received` and `damaged` say how many pieces came or went: at least one. `counted` says how many there are, and brings
  the number that the person saw. A count that finds that number writes no line and is not refused.
- One action is one transaction, with one reason for all its variants: every line is written, or none. The variants come
  in the order of their ids, so two actions wait in line and never for each other.
- A line holds at most 1,000,000 pieces (`pieces.ts`), typed or added up. A larger number is a mistake of whoever types.
- It knows a variant by its id only, and never looks into the catalogue. So it answers with ids, and the page that shows
  them has the names.
- **The low level is a setting.** No piece moves, so it writes no history. A save brings the level that the person saw, and
  is refused with `changed` when another one is stored. The same save sent twice is fine. 0 means: never on the list.
- `low` is told which variants to leave out, because only the catalogue knows what is for sale. It counts, sorts and cuts in
  the database.
- There is one place. It is found here, and no route and no caller names it.
- **A file with products sets many numbers at once** (`import`, reason `imported`), inside the save of the catalogue. Each
  only while the number that stands in the file is still there: pieces that were sold since then never come back.

## Check

`pnpm --filter @ziwishop/api exec vitest run stock D5`

## What can fail

- **`not-enough` at `/lines/0/pieces`**: fewer pieces are there than should go. Nothing is written.
- **`changed` at the same place, or at `/lines/0/lowLevel`**: the number is not the one that the person
  saw. Somebody has to look again, and nothing is written.
- **`too-large` there**: with the new ones the line would hold more than it can. Nothing is written.
- **The same delivery is there twice**: it was sent again after no answer had come. The history shows both. A count puts the
  number right.
