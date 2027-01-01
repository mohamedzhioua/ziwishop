# What the database keeps

ZIWI is one program for many clothes shops. What they know lies in one PostgreSQL database, in **tables**. A table holds
things of one kind, one **row** for each. Only the API opens the database ([how the API is built](backend-design.md)).

**Today step 1, categories, collections, pictures, stock, promises, fabric, size guides, the bar, bags, orders, payments and the
rules of countries are there, and who bought.** A command fills in a product. **Step 3 to 7**: [the roadmap](../../work/ROADMAP.md).

A name in `this form` is a working name for a table. The plan that makes the table may choose another one, and then changes it
here as well. The columns are not listed: the schema file has them, `apps/api/src/database/contract.prisma`.

## 1. Rules for every table

- **Each row has an id** that the database makes with `uuidv7()`. Two are never the same, and nobody can read from one how
  much we sell. What is known by two things has none, only `Stock` has: a text, a product in a category, a share of a fabric,
  a number in a size guide. An order has a short number for people ([0022](../adr/0022-ids-and-rules-for-every-table.md)).
- **Money is a whole number of the smallest coin, with its currency.** 1999 with EUR is 19.99 euros, 19990 with TND is 19.990
  dinars ([decision 0009](../adr/0009-core-data-rules.md)). A price includes tax (0022).
- **Texts have a table of their own,** one row for each language: `Product` has `ProductText`. The shop asks for one
  language and gets that one. The admin gets all three. **When a text is missing, the shop shows the one in the main
  language,** today English, and the admin marks what is missing. So that one must always be there
  ([decision 0023](../adr/0023-texts-and-addresses-in-three-languages.md)). This is about the texts that staff
  write. The words on buttons stand in the code of the fronts, and a missing one fails a test.
- **What staff edit on a page of its own keeps a version:** products, categories, collections, sizes, size guides, the
  bar, a country's rule. A save raises it. An older one is refused ([0029](../adr/0029-refusals-and-two-who-save.md)).
- **What was sold or has a stock history is never deleted.** It is taken off sale (0022).
- **A history has a line for each change,** with its reason and with who did it. The "who" stays empty until staff can sign in
  (step 7). A number and its line change together or not at all (0022).
- **Each row belongs to one shop** (`shop_id`), and PostgreSQL gives the API only the rows of the shop that it works for at that
  moment ([0037](../adr/0037-many-shops-in-one-database.md)). The list of the shops is `Shop`. Today it has one, ZIWI.
- **Each table belongs to one module,** which alone reads and writes it ([0025](../adr/0025-modules-and-their-tables.md)).
- **Once the server runs, a change takes nothing away that the version before still uses.** That goes one release later (0022).

## 2. Catalogue and prices

```mermaid
erDiagram
  Product ||--|{ ProductText : "has, in each language"
  Product ||--o{ Colour : "comes in"
  Colour ||--|{ ColourText : "has, in each language"
  Colour ||--o{ Picture : "is shown by"
  Colour ||--o{ Variant : "is sold as"
  Size ||--o{ Variant : "is the size of"
  Variant ||--|{ Price : "costs in a currency, from a day on"
  Variant ||--o{ SalePrice : "costs less, for a time"
  Category |o--o{ Category : "stands above"
  Category }o--o{ Product : "holds"
  Collection }o--o{ Product : "holds"
  SizeGuide |o--o{ Product : "measures"
  SizeGuide ||--o{ Measure : "has, with a number for each size"
```

A line that ends in three toes means "many". A ring means "perhaps none".

### What belongs to what

A shirt in two colours and three sizes is one product, two colours and six variants. The **variant** is what is sold. Only
a variant has a price and a stock number, never a product.

| To the product                                                                                | To one of its colours                               | To a variant: one colour in one size      |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------- |
| Name and description, in three languages                                                      | Its name, in three languages                        | Its code (SKU)                            |
| Fit (slim, regular or relaxed), fabric, care (a text in each language) and origin (a country) | Its address in the shop, the same in every language | Its size                                  |
| The categories and the collections it is in                                                   | Its place among the colours of the product          | Its price in each currency                |
| Its size guide, or none                                                                       | Its pictures, in an order, each with a text         | Its stock and its low level at each place |
| Whether it is shown now, and when it first was                                                | Height of the model and the size worn               | Whether it is for sale                    |

**An address** belongs to one colour of a product and is made from the names of the product and the colour in the main
language: lower case, accents of Latin, Greek and Cyrillic letters taken off, the letters and digits of any alphabet kept as
they are, each run of other signs one `-`, and `-2`, `-3` at its end when it is taken. A long name is cut between two words:
the product's after at most 60 letters, the colour's after at most 30. An example: `merino-crew-neck-navy`. It is made once
and stays when a name changes, so a link that somebody saved still works (0023). A colour that staff add has none until they
show its product in the shop, so a first try such as "Test" leaves no trace.
[The catalogue](../../apps/api/src/modules/catalogue/README.md) says more. A category gets one at its first save, with the
names above it: `women-dresses`. So does a collection, from its own name.

**Sizes** come from one shared list, sorted from small to large, because the filter and the size guide need the same ones.

**In the shop or not.** A product keeps whether it is shown now, and when it was first shown. So it is not shown yet, in the
shop, or hidden. A colour of a shown product is in the shop when it has a size for sale with a price, and a picture:
that is worked out, not kept. A variant that is no longer sold gets a mark and keeps its code, its prices and its stock.

### How a price is kept

**A price is a row: this variant costs this much in this currency, from this day on.** A new price is a new row, and none is
ever overwritten, or worked out from one in another currency. Only the module `pricing` writes one (0022 and 0025).

**Which row counts:** in each currency the row with the latest start that is not after the moment; of two rows with the same
start, the one written last. A start is a moment: left out it means now, a given one must lie in the future, and a variant
with no such row is not sold in that currency. From step 6 on, a sale price that runs goes before it.

An example. A blue sweater in M costs 59.00 euros from January on, and in March staff raise that to 69.00. Now euros have two
rows, 5900 from January and 6900 from March, and pounds still one. In April a customer asks about the one they bought in
February. The old price is still there, and the order has its own copy. A wrong price is corrected the same way: a new row.

### The tables

| Table                                                 | One row is                                                                                                                        | Module      | Step |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ----------- | ---- |
| `Product`, `ProductText`                              | A garment, such as "Merino crew-neck"; its texts                                                                                  | `catalogue` | 1    |
| `Colour`, `ColourText`                                | One colour of one product, with its place and its address; its name                                                               | `catalogue` | 1    |
| `Size`, `SizeText`                                    | One size, such as S, M or 42; the name it may have in a language, such as "Taille unique"                                         | `catalogue` | 1, 2 |
| `Variant`                                             | One product in one colour and one size, with its code                                                                             | `catalogue` | 1    |
| `Price`                                               | What a variant costs in one currency from a day on                                                                                | `pricing`   | 1    |
| `Picture`, `PictureText`                              | A picture of a colour, with its place, its width and its height; what it shows, in words                                          | `catalogue` | 2    |
| `Fabric`                                              | A fibre of a product or of its main lining, and its share: 80% cotton. The fibres are those of Annex I of EU Regulation 1007/2011 | `catalogue` | 2    |
| `Category`, `CategoryText`, `ProductInCategory`       | A place in the menu: person, then type, then a smaller group; its name; one product in it                                         | `catalogue` | 2    |
| `Collection`, `CollectionText`, `ProductInCollection` | A group of products, made by hand; its name; one product in it                                                                    | `catalogue` | 2    |
| `SizeGuide`, `SizeGuideText`                          | A table of garment measurements; its name                                                                                         | `catalogue` | 2    |
| `Measure`, `MeasureText`, `Measurement`               | One of its columns, such as chest width; its name; one cell, in whole millimetres                                                 | `catalogue` | 2    |
| `CountryRule`                                         | Of one country: the cost of delivery, from which amount on it is free, the days and the fee of a return                           | `pricing`   | 3    |
| `SalePrice`                                           | A lower price of a variant, for a time                                                                                            | `pricing`   | 6    |
| `Discount`                                            | A discount code: percent, amount or free delivery                                                                                 | `pricing`   | 6    |
| `Look`                                                | A set of products worn together, made by hand                                                                                     | `catalogue` | 6    |

## 3. Stock

Three numbers for each variant at each place:

- **Stock:** the pieces that lie there.
- **Promised:** those of them that are held for a checkout or for an order that is not sent yet (step 3).
- **Free:** stock minus promised. Only a free piece can be bought.

Beside them stands the **low level**: with fewer free pieces than this, the variant is on the list of low stock.
[Orders and stock](order-and-stock.md) says which statement changes which number, and what happens when two people do it
at once.

**A checkout promises pieces, and its order takes them over. Sending lowers the stock.** With five pieces at the start:

| What happens                                        | Stock | Promised | Free |
| --------------------------------------------------- | ----- | -------- | ---- |
| Somebody starts to pay for one piece, and orders it | 5     | 1        | 4    |
| Then the parcel is sent                             | 4     | 0        | 4    |
| Then the piece comes back, fit for sale             | 5     | 0        | 5    |
| Or, before sending, the order is given up           | 5     | 0        | 5    |

| Table            | One row is                                                                        | Step |
| ---------------- | --------------------------------------------------------------------------------- | ---- |
| `StockPlace`     | A place that holds pieces. One at the start; question Q4 asks for a physical shop | 2    |
| `Stock`          | One variant at one place, with the numbers above                                  | 2    |
| `StockHistory`   | One change of the stock, with its reason. All lines together give the number      | 2    |
| `PromisedPieces` | Pieces held for one checkout or order, and until when                             | 3    |

All four belong to the module `stock`. Part 7 of that page says who holds a promise, and how long.

## 4. Bag, order and payment

All but step 4 are there today. [From the bag to the order](bag-and-order.md) says how they work.

| Table                       | One row is                                                                            | Module    |
| --------------------------- | ------------------------------------------------------------------------------------- | --------- |
| `Bag`, `BagLine`            | What a buyer chose in one country, and its checkout's end; one variant in it          | `bag`     |
| `Order`, `OrderAddress`     | A bag that was bought, with its number, and why it was cancelled; its address         | `order`   |
| `OrderLine`                 | One variant in it, with its own copy of name, price and tax, and its discount         | `order`   |
| `OrderHistory`, `OrderNote` | One change of the order, or of its e-mail; a note, and in `OrderNoteEmail` its e-mail | `order`   |
| `Payment`                   | What is to be paid for an order, in which way, and how it stands                      | `payment` |
| `PaymentMessage`, `Refund`  | One message of the payment company; money that goes back (both step 4)                | `payment` |

- **An order keeps copies,** also of the delivery and of the rule for a return. What changes later does not change it (R5).
- **The discount of a line** is there, and stays zero until step 6 brings discounts.
- **Where the money is, where the pieces are, and what comes back** are three separate states (need R6).

## 5. Sending and returns

| Table                  | One row is                                                                     | Module     | Step |
| ---------------------- | ------------------------------------------------------------------------------ | ---------- | ---- |
| `Parcel`, `ParcelLine` | One parcel of an order, with its tracking number; what is in it                | `delivery` | 5    |
| `Return`, `ReturnLine` | Pieces that come back, with fee and refund total; one of them, with its reason | `returns`  | 5    |

## 6. People, and what staff write

- **`Staff`, `Role` and `StaffHistory`** (step 7, module `identity`): who works in the admin, what they may do (question
  Q13), and what they changed. Staff and buyers never share a table ([decision 0010](../adr/0010-sign-in.md), proposed).
- **A customer** is a buyer with an order, as staff see them (step 3). That is no table: it is read from the orders with
  one e-mail address. Version 1 has **no accounts for buyers**.
- **Names and addresses are kept** in `OrderAddress` alone, as long as the law on accounts asks ([the
  years](../open-questions.md)).
- **The bar on top** is one row in `Bar`, with its text for each country and language in `BarText` (module `content`). The
  home page, menus and simple pages (step 6) belong to the same module, and plan 06 names their tables.

## 7. What the database itself refuses

A rule in the program can be forgotten. These stand in the tables, so nothing gets past them:

| It refuses                                                                                       | Step |
| ------------------------------------------------------------------------------------------------ | ---- |
| A row of another shop: to read it, to write it, or to point to it from one's own                 | 1    |
| In one shop, two variants with one code, or a colour of a product twice in one size              | 1    |
| Two texts of a thing in one language; in one shop, two colours or two categories at one address  | 1, 2 |
| An amount that is not a whole number (see below), or that has no currency                        | 1    |
| A stock below zero, and more promised pieces than there are                                      | 2, 3 |
| A reason that is not on the list (of the stock, of a cancelled order), and a share outside 1–100 | 2, 3 |
| Deleting what a history or an order still points to                                              | 2, 3 |
| The same message of the payment company a second time                                            | 4    |

**About the whole number:** the database refuses 19.99 when a program sends it as a value, as ours do. Somebody who types 19.99
into the SQL itself gets 20: PostgreSQL rounds it before it looks at the column.

The API and its tests hold the rest: the text in the main language is there, a price is at least one coin and is never
overwritten, the shares of a fabric make 100, and the tree of the categories has no circle and no fourth level.
