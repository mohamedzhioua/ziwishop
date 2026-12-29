# The file with all products

Staff download it from the list of products in the admin; `GET /api/admin/products/file?language=fr` answers with it. It
is a CSV file (RFC 4180) in UTF-8 with its mark at the beginning: without that Excel shows no Arabic. The code is
`products-file.ts` of [the catalogue](../../apps/api/src/modules/catalogue/README.md). The import of plan 02, slice 24,
will read the same file back by this table. It goes by the name of a column, never by its place.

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

## The rules

- **Not in it:** the pictures, the size guide, the place of a colour, the addresses of the colours.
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

## What was measured and tried

- Measured on a fully busy laptop with 667 products (10,005 rows, descriptions of 300 to 450 letters): 6 to 13 seconds, 18
  MB. The memory in use grew by 7 MB. A list of the admin beside it took 0.7 seconds at most.
- Opened in Excel 16 with the region of Tunisia, and saved there again: Arabic, line breaks and quotes were whole, nothing
  ran as a formula, and only zeros at the end of prices were gone.
