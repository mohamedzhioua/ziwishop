# Stock

## Purpose

Owns how many pieces of each variant lie at the stock place, the history of every change, how many of them are promised and
to whom, and the low level of each.

## What others may use

- `./stock.module.ts`: the module, for `imports`.
- `./stock.service.ts`: `addLines` gives new variants their stock line inside the transaction of the caller, `linesOf` says
  how many pieces there are, and `low` gives one page of the lines with fewer free pieces than their low level. `forShop`
  says which variants a buyer can have now, and of which of these few are left: that is all the shop may know. `receive` lets
  the first pieces come in with a product that the command fills in. `import` sets the numbers that a file with products
  brings. `freeFor` says how many of each are free for one holder: its own promise is. `promise`, `handOver` and `free` are
  for the bag and the order, inside their transaction. `freeWhatRanOut` is the job of each minute, at the moment that its
  caller gives (`src/jobs.ts`).
- `./pieces.ts`: the check of a number of pieces that staff type, here in a file.
- `./answers.ts`: `StockLine`, a variant with its three numbers, as the contract shows it.

## Rules for this part

- **One statement changes the number and writes its line of the history.** Never read, compute, write. There are two, in
  `stock.repository.ts`: `add` for what comes or goes, `setEach` for a count and a file. So the number is always the sum of
  its history.
- A line of the history is never changed and never deleted. A wrong number is put right by a count.
- Every variant has a stock line, with 0 pieces at first. The migration gave one to those from before. No line would mean
  a fault, never "sold out". It happens where an older version ran on a newer database, and this fills them in, as the
  owner of the tables:

  ```sql
  INSERT INTO stock (shop_id, variant_id, place_id)
  SELECT shop_id, v.id, p.id FROM variant v JOIN stock_place p USING (shop_id) ON CONFLICT DO NOTHING;
  ```

- `received` and `damaged` say how many pieces came or went: at least one. `counted` says how many there are, and brings
  the number that the person saw. A count that finds that number writes no line and is not refused.
- **The lines are taken (`hold`) before `setEach`, by a statement of their own.** In one statement a count that waits would
  end in a 500: PostgreSQL first checks the new line with the promises as they were before the wait (measured 2026-12-30).
- One action is one transaction, with one reason for all its variants: every line is written, or none. The variants come
  in the order of their ids, so two actions wait in line and never for each other.
- A line holds at most 1,000,000 pieces (`pieces.ts`), typed or added up. A larger number is a mistake of whoever types.
- It knows a variant by its id only, and never looks into the catalogue. So it answers with ids, and the page that shows
  them has the names.
- **The low level is a setting.** No piece moves, so it writes no history. A save brings the level that the person saw, and
  is refused with `changed` when another one is stored. The same save sent twice is fine. 0 means: never on the list.
- **"Few left" is said while some are free, but fewer than the low level** (need S19). So the number that warns staff also
  decides what buyers read, and with 0 it is never said. The shop hears yes or no, and neither number is said: how many
  pieces lie here says how well we sell. It is no secret either: a bag refuses more pieces than are free, so whoever tries
  learns the number up to 10.
- `low` is told which variants to leave out, because only the catalogue knows what is for sale. It counts, sorts and cuts in
  the database.
- **Free is pieces minus promised.** Sold out, `damaged`, the low level, a count and a file go by it. Part 7 of
  [orders and stock](../../../../../docs/architecture/order-and-stock.md) says how a promise lives and who locks what.
- **The number `promised` is always the sum of the rows of `PromisedPieces`.** Whoever changes a row holds its stock line,
  and takes all lines that it needs in one go (`hold`). The tests of promises add up and compare after each one.
- **At most one of `promise`, `handOver` and `free` in a transaction,** once, for one holder. Part 7 says why.
- **Whoever holds nothing gets no statement about it:** no row is passed on or given up. What `hold` saw can only become less
  after that, because the caller holds the bag or the order. So of 50 who come too late each keeps the line for one statement.
- **The job takes 50 stock lines at a time,** each time in a transaction of its own, and waits one second at most. A buyer waits
  four. So the job is the one that gives way, and what is left goes a minute later. When
  one of them cannot be freed, it does these 50 one by one, so the other 49 are free. At its end it says that it failed.
- `promise` and `handOver` give back what is not free. The caller then throws: the rest of the lines is written by then.
- There is one place. It is found here, and no route and no caller names it.
- **A file with products sets many numbers at once** (`import`, reason `imported`), inside the save of the catalogue. Each
  only while the number that stands in the file is still there: pieces that were sold since then never come back. None goes
  below what is promised.

## Check

`pnpm --filter @ziwishop/api exec vitest run stock D5 promised-pieces before-buying`

## What can fail

- **`not-enough` at `/lines/0/pieces`**: fewer free pieces are there than should go. Nothing is written.
- **`promised` at the same place**, in a file at `pieces_new`: more pieces than that are promised. Nothing is written.
- **`changed` at `/lines/0/pieces` or `/lines/0/lowLevel`**, in a file at `pieces`: the number is not the one that the person
  saw. Somebody has to look again, and nothing is written.
- **`too-large` there**: with the new ones the line would hold more than it can. Nothing is written.
- **The same delivery is there twice**: it was sent again after no answer had come. The history shows both. A count puts the
  number right.
