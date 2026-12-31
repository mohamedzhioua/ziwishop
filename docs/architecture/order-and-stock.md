# Orders and stock

This page says what happens to the pieces of the shop: where a number comes from, who may change it, who holds a piece that
is not sent yet, and what happens when two people want the same one. [From the bag to the order](bag-and-order.md) says how
somebody buys, [what the database keeps](data-model.md) names the tables, and [how the API is built](backend-design.md) says
what a transaction is.

**Today** staff change the pieces and the low levels on the page of a product, and parts 1 to 6 hold. The checkout of a bag
promises pieces, its order takes them over, a cancelled one gives them back, and a job frees those that somebody left, as part
7 says. All of it is **step 3**, [plan 03](../../work/plans/active/03-buying.md). **Step 4** and **step 5** follow.

## 1. The stock of a variant at a place

A **place** holds pieces. There is one at the start (question Q4 of [the open questions](../open-questions.md)). The
migration that brought these tables made it. A **stock line** is one variant at one place, with three numbers:

- **Pieces:** what lies there. This number changes only together with a line in the history.
- **Promised:** how many of them are held for somebody (part 7). The others are **free**.
- **Low level:** with fewer free pieces than this, the variant stands on the list of low stock. It starts at 2, and 0 means:
  never warn. Staff set it. No piece moves then, so the history gets no line. When two people set the same one, the second
  is refused with `changed`, as with a count.
- **The list of low stock** begins with what is sold out: no piece is free. It names only what buyers could find: a variant
  for sale, of a product that is in the shop. A new product has 0 pieces everywhere until its first delivery, and would hide
  the real warnings. One that is hidden is on the list again as soon as it is shown.
- **The line is made together with the variant,** with 0 pieces, in the same transaction. So a missing line never means
  "sold out". A variant from before these tables got its line from the migration.
- **A variant that is no longer sold keeps its line,** its pieces and its history. The shop no longer shows it.
- **Only the module `stock` reads and writes these tables,** and it knows a variant only by its id ([decision
  0025](../adr/0025-modules-and-their-tables.md)). So a list with names is a route of `catalogue`, which asks `stock` for
  the numbers.
- **The shop hears whether a size can be bought, and whether few are left.** How many is not said, but a bag refuses more
  than are free, so one can find out up to 10. A size without a free piece stays on its page, struck through.

## 2. The history, and the reasons

Each change of the pieces is one line: which variant and place, how many more or fewer, how many there are after it, the
reason, the moment, and who did it. "Who" stays empty until staff can sign in (step 7). The reasons are a closed list:

| Reason     | When                                           | What is typed                       | Step  |
| ---------- | ---------------------------------------------- | ----------------------------------- | ----- |
| `received` | New pieces came in                             | How many came                       | today |
| `damaged`  | Pieces are broken, dirty or given away         | How many go                         | today |
| `counted`  | Somebody counted, or puts a wrong number right | How many lie there now              | today |
| `imported` | The number comes from a file                   | In the file: how many there are now | today |
| `sent`     | A parcel leaves                                | Nothing: the parcel says it         | 5     |
| `returned` | A piece came back and can be sold again        | Nothing: the return says it         | 5     |

## 3. One statement changes the number and the history

[Decision 0009](../adr/0009-core-data-rules.md) asks for one statement with a condition, and [decision
0022](../adr/0022-ids-and-rules-for-every-table.md) for one transaction. One SQL statement gives both. This one adds or
takes:

```sql
WITH changed AS (
  UPDATE stock SET pieces = pieces + $2
  WHERE variant_id = $1 AND place_id = (SELECT id FROM stock_place)
    AND pieces + $2 BETWEEN promised AND 1000000
  RETURNING variant_id, place_id, old.pieces AS before, new.pieces AS after
), line AS (
  INSERT INTO stock_history (variant_id, place_id, change, pieces_after, reason)
  SELECT variant_id, place_id, after - before, after, $3 FROM changed WHERE after <> before
)
SELECT after AS pieces FROM changed;
```

When the condition does not hold, no row comes back and nothing was changed. The statement that sets a number is another
one: it gives back what it refused, and why. There are two kinds of change:

| Kind         | Reasons               | The condition                               | When it does not hold                                 |
| ------------ | --------------------- | ------------------------------------------- | ----------------------------------------------------- |
| Add or take  | `received`, `damaged` | At least that many pieces are free          | Refused with `not-enough`. The form shows the number  |
| The same     | `received`            | There are at most 1,000,000 pieces after it | Refused with `too-large`                              |
| Set a number | `counted`, `imported` | The number is still the one the person saw  | Refused with `changed`. The form shows the new number |
| The same     | `counted`, `imported` | At least as many as are promised            | Refused with `promised` (the end of part 7)           |

- **A count is not "read, compute, write".** The person sends two numbers: the one on the screen, and the one they counted.
  The statement compares the first with the table and works out the difference by itself. The line is taken before it, by a
  statement of its own: PostgreSQL checks what the table refuses first against the line as it was before the wait.
- **Several variants at once,** such as a delivery in five sizes, are one transaction: all of them or none, in the order of
  the ids of the variants. So two such changes never wait for each other in a circle.
- **0 pieces are no change.** Received and damaged take at least one piece: the checker refuses 0 (`too-small`).
- **Nothing here notices a delivery that is sent twice.** When no answer comes, the admin says to look in the history first.

## 4. A wrong number is put right by a new line

No line is ever changed or taken away. A count that finds the number it saw writes no line and is not refused.

| Day       | What happened                    | Change | Pieces after | Reason     |
| --------- | -------------------------------- | ------ | ------------ | ---------- |
| Monday    | Five came in                     | +5     | 5            | `received` |
| Tuesday   | Somebody counts, and finds three | −2     | 3            | `counted`  |
| Wednesday | One more lay behind the shelf    | +1     | 4            | `counted`  |

## 5. Two people at the same moment

The database takes their statements one after the other. The second one waits. Then its condition is tested again, with the
new number. So when two people add pieces, both count. When two take the last piece, the second is refused. When two count
and both saw 3, the second is refused as well: that person looks again and decides.

## 6. What the database itself refuses

- Fewer than zero pieces, a low level below zero, and more promised pieces than there are or fewer than zero.
- A second stock line for the same variant at the same place.
- A history line that changes nothing, one with a reason that is not on the list, and one without its stock line.
- Deleting a variant or a place that has a stock line.

**One thing it cannot refuse:** that the number and the sum of its history differ. Three things keep them equal: only
`stock` writes the two tables, one statement writes both, and the test `D5-R2-stock-history` adds up and compares.

## 7. Promised pieces

Beside the number of a stock line there is a row in `PromisedPieces` for each promise: which variant, how many, for whom,
and until when. For whom is the **holder**, the id of a bag or of an order. The number and its rows change in one
transaction. **Everything about promises stands here, once.** Other pages lead here.

### Whose piece is free

- **For everybody else, free is pieces minus promised.** This is what the shop shows, what `damaged` may take, and what the
  low level looks at. A size is sold out when none is free. "Few left" shows when some are free, but fewer than the low
  level.
- **For a bag, its own promise is free as well.** Whoever holds the last piece sees it in their bag and can buy it, while
  the page of the product says "sold out" to all.
- **The row counts, not the clock.** A promise whose time is over still holds its piece until the job has taken the row
  away.

### The life of a promise

| What happens                          | What becomes of the promise                                                                    |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A bag is filled, read or left         | There is none                                                                                  |
| Its checkout opens                    | It begins, for every piece or for none. The bag gets an end: 15 minutes from now               |
| The checkout opens again before that  | It stays, with the first end. What is missing is promised until that end                       |
| The bag is changed                    | It is given up. The end stays on the bag: no new minutes. The same number again is no change   |
| The end has come                      | The job takes the row away, about a minute later                                               |
| The checkout opens after the end      | Not for two minutes, so others have their turn: it says until when. Then it begins anew        |
| The bag is bought, before or after it | The order takes over the rows that are there, whatever their time. What is missing is promised |
| Now the order is the holder           | **Its rows have no end,** so the job never sees them                                           |
| The order is cancelled                | It is given up                                                                                 |
| Its parcel leaves (step 5)            | It is given up, and as many pieces leave the stock                                             |

An order that waits for an online payment gets an end again. Plan 04 builds that, and says what then becomes of the order.

### Who takes what, and in which order

Whoever changes several things takes them in this order, and leaves out what they do not need. So nobody waits in a circle.

1. **The bag, or the order** (`FOR UPDATE`). A second click waits here.
2. **The variants** that a new line will point to, by id (`FOR KEY SHARE NOWAIT`). A save or a file that changes a code or
   takes a size off sale holds them until it is over, a file for a minute. Nobody waits for that with a connection in hand:
   the buyer hears at once that this is being changed, and presses again. The key and the promise stay.
3. **The stock lines,** by the id of the variant (`FOR UPDATE`): in one go those that are given up and those that are asked
   for. This is a statement of its own: the next one then sees what whoever held them before has written.
4. **The rows of the promises.** What they say counts only now: until its line is held, the job can take one away.

A count, `damaged` and the low level begin at 3. A file with products holds variants and takes the stock lines at its end;
it never goes back to 2 after 3. Every wait for a lock has a limit (ticket 006).

**One act for each transaction:** at most one of `promise`, `handOver` and `free`, once, for one holder. A second one would
begin again at the first id. So several orders are cancelled in a transaction each, and `promise` needs no `free` before it:
it gives up what is no longer asked for. Each variant is sent once, with at least 1 piece.

### The statement

With the lines held, one statement for each variant makes the promise of a holder exactly so big, whatever it was before:

```sql
WITH own AS (
  SELECT coalesce(sum(pieces), 0)::int AS had FROM promised_pieces WHERE holder = $1 AND variant_id = $2
), promise AS (
  UPDATE stock SET promised = promised - had + $3 FROM own
  WHERE variant_id = $2 AND place_id = (SELECT id FROM stock_place) AND stock.pieces - promised + had >= $3
  RETURNING variant_id, place_id
)
INSERT INTO promised_pieces (holder, variant_id, place_id, pieces, until)
SELECT $1, variant_id, place_id, $3, $4 FROM promise
ON CONFLICT (holder, variant_id, place_id) DO UPDATE SET pieces = excluded.pieces, until = excluded.until
RETURNING variant_id;
```

No row back means `not-enough`. Then nothing of the whole transaction is kept, and the answer names each such line. The
database itself refuses more promised pieces than there are, and fewer than 0: that would be a fault of ours, and a 500. No
line of the history is written, because no piece moves. A test adds up the rows and compares them with the number.

### The job

Once a minute it looks which variants have a row whose end is over, by the clock of the API, which also set it, and takes
their stock lines, by id. Then, in a second statement, it deletes those of their rows that are **still** over, and lowers each
number by what it deleted. A row that an order took over meanwhile has no end any more and stays. It does so for 50 variants
in one transaction, then for the next 50. It waits one second for a line that somebody holds, then does the 50 one by one: a
buyer waits four, so none is refused because of it. What ran out while the API stood still goes with the first run.

Each night another job deletes the bags that nobody changed for 30 days. It takes the bag, then the lines of what it promised.

### A count below the promised pieces

It is refused with the code `promised`, also in a file. When the number is not the one that was seen, the code is `changed`,
as before. Five lie there, four are promised, and somebody finds three: one buyer will get nothing, and a person has to
choose who. The field of the count leads to the orders that hold this variant: staff call a buyer, cancel that order,
and count again. When a checkout holds the piece, a quarter of an hour settles it.
