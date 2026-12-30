# Catalogue

## Purpose

Owns the products with their colours, sizes, variants, pictures and texts, the tree of the categories, and the size guides.
Shows them to the shop and to the admin, and lists what is low in stock.

## What others may use

- `./catalogue.module.ts`: the module, for `imports`.
- `./catalogue.service.ts`: `addProduct`, `show` and `addSizes` write inside the transaction of the caller, `newProduct`,
  `saveProduct`, `showProduct`, `hideProduct` and `saveSizes` in one of their own. `shopList`, `shopCategory`,
  `shopProduct`, `shopAddresses`, `adminList`, `adminProduct` and `sizeList` read.
- `GET /api/admin/facts`: the fibres and the countries that staff choose from. They stand in the code, not in the database.
- `./low-stock.service.ts`: `list` gives one page of what is low, with its names.
- `./pictures.service.ts`: `add` puts the bytes of a picture at the end of a colour, `takeAway` takes one away, `file` gives
  one of its four files.
- `GET /api/admin/products/file`: all products as a file for a spreadsheet ([its
  columns](../../../../../docs/reference/products-file.md)). `POST` to `…/file/look` says what a changed one would do, and to
  `…/file` saves it.

## Rules for this part

- Every product and every colour has a name in the main language (`src/languages.ts`). An empty text counts as missing.
- A name that staff write has a letter or a digit in it, in each language, and so has the name of a size. The address of a
  colour is made of them.
- A new product needs its name in the main language and nothing else. It is not in the shop yet.
- A save of a product carries all of it, each text in all three languages. What is left out is refused, never emptied or
  deleted. So it names each colour that is stored once: one that is missing, there twice, unknown or of another product is
  refused at `/colours` with `changed`. A colour without an id is new. The same holds for the variants of each colour, at
  `/colours/1/variants`.
- A variant stays what it is, this colour in this size. Its code and its prices change, and whether it is for sale. One that
  is no longer sold keeps its row, its prices and its code, so nobody else can take that. One size stands once in a colour.
- **The code of a variant** has at most 40 letters from A to Z, digits and `. _ / -`. `variant-code.ts` judges it for the
  form and for the command, and makes small letters capitals: `abc-1` and `ABC-1` are one code. No two variants of the shop
  share one. A save is refused with every code that another product has, and with both fields where one stands twice in it.
  Two variants of one product can swap theirs.
- Each variant of a save brings a price in each currency (`src/currencies.ts`), in any order, the way its texts come in each
  language. One that is missing is refused at its own field, such as `/colours/1/variants/0/prices/2/amount`, and a currency
  that is left out or comes twice at `/colours/1/variants/0/prices`. Then nothing is written.
- An old variant may lack a price in a currency. The admin gets `null` there, the shop goes on with those it has, and the
  next save asks for it. Nobody invents one.
- A product has a version. A save sends back the one that was opened, and before anything else one statement compares and
  raises it. When somebody else saved this product meanwhile, the save is refused at `/version` with `changed`, and nothing
  is written. A save of another product is never in its way.
- The colours of a product stand in the order of the last save, by their `place`. Those from before it was there all have 0,
  and then the oldest comes first.
- A product keeps whether it is shown now, and when it was first shown. That day is set once. Out of the two come the words
  not shown yet, in the shop and hidden (`stateOf`).
- **"Show"** is refused with everything that is missing, each with the code `missing`: a name in the main language at its own
  field, such as `/texts/2/name` or `/colours/0/texts/2/name`, and `/colours` when the shop could show none of them.
- **`whatIsMissing` is the one place that says what a colour needs:** a size for sale with a price today, and a picture.
  "Show", the shop and the reason in the admin all ask it.
- **`isInShop` is the one place that says what the shop shows:** a colour that has an address and misses nothing, of a
  product that is shown. So a product whose last size is no longer for sale, or whose last picture is taken away, leaves the
  shop by itself, and comes back by itself. The admin sees everything.
- **A list is cut into pages by the database,** so there the same rule stands a second time, as a question: `sellable` in
  `catalogue.repository.ts`, and beside it that the product is shown. **What the shop asks of a colour from now on goes into
  three places:** `whatIsMissing`, `sellable`, and a line of `WAYS` in `test/shop-products.test.ts`. That
  test asks the lists, the addresses and the page of each colour, and fails when they do not say the same.
- The list of low stock asks for less, from the other side: `offSale` in `catalogue.repository.ts` names the variants that are
  not for sale or whose product is not shown. Whether a new condition of the shop goes there too is decided each time: a size
  that only waits for a price or a picture can be ordered again all the same.
- What only chooses among the products of the shop, such as a category, is a condition on the product in `shopPage`: the page
  and the total then follow. What only marks a product that is shown anyway, such as "sold out", belongs to neither. It is
  worked out for the products of the page, after the cut.
- **The shop of a country asks with the prices in its own currency** (decision 0032). A size, a colour or a product without
  one is not in that shop, and still is in the others. "Show" and the admin ask with all of them: a price in one is enough,
  because then the shop can show the size where that currency is paid.
- "Show" and "hide" take the row of the product before they read anything. So they wait for a save of it, and a save for
  them. They do not raise its version: whoever has the product open can still save it. Pressed twice, nothing changes. "Show"
  sends the version that was opened, and an old one is refused as in a save: nobody makes addresses of names not seen.
- The address of a colour is made once, from the names in the main language, in `address.ts`. It does not follow a new name.
  "Show" makes one for every colour that has none, and a save for a colour that it adds to a shown product.
- The list of sizes is always sent whole. Each size has a version, which goes up when one of its names or its place changes,
  and a save sends back the ones that were opened. When one of them is not what is stored any more, or a size is missing that
  somebody else added meanwhile, the save is refused at `/sizes` with `changed`, and nothing is written or deleted.
- **A size has a shared name,** such as M or 42, and may have one of its own in each language, such as "Taille unique". In a
  language without one the shared name holds, so none is ever missing and the shop names no language for it. The shop gets the
  name of the language it asks for, for the sizes, in the size guide and in the words on the model. The admin works
  with the shared one, and shows all of them in the list of sizes.
- A save brings the own names of a size in all three languages, or none at all for one that has none. When it leaves out names
  that are stored, it is refused at `/sizes/2/texts` with `missing`: they were forgotten.
- No two sizes look the same in one language, whether the name there is shared or their own: `wrongTexts` in `size-names.ts`.
  Capitals do not count there either. The own name is refused, at `/sizes/2/texts/1/name`, with `taken`. Of two own names it
  is the later one.
- The list as a whole has no version, so its save asks for the strictest level of PostgreSQL. Two sizes never have the same
  name, and capitals do not count: `xl` and `XL` are one.
- **The categories are a tree** of three levels at most: person, type, smaller group. `isTree` in `category-tree.ts` is the
  one place that says so. A category under itself, or one that brings something to a fourth level, is refused at `/parentId`
  with `not-valid`, and a place that is not there with `unknown`.
- **Every save of a category first locks their table,** and reads the tree after that. Two moves can each be right and make a
  circle together, and no version shows it. Meanwhile everybody can read, and put a product into a category.
- A category has a version, as a product has. It also goes up when a new order gives the category another place.
- The order is saved for the whole tree at once: every category with its version. It counts within each level, and moves none
  to another one. When anything in the tree has changed meanwhile, it is refused at `/categories` with `changed`. A category
  that is new or was moved comes last in its level.
- The address of a category is made once, from the names in the main language from the top down to it, each cut after at most
  30 letters: `women-dresses`. It follows no new name and no new place.
- No route deletes a category.
- A save of a product names every category it is in, and takes it out of the others. One that is not there is refused at its
  own field, such as `/categories/1`, with `unknown`. A save without the list is refused with `missing` when the product is
  in a category: they were forgotten.
- Only the categories into which staff put a product are written down. `shopCategory` finds it under those above them too: it
  asks for the tree once, then for the products of that whole branch.
- **A picture** is a JPEG, a PNG or a WebP of 20 MB at most: one still picture, at least 800 pixels wide, with 50 million
  pixels at most. `picture-sizes.ts` asks its bytes, never the type that the request names. It makes four WebP files, 400,
  800, 1200 and 1600 pixels wide, but none wider than the picture is. They stand the right way up, in the colours that every
  screen knows, without the notes of the camera (place, time, serial number).
- **The shop gets the pictures of the colour that is asked for,** in the order of staff, each with the size it was sent in,
  the start of its address (`/api/shop/pictures/<id>`, then `/400.webp` and so on) and a text: `shop-picture.ts`. Where staff
  wrote no text in this language, it says the names of the product and the colour in it: "Merino crew-neck – Navy". A text in
  another language never stands in for it, because those names are nearly always there.
- **Only `picture-store.ts` touches the folder of the pictures.** Each picture has a folder in it, named by its id, with
  the four files and the one that was sent, which no address gives away. No file is written twice: a changed picture is a
  new one.
- First the files, then the row. Taking away goes the other way round. So no row is ever without its files. When the program
  or the database stops in between, a folder without a row can stay. It does no harm: no list names it.
- A new picture goes to the end of its colour. To add one and to take one away hold the row of the product, so they wait for a
  save and a save for them, and two pictures never get the same place. Neither raises the version of the product.
- **The order of the pictures and their texts belong to the save of the product,** under its version. So two people never
  overwrite each other in silence. A save names each picture that a colour has, once. When one is missing, unknown or of another
  colour, it is refused at `/colours/1/pictures` with `changed`: somebody added one or took one away meanwhile. Left out where
  there are some, they were forgotten: `missing`. `colour-pictures.ts` says so.
- What a picture shows may be said in each language, in at most 500 letters. No text is a duty.
- One picture is made after the other. Five more may wait, the next one is refused (503). Whose sender has gone meanwhile is
  left out when its turn comes. Each is opened once, and the smaller files come from the widest one. Measured on a busy laptop:
  1.5 seconds for a photograph of 12 million pixels, 4.6 for the worst that is allowed. Every other answer comes meanwhile.
- **The facts of a product** are its fit, its fabric, that of its main lining, its care and its origin, and the model of each
  colour. Each may be missing. No product is refused because of one, and "show" asks for none of them.
- A save brings all facts together. One that does not speak of them, or not of the model of a colour, is refused with
  `missing` when something is stored there: it was forgotten. An empty one takes away what was there.
- **A fabric** names each fibre once, with a whole share from 1 to 100. Together they make 100, or the save is refused at
  `/facts/fabric` or `/facts/lining` with `not-100-percent`. A front gets the biggest share first.
- **A fibre is a code from `fibres.ts`, a country two letters from `origins.ts`.** Their names in three languages come from
  there too, so both fronts say the same. A code that is in use is never taken out of these lists.
- **A size guide** is a table of the garment, not of the body: its columns are measures that staff name, such as chest
  width, its rows are sizes of the shared list, in the order of that list. A product names one guide or none.
- **A measurement is a whole number of millimetres:** 545 is 54.5 cm. Shops write half centimetres, and a fraction in the
  computer is not always the number that somebody typed. So the same rule holds as for money: a whole number of the
  smallest unit, and only a front makes centimetres of it. An empty cell is `null`: nobody has measured it. 0 is refused.
- A guide needs only its name in the main language, and so does each measure. It has a version, one for the whole table.
- A save carries the whole table. A stored measure that is missing, there twice or unknown is refused at `/measures` with
  `changed`. Every measure has the same sizes: one that is missing in it is refused at `/measures/1/measurements` with
  `missing`, one that is there twice or not in the shared list at its own `sizeId` with `taken` or `unknown`.
- So no measure, no size and no guide can be taken away. Emptying the numbers does it for the shop, see below.
- A save of a product says which guide it names, or `null`. One that is not there is refused at `/sizeGuideId` with
  `unknown`, and a save without the field with `missing` when the product names one: it was forgotten.
- **`sizeGuideInShop` is the one place that says what the shop shows of a guide:** the sizes in which a buyer in this
  country can have the product, in any of its colours. A size or a measure without a single number is left out, and a
  guide of which nothing is left is not there at all.
- A price is asked from `pricing` and the pieces from `stock`, never read from their tables.
- A variant gets its stock line, with 0 pieces, in the save that adds it: `writeVariants` in the service, for the form and for
  the command. No other save touches the stock. `adminProduct` shows the pieces beside the colours, the shop never does.
- **The shop learns only whether a size is sold out.** `shopProduct` asks `stock` once, for all sizes of the page. A sold-out
  size, and a colour in which all of them are, stay in the shop with their prices: `isInShop` does not look at the pieces.
- For the cut of a list `pricing` gives a part of the question, `variantsWithPrice`: the variants that have a price in this
  currency today. So each page of a country is full, although other products have no price there.
- **A list asks the database four questions,** however long it is: how many there are, the ids of one page, these products,
  and their prices. The total can be older than the page by a moment, and a product that somebody hides in this moment is left
  out of the page.
- The shop lists the product that was first shown last at the top, the admin the newest. Of two with one moment the newer one
  comes first, so none stands on two pages. Shown again after "Hide", a product is back at its old place.
- **The file with all products** has one row for each variant, and is written while it is sent, 50 products at a time.
  `products-file.ts` has its columns and puts a `'` in front of each text that a spreadsheet would run or change. What a
  column means, and how it is read back, stands on [its page](../../../../../docs/reference/products-file.md): change both
  together. `products-import.ts` puts such a file over what is stored, and each product goes through the save of the form.
- `/api/shop/addresses` gives every colour of the shop once, with the countries that sell it, in one answer without pages
  ([decision 0030](../../../../../docs/adr/0030-lists-menu-and-bar.md)). It asks one question for each country.
- Measured with 2,000 products (30,000 variants, 90,000 prices in three currencies) on a laptop whose processor was fully
  busy: a page of the shop 0.3 to 0.6 seconds, a page of the admin 0.2 to 0.6, all addresses 0.4 to 1, `/sitemap.xml` 3.4.
  With 15 lists at once the slowest came after 1.7 seconds.
- **The list of low stock** is a route of this part, because it needs names. It tells `stock` which variants to leave out:
  those no longer for sale, and those of a product that is not in the shop now. `stock` answers with one page of ids and
  numbers, and only those get their names. Measured on a busy laptop with as many products: 0.2 seconds, and at most 2 when
  half of them or all are hidden. Nothing is kept beside the tables for it, and no index was needed.

## Check

`pnpm --filter @ziwishop/api exec vitest run product categories size sold-out pictures refusals fill-in low-stock export D1- D3- D4- D23`

## What can fail

- **404, or not in the list of the shop, for a colour that the admin shows**: its product is not shown yet or hidden, it has no
  picture, or none of its sizes for sale has a price today in the currency of that country. The admin shows the state of the
  product, what each colour lacks, and "No price" where one is missing.
- **A product that was in the shop before 2026-12-28 is gone from it**: it has no picture. Nothing else of it is lost. Give one
  of its colours a picture, and it is back at its old address. Or fill in another one, with a word of its own:
  `pnpm --filter @ziwishop/api run database:fill first blue7`.
- **"needs a name in the main language"**: the text in that language is missing. Nothing is written.
- **"no size ... in the list of sizes"**: the size has to be in the shared list first.
- **"... is no code for a variant"**: it has a space or another sign that no code has. The word of `database:fill` becomes a
  part of each code. Nothing is written.
- **"... is no fibre of the list"**: a code was taken out of `fibres.ts` while a product still had it. Put it back.
- **The file with all products opens in one column**: the region of that computer expects the other separator. Choose another
  language in the admin and download it again.
- **`not-a-picture` for a photograph that opens on a computer**: it is of another kind that calls itself a JPEG, such as a
  HEIC of an iPhone, or a part of it is missing. The log has the reason: "A picture was refused: ...".
