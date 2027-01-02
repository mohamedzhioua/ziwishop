# The file with all products

Staff download it from the list of products in the admin, change it in a spreadsheet, and bring it back in on the page
beside it. It is a CSV file (RFC 4180) in UTF-8 with its mark at the beginning: without that Excel shows no Arabic. The code
stands in [the catalogue](../../apps/api/src/modules/catalogue/README.md): `products-file.ts` writes it, `products-csv.ts`
and `products-import.ts` read it back. That goes by the name of a column, never by its place.

## The rows

One for each variant, also one that is no longer sold, with all of its product in each. So a spreadsheet can sort them,
and nothing is torn apart. A colour without a size has one row without a `code`, and so has a product without a colour:
there `colour` is empty too. Such a row names no variant, only its product and its colour.

## The columns

| Column                                | What stands there                                                 | Read back                                                  |
| ------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `code`                                | The code of the variant                                           | The key: it finds the variant. A new code is a new variant |
| `product`, `colour`                   | Their ids                                                         | Which rows belong together. For something new any word     |
| `size`                                | The name in the shared list, never a translated one               | Finds the size. A variant never changes its size           |
| `name:en`, `name:fr`, `name:ar`       | The name of the product                                           | An empty one empties it. The English one must be there     |
| `colour_name:en`, and `:fr`, `:ar`    | The name of the colour                                            | The same                                                   |
| `description:en`, and `:fr`, `:ar`    | The description, with its line breaks                             | An empty one empties it                                    |
| `price_TND`, `price_EUR`, `price_GBP` | The price of today: `59.500` or `59,500`. Empty: there is none    | As below                                                   |
| `pieces`                              | How many there were when the file was written                     | Only compared                                              |
| `pieces_new`                          | Nothing                                                           | How many there are now                                     |
| `for_sale`                            | `yes`, or `no`: no longer sold                                    | The same two words                                         |
| `state`                               | `not-shown`, `in-shop` or `hidden`                                | Never                                                      |
| `categories`                          | The addresses of those staff put it in: `gifts \| women-dresses`  | The same                                                   |
| `fit`                                 | `slim`, `regular` or `relaxed`                                    | The same                                                   |
| `fabric`, `lining`                    | Codes of `fibres.ts` with their shares: `wool 80 \| polyamide 20` | The same                                                   |
| `care:en`, and `:fr`, `:ar`           | How to care for it                                                | An empty one empties it                                    |
| `origin`                              | Two letters of a country: `PT`                                    | The same                                                   |
| `model_height`, `model_size`          | Centimetres, and the name of a size. Both, or none                | The same                                                   |

## The rules of the file

- **Not in it:** the collections, the pictures, the size guide, the place of a colour, the addresses of the colours. An import
  leaves them as they are.
- **The separator and the decimals** are those that a spreadsheet expects, and that hangs on the region of its computer.
  We do not know it, so the language of the admin stands for it: `,` and a point in English, `;` and a comma in French and
  Arabic.
- **A price can be read back in both forms.** It has digits and one sign, and that is always the one in front of the
  decimals: a sign for thousands is never written. Excel takes away zeros at the end, so `177,000` comes back as `177`,
  and `59,500` as `59,5`. In a file with `,` between its cells a comma inside a price can only be somebody's sign for
  thousands.
- **A `'` stands in front of a text that a spreadsheet would change.** The import takes one away from the beginning of
  each text. It stands there for three reasons: the text begins with `=`, `+`, `-`, `@`, a tab or a line break, and could
  run as a formula; Excel would take it for a number or a day, such as the size `10-12`, the code `007` or `MARS-10`, and
  write `10-déc` back; or it begins with a `'` itself.
- **That holds while the file has the separator that the computer expects.** Where it has the other one, everything stands in
  one column or is cut at a wrong place, and a text such as `Navy;=1+1;x` then runs as a formula. A program that finds the
  separator by itself can read `59,500` as 59500. So the admin says after a download what to look at.
- It is written while it is sent, 50 products at a time, so it never stands whole in the memory. Each product that was
  there at the start is in it once. What is saved meanwhile may be in it or not. When the database fails in the middle the
  connection is cut, so a browser never takes half a file for a whole one.

## How it comes back in

- **Two presses.** The first one sends the file to `POST /api/admin/<shop>/products/file/look`. It does all that a save does,
  in a transaction that is then given up, and says how much is new, how much changes, and every fault with its row and
  column. The second one sends the same file to `POST /api/admin/<shop>/products/file?seen=…` and keeps **all of it or
  nothing**.
- **`seen` stands for what the first press looked at:** the bytes of the file, and the version of each product in it. When
  somebody saved one of them between the presses, nothing is saved (409, `seen`, `changed`), and the admin offers to look
  again.
- **Whoever saves a product that the file changes waits for the file,** also during the first press, but at most 4 seconds.
  Then the answer is that it is being saved elsewhere, and nothing of that save was kept (503). When the file is done by then,
  the save goes through after a first press, and after a second one it is refused as from an old form.
- **The file waits for others too:** at most 10 seconds for one product that is being saved elsewhere. Then nothing of the
  file is kept, and the answer is the same. That is longer than a form waits, so no form on its way costs a minute of work.
- **What the file does not name stays:** a column, a row, a product, a size. Nothing is ever deleted. An empty cell empties
  a text, but a name in English and a price cannot be emptied. An empty `for_sale` stands for `yes`, but it never brings back
  a size that is no longer sold: that row is named.
- Each product goes through the save of the form, with the version that was read. So the file can do nothing that the form
  refuses. A product that asks for something no row of the file has, such as the price of another size, is named by its code.
- **The rows of a product must say the same** about it, and so must the rows of a colour. When one does not, nobody can know
  which is meant: the rows that say something else than most are named (`differs`).
- **A code says which product and colour a row means.** Beside a new code stand their ids, or any word: rows with the same
  word belong together. Beside a known code a word means what is there, so a file with new products can come again. A new
  product or a new colour of which no row has a code is refused: the same file would make it a second time.
- **Pieces change only through `pieces_new`,** and only while `pieces` is still right. When some were sold since then, the
  row is named and nothing is saved. The same happens when more pieces than the new number are promised to buyers (`promised`). A number that is there already is no change, whatever stands in `pieces`.
- **Prices have no such guard:** an old file brings its old prices back. So the first press says how many prices change
  (`changedPrices`), also when somebody saved the new price while it was looking. A price is that of one size in one
  currency: a size that gets another one in all three counts three times. The first price in a currency that had none
  counts too. The prices of a new size do not: they are part of what is new.
- When no answer comes, nobody knows whether it was saved. Look at the file again: when it changes nothing, it was.
- The separator is `;` or `,`, whichever parts the first row. Empty rows are passed over. A column that is not in the table
  is refused: it is a mistake in a name.
- **At most 20 MB and 12,000 rows,** the empty ones too. For a bigger shop, or when it takes longer than the minute that the
  admin waits, delete the rows of products that do not change, or bring them in in parts. **New products take longer:** a
  file with more than about 200 of them does not fit into the minute, so they come in parts.
- **At most 65 seconds in the API itself,** for each press: a little more than the minute of the admin, so nobody waits for the
  answer any more (503). Nothing is kept, the next file can come, and the database stops working on this one.
- **At most 10,000 letters in a cell,** twice as many as the longest text of a product. Only where the addresses of all
  categories together are longer, a cell may be as long as they are: so every file that the shop writes comes back.
- **One file at a time, for all shops together.** A second one is told to wait (503), also in another shop. Who has gone
  before the end was told nothing, so nothing is kept.

## What was measured and tried

- Measured on a fully busy laptop with 667 products (10,005 rows, descriptions of 300 to 450 letters): 6 to 13 seconds, 18
  MB. The memory in use grew by 7 MB. A list of the admin beside it took 0.7 seconds at most.
- Opened in Excel 16 with the region of Tunisia, and saved there again: Arabic, line breaks and quotes were whole, nothing
  ran as a formula, and only zeros at the end of prices were gone.
- Opened there once more to change a price, a name and a number of pieces: these three came in, and nothing else. A file that
  was only opened and saved changed nothing. Both with `;` and with `,` between the cells.
- Brought back in, first the same 10,005 rows, then a file at the limit, 800 products with 12,000 rows (17 MB). Each number
  is in seconds, and the admin gives up at 60. The API had no limit of its own yet:

  | What is new in the file                                    | 10,005 rows: look, save | 12,000 rows: look, save |
  | ---------------------------------------------------------- | ----------------------- | ----------------------- |
  | Nothing                                                    | 5                       | 6                       |
  | A price in every row                                       | 21, 16                  | 36, 32                  |
  | A price, the name and the pieces in every row              | 27, 36                  | 41, 41                  |
  | A price and the name, while two pictures of 11 MB are made | 69, while others worked |                         |
  | 100 new products, 1,500 rows                               | 30, while others worked | 11                      |
  | Every product                                              |                         | 227                     |

- Two such files at once, in two shops, with a price, the name and the pieces new in every row, on a laptop that did little
  else: 48 seconds each to look and 58 to save, and the memory of the API grew to 907 MB. One alone took 27 to look, and 624
  MB. So two at once come too close to the 60 of the admin, and a file of another shop waits too.
- Others go on while such a file is saved: a list, a product or a question about its health took a third of a second at most.
  The memory of the API grew from 254 to 795 MB, and the two pictures beside it were taken.
- Without a limit of rows, 20 MB of tiny ones (2.3 million) took 2.6 GB and stopped the API for 9.5 seconds. Now such a file
  is refused in 0.1 seconds.
- Files that somebody makes to hold the API up, each measured once. The longest time in which it answered nobody: 3.1 seconds
  for 20 MB of empty cells in one row, 1.6 for a fault in every cell of 12,000 rows, and at most 0.4 for one endless cell of
  20 MB. Without the limit of a cell, one full of categories took 15.
