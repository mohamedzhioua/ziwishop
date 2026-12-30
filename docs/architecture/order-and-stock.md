# Orders and stock

This page says what happens to the pieces of the shop: where a number comes from, who may change it, and what happens when
two people change it at once. [What the database keeps](data-model.md) names the tables, and
[how the API is built](backend-design.md) says what a transaction is.

**Today** staff change the pieces and the low levels on the page of a product, and parts 1 to 6 hold. **Step 2**
marks what plan 02 still adds. **With plan 03** marks what needs the bag: promised pieces, and the way of an order. The rest
of this page is written before that plan starts.

## 1. The stock of a variant at a place

A **place** holds pieces. There is one at the start (question Q4 of [the open questions](../open-questions.md)). The
migration that brought these tables made it. A **stock line** is one variant at one place, with two numbers:

- **Pieces:** what lies there. This number changes only together with a line in the history.
- **Low level:** with fewer pieces than this, the variant stands on the list of low stock. It starts at 2, and 0 means:
  never warn. Staff set it. No piece moves then, so the history gets no line. When two people set the same one, the second
  is refused with `changed`, as with a count.
- **The list of low stock** begins with what is sold out. It names only what buyers could find: a variant for sale, of a
  product that is in the shop. A new product has 0 pieces everywhere until its first delivery, and would hide the real
  warnings. One that is hidden is on the list again as soon as it is shown.
- **The line is made together with the variant,** with 0 pieces, in the same transaction. So a missing line never means
  "sold out". A variant from before these tables got its line from the migration.
- **A variant that is no longer sold keeps its line,** its pieces and its history. The shop no longer shows it.
- **Only the module `stock` reads and writes these tables,** and it knows a variant only by its id
  ([decision 0025](../adr/0025-modules-and-their-tables.md)). So a list with names is a route of `catalogue`, which asks
  `stock` for the numbers.
- **The shop learns only whether a size can be bought,** never how many pieces there are. One without a piece stays on the
  page of its product and is struck through.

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

[Decision 0009](../adr/0009-core-data-rules.md) asks for one statement with a condition, and
[decision 0022](../adr/0022-ids-and-rules-for-every-table.md) for one transaction. One SQL statement gives both. This one
adds or takes:

```sql
WITH changed AS (
  UPDATE stock SET pieces = pieces + $2
  WHERE variant_id = $1 AND place_id = (SELECT id FROM stock_place)
    AND pieces + $2 BETWEEN 0 AND 1000000
  RETURNING variant_id, place_id, old.pieces AS before, new.pieces AS after
), line AS (
  INSERT INTO stock_history (variant_id, place_id, change, pieces_after, reason)
  SELECT variant_id, place_id, after - before, after, $3 FROM changed WHERE after <> before
)
SELECT after AS pieces FROM changed;
```

When the condition does not hold, no row comes back and nothing was changed. There are two kinds of change:

| Kind         | Reasons               | The condition                               | When it does not hold                                 |
| ------------ | --------------------- | ------------------------------------------- | ----------------------------------------------------- |
| Add or take  | `received`, `damaged` | At least that many pieces are there         | Refused with `not-enough`. The form shows the number  |
| The same     | `received`            | There are at most 1,000,000 pieces after it | Refused with `too-large`                              |
| Set a number | `counted`, `imported` | The number is still the one the person saw  | Refused with `changed`. The form shows the new number |

- **A count is not "read, compute, write".** The person sends two numbers: the one on the screen, and the one they
  counted. The statement compares the first with the table and works out the difference by itself.
- **Several variants at once,** such as a delivery in five sizes, are one transaction: all of them or none, in the order
  of the ids of the variants. So two such changes never wait for each other in a circle.
- **0 pieces are no change.** Received and damaged take at least one piece: the checker refuses 0 (`too-small`).
- **Nothing here notices a delivery that is sent twice.** When no answer comes, the admin says to look in the history first.

## 4. A wrong number is put right by a new line

No line is ever changed or taken away. A count that finds the number it saw writes no line and is not refused: the
statement returns the stock line even when it writes no history line. Only a refusal returns nothing.

| Day       | What happened                    | Change | Pieces after | Reason     |
| --------- | -------------------------------- | ------ | ------------ | ---------- |
| Monday    | Five came in                     | +5     | 5            | `received` |
| Tuesday   | Somebody counts, and finds three | −2     | 3            | `counted`  |
| Wednesday | One more lay behind the shelf    | +1     | 4            | `counted`  |

## 5. Two people at the same moment

The database takes their statements one after the other. The second one waits. Then its condition is tested again, with
the new number. So when two people add pieces, both count. When two take the last piece, the second is refused. When two
count and both saw 3, the second is refused as well: that person looks again and decides.

## 6. What the database itself refuses

- Fewer than zero pieces, and a low level below zero.
- A second stock line for the same variant at the same place.
- A history line that changes nothing, one with a reason that is not on the list, and one without its stock line.
- Deleting a variant or a place that has a stock line.

**One thing it cannot refuse:** that the number and the sum of its history differ. Three things keep them equal: only
`stock` writes the two tables, one statement writes both, and the test `D5-R2-stock-history` adds up and compares.

## 7. With plan 03: promised pieces

- A stock line gets one more number: the pieces **promised** to a checkout or to an order that is not sent. **Free** is
  pieces minus promised. Until then nothing is promised, so the two are the same.
- To promise is one statement as well, with the condition that so many are free. The database refuses more promised pieces
  than there are. Need R3 says "stock" and means the free ones.
- Then `damaged` takes only free pieces, the low level looks at the free ones, and a size is sold out when none is free.
- A count that finds fewer pieces than are promised is refused. Plan 03 says what staff do then.
