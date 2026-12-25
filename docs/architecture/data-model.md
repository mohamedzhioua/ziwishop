# What the database keeps

ZIWI is an online shop for clothes. What it knows lies in one PostgreSQL database, in **tables**. A table holds things of
one kind, one **row** for each. Only the API opens the database ([how the API is built](backend-design.md)).

**Today there is no database and no table.** Plan 01 makes the first ones. **Step 1 to step 7** are those of
[the roadmap](../../work/ROADMAP.md). **(proposed)** stands behind a decision that the owner has not accepted yet.

A name in `this form` is a working name for a table. The plan that makes the table may choose another one, and then changes it
here as well. The columns are not listed: the schema will have them.

## 1. Rules for every table

- **Each row has an id** that the database makes with `uuidv7()`. Two are never the same, and nobody can read from one how much
  we sell. An order also has a short number for people ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md),
  proposed).
- **Money is a whole number of the smallest coin, with its currency.** 1999 with EUR is 19.99 euros, 19990 with TND is 19.990
  dinars ([decision 0009](../adr/0009-core-data-rules.md)). A price includes tax (0022, proposed).
- **Texts have a table of their own,** one row for each language: `Product` has `ProductText`. The shop asks for one language and
  gets that one. The admin gets all three. **When a text is missing, the shop shows the English one,** and the admin marks what
  is missing. So the English one must always be there
  ([decision 0023](../adr/0023-texts-and-addresses-in-three-languages.md), proposed). This is about the texts that staff write.
  The words on buttons stand in the code of the fronts, and a missing one fails a test.
- **What was sold or has a stock history is never deleted.** It is taken off sale (0022, proposed).
- **A history has a line for each change,** with its reason and with who did it. The "who" stays empty until staff can sign in
  (step 7). A number and its line change together or not at all (0022, proposed).
- **Each table belongs to one module.** Only that module reads and writes it
  ([decision 0025](../adr/0025-modules-and-their-tables.md), proposed).
- **A change of the tables only adds.** What nobody uses any more goes one release later, so that the version before still runs
  (0022, proposed).

## 2. Catalogue and prices

```mermaid
erDiagram
  Product ||--|{ ProductText : "has, in each language"
  Product ||--|{ Colour : "comes in"
  Colour ||--|{ ColourText : "has, in each language"
  Colour ||--o{ Picture : "is shown by"
  Colour ||--|{ Variant : "is sold as"
  Size ||--o{ Variant : "is the size of"
  Variant ||--|{ Price : "costs, from a day on"
  Variant ||--o{ SalePrice : "costs less, for a time"
  Category }o--o{ Product : "holds"
  SizeGuide |o--o{ Category : "measures"
```

A line that ends in three toes means "many". A ring means "perhaps none".

### What belongs to what

A shirt in two colours and three sizes is one product, two colours and six variants. The **variant** is what is sold. Only a
variant has a price and a stock number, never a product.

| To the product                                   | To one of its colours                                | To a variant: one colour in one size |
| ------------------------------------------------ | ---------------------------------------------------- | ------------------------------------ |
| Name and description, in three languages         | Its name, in three languages                         | Its code (SKU)                       |
| Fit, fabric, care and origin (step 2)            | Its address in the shop, one for each language       | Its size                             |
| The categories and collections it is in (step 2) | Its pictures, in an order, each with a text (step 2) | Its price                            |
| Its size guide, by way of its category (step 2)  | Height of the model and the size worn (step 2)       | Its stock at each place (step 2)     |

**An address** is made once, from the name, and stays when the name changes. So a link that somebody saved still works (0023,
proposed).

### How a price is kept

**A price is a row: this variant costs this much, from this day on.** A new price is a new row, and no price is ever overwritten.
The price of now is the newest row that has started (0022, proposed). Only the module `pricing` writes one.

An example. A blue sweater in M costs 59.00 euros from January on, and in March staff raise it to 69.00. Now there are two rows:
5900 from January, 6900 from March. In April a customer asks about the one they bought in February. The old price is still
there, and the order has its own copy as well. A wrong price is corrected in the same way, by a new row.

### The tables

| Table                          | One row is                                                        | Module      | Step |
| ------------------------------ | ----------------------------------------------------------------- | ----------- | ---- |
| `Product`, `ProductText`       | A garment, such as "Merino crew-neck"; its texts                  | `catalogue` | 1    |
| `Colour`, `ColourText`         | One colour of one product; its name and its address               | `catalogue` | 1    |
| `Size`                         | One size, such as S, M or 42                                      | `catalogue` | 1    |
| `Variant`                      | One product in one colour and one size                            | `catalogue` | 1    |
| `Price`                        | What a variant costs from a day on                                | `pricing`   | 1    |
| `Picture`, `PictureText`       | A picture of a colour; what it shows, in words                    | `catalogue` | 2    |
| `Fabric`                       | A material of a product and its share, such as 80% cotton         | `catalogue` | 2    |
| `Category`, `CategoryText`     | A place in the menu: person, then type                            | `catalogue` | 2    |
| `Collection`, `CollectionText` | A group of products, made by hand                                 | `catalogue` | 2    |
| `SizeGuide`, `Measurement`     | A table of garment measurements; one measure in it                | `catalogue` | 2    |
| `DeliveryCost`                 | What a way of delivery costs, and from which amount on it is free | `pricing`   | 3    |
| `SalePrice`                    | A lower price of a variant, for a time                            | `pricing`   | 6    |
| `Discount`                     | A discount code: percent, amount or free delivery                 | `pricing`   | 6    |
| `Look`                         | A set of products worn together, made by hand                     | `catalogue` | 6    |

### Suggested, not decided

Our sources leave these open. Each is a suggestion, and the plan behind it settles it.

- **Sizes** come from one shared list with an order, because the filter and the size guide need the same ones (plan 01).
- **An address** always opens a product in one colour. There is none without a colour (plan 01).
- **Fit** comes from a short list. **Fabric** is a material and its share, because the filter reads it. **Care** is a text in three
  languages. **Origin** is a country (plan 02).
- **The size guide** hangs on a category, and a product may name another one. The height of the model and the size worn stand with
  the pictures of a colour (plan 02).
- **The file of a picture** lies in a folder on the server, not in the database. `Picture` says which file it is (plan 02).
- **A product that buyers do not see yet** is question Q12 of [the open questions](../open-questions.md). It takes one column
  more, in plan 02.
- **The maker's name and address** are a duty when we sell in the EU, and no need asks for them. They are part of question Q1.
- **A colour for the filter:** each colour of a product also names one of a short shared list, so that "navy" is found under
  "blue" (plan 06).
- **A sale price** is a row of its own with a start and an end. The price of a moment is the sale price that runs, otherwise the
  newest normal one. Nothing is overwritten, so the lowest price of the last 30 days can be read (plan 06).

## 3. Stock

Three numbers for each variant at each place:

- **Stock:** the pieces that lie there (step 2).
- **Promised:** those of them that are held for a checkout, or for an order that is not sent yet (step 3).
- **Free:** stock minus promised. Only a free piece can be bought.

**An order promises pieces. Sending lowers the stock.** With five pieces at the start:

| What happens                                        | Stock | Promised | Free |
| --------------------------------------------------- | ----- | -------- | ---- |
| Somebody starts to pay for one piece, and orders it | 5     | 1        | 4    |
| Then the parcel is sent                             | 4     | 0        | 4    |
| Then the piece comes back, fit for sale             | 5     | 0        | 5    |
| Or, before sending, the order is given up           | 5     | 0        | 5    |

**One statement, with a condition.** Promising says to the database in one sentence: hold this piece, if one is free. The database
takes such sentences one after the other, so two buyers never get the same piece. If none is free, nothing changes, and the
checkout says so. Need R3 says that stock is "lowered" by one such statement, and means the free number: promising lowers what
is free, sending lowers what is there, each with one statement and a condition.

| Table            | One row is                                                                   | Step |
| ---------------- | ---------------------------------------------------------------------------- | ---- |
| `StockPlace`     | A place that holds pieces. One at the start (question Q4)                    | 2    |
| `Stock`          | One variant at one place, with the numbers above                             | 2    |
| `StockHistory`   | One change of the stock, with its reason. All lines together give the number | 2    |
| `PromisedPieces` | Pieces held for one checkout or order, and until when                        | 3    |

All four belong to the module `stock`. What each step of an order does in every case gets a page of its own: its part on stock
before plan 02, the rest before plan 03.

## 4. Bag, order and payment

Names only, all from step 3 on. The page on orders and stock will say how they work.

| Table                       | One row is                                                                     | Module    |
| --------------------------- | ------------------------------------------------------------------------------ | --------- |
| `Bag`, `BagLine`            | What a buyer has chosen before paying; one variant in it, and how many         | `bag`     |
| `Order`, `OrderAddress`     | A bag that was bought, with its number for people; its own copy of the address | `order`   |
| `OrderLine`                 | One variant in it, with its own copy of name, price and tax, and its discount  | `order`   |
| `OrderHistory`, `OrderNote` | One change of the order; one note of staff                                     | `order`   |
| `Payment`                   | One payment for an order, and how it stands                                    | `payment` |
| `PaymentMessage`, `Refund`  | One message of the payment company; money that goes back (both step 4)         | `payment` |

- **An order keeps copies.** A product that changes later does not change an old order (need R5).
- **The discount of a line** is there from step 3 on, and stays zero until step 6 brings discounts.
- **Where the money is, where the pieces are, and what comes back** are three separate states (need R6).

## 5. Sending and returns

| Table                  | One row is                                                                     | Module     | Step |
| ---------------------- | ------------------------------------------------------------------------------ | ---------- | ---- |
| `ReturnRule`           | The days and the fee for sending back, as set in the admin                     | `returns`  | 3    |
| `Parcel`, `ParcelLine` | One parcel of an order, with its tracking number; what is in it                | `delivery` | 5    |
| `Return`, `ReturnLine` | Pieces that come back, with fee and refund total; one of them, with its reason | `returns`  | 5    |

## 6. People, and what staff write

- **`Staff`, `Role` and `StaffHistory`** (step 7, module `identity`): who works in the admin, what they may do (question Q13), and
  what they changed. Staff and buyers never share a table ([decision 0010](../adr/0010-sign-in.md), proposed).
- **A customer** is a buyer with an order, as staff see them (step 3). Plan 03 says whether that is a table or is read from the
  orders. **Accounts for buyers** are question Q15.
- **How long names and addresses are kept** depends on the first country, question Q1.
- **The bar on top** (step 2), the home page, menus and simple pages (step 6) belong to the module `content`. Their plans name
  the tables.

## 7. What the database itself refuses

A rule in the program can be forgotten. These stand in the tables, so nothing gets past them:

| It refuses                                                                         | Step |
| ---------------------------------------------------------------------------------- | ---- |
| Two variants with the same code, or the same colour of a product twice in one size | 1    |
| Two texts of one thing in the same language                                        | 1    |
| Two colours at the same address in one language                                    | 1    |
| An amount that is not a whole number, or that has no currency                      | 1    |
| A stock below zero, and more promised pieces than there are                        | 2, 3 |
| Deleting what a history or an order still points to                                | 2, 3 |
| The same message of the payment company a second time                              | 4    |

The API and its tests hold the rest: the English text is there, and no price is overwritten.
