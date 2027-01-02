# Admin

## Purpose

Lets staff run each shop: products, stock, orders, returns, discounts, content. Built with Vite, React, TanStack Router and
TanStack Query.

Today it has twenty-five pages, in Arabic, French and English. Products lists every product with its variants, and downloads
all of them as a file. From there staff come to five more: a product, where they write its name and its description in the
three languages, tick its categories and its collections, add, name and sort its colours, give each colour its pictures, its
model and its sizes with a code and a price in each currency, choose its size guide, write its fit, fabric, care and origin,
show it in the shop or hide it, say which pieces came in, were damaged or were counted, and set with how many a size is low;
a new product; the page that brings the changed file back in; Low stock, the list of the sizes that are; and Sizes, where
they add, rename and sort the sizes that all products share, and give one a name in each language. Content leads to ten
more: the bar on top, where they write a text for each country in each language; the tree of the categories, where they sort
it; one category, where they name and move it; the list of the collections, where they sort them; one collection, with its
names and its address; the list of the size guides; one guide, where they name it and its measures and type the numbers; and
a new one of each. Settings says for each country whether one can buy there, and takes what a delivery and a return cost.
Orders lists every order in tabs, says how long each one waits for its call, and confirms, cancels or marks several as paid.
From there staff come to one order: what comes next, who bought what and where it goes, all costs, the notes that they write
for themselves or send to the customer, and its history. Customers lists everybody who bought and finds one by name or
e-mail address; the page of one says how to reach them, what they bought in each country, and shows every order. Home says
what there is to do, how a country sold in the last 30 days beside the 30 before, and whether the API runs. The other two
say which step builds them, and Content which one builds the rest of it.
[How the admin is built](../../docs/architecture/admin-design.md) has the form of every list and page, and
[orders in the admin](../../docs/architecture/admin-orders.md) what only orders, customers and Home have.

| Path                                                          | Job                                                                                                              |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `src/main.tsx`, `src/app/Start.tsx`                           | Starts the app, and opens the shop in the address when it is there                                               |
| `src/app/StartPage.tsx`, `src/app/shopsQuery.ts`              | The list of all shops, and "not found" for a word that is no shop                                                |
| `src/messages/`                                               | The texts, one file per language                                                                                 |
| `src/app/languages.ts`, `src/app/LanguageProvider.tsx`        | The three languages, which one opens, and the page's direction                                                   |
| `src/app/router.tsx`                                          | The router, the languages and the cache of the API's answers                                                     |
| `src/app/Shell.tsx`, `src/app/menu.ts`                        | The frame of every page of a shop: the side menu, and its entries                                                |
| `src/app/TopBar.tsx`, `…/ShopName.tsx`, `…/AllShops.tsx`      | The top bar; which shop this is; the way to the list of all                                                      |
| `src/app/HomePage.tsx`, `src/app/homeQuery.ts`                | Home, and what it asks                                                                                           |
| `src/app/HomeTasks.tsx`, `src/app/HomeNumbers.tsx`            | What there is to do; four numbers of a country                                                                   |
| `src/app/HomePart.tsx`                                        | What these two have: a title, "could not be loaded", "Try again"                                                 |
| `src/app/ApiStatus.tsx`                                       | The panel on Home that says whether the API runs                                                                 |
| `src/app/ProductsPage.tsx`, `src/app/productsQuery.ts`        | The list of products, and what it asks the API                                                                   |
| `src/app/ProductsFile.tsx`, `src/app/productsFileQuery.ts`    | The button that downloads all products as a file, and what it asks                                               |
| `src/app/ProductsImportPage.tsx`, `…/productsImportQuery.ts`  | The page that says what a changed file would do, and saves it                                                    |
| `src/app/LowStockPage.tsx`, `src/app/lowStockQuery.ts`        | The list of what is low in stock, and what it asks                                                               |
| `src/app/List.tsx`                                            | What every list has: where it stands, "Try again", the links to its pages                                        |
| `src/app/ProductPage.tsx`, `src/app/productQuery.ts`          | A product and a new one, and what these two pages ask and save                                                   |
| `src/app/ProductTexts.tsx`, `src/app/ProductColours.tsx`      | The texts and the colours of a product. Each part of its page is a file of its own                               |
| `src/app/ProductCategories.tsx`                               | The categories of a product, ticked in the tree                                                                  |
| `src/app/ProductCollections.tsx`                              | The collections of a product, ticked in their list                                                               |
| `src/app/Tick.tsx`, `src/app/ticks.ts`                        | One tick of these two, and what is ticked, offered or gone                                                       |
| `src/app/ProductSizeGuide.tsx`                                | The size guide that a product names, or none                                                                     |
| `src/app/ColourSizes.tsx`                                     | The sizes of one colour, ticked in the shared list, each with its code and its prices                            |
| `src/app/SizeTicks.tsx`                                       | The shared list of sizes, to tick: for a colour, and for a size guide                                            |
| `src/app/ColourModel.tsx`                                     | Who wears a colour in its pictures: how tall, and in which size                                                  |
| `src/app/ColourPictures.tsx`                                  | The pictures of one colour, with their order and their texts                                                     |
| `src/app/AddPictures.tsx`                                     | The field for new pictures of a colour. They go out one after the other                                          |
| `src/app/TakeAwayQuestion.tsx`                                | The question before a picture goes for good                                                                      |
| `src/app/PicturesOnTheWay.tsx`                                | The question to whoever leaves while pictures are on their way                                                   |
| `src/app/picturesQuery.ts`, `src/app/pictures.ts`             | What the pictures ask and send; what was typed, with the pictures that are there now                             |
| `src/app/ProductFacts.tsx`, `src/app/factsQuery.ts`           | Fit, fabric, lining, care and origin of a product, and the lists to choose from                                  |
| `src/app/ProductInShop.tsx`                                   | "Show in the shop" and "Hide", beside the form of a product                                                      |
| `src/app/ProductState.tsx`                                    | The word that holds for a product: not shown yet, in the shop, hidden                                            |
| `src/app/ProductStock.tsx`, `src/app/stockQuery.ts`           | The pieces of each size and what happened to them, and what this part asks and saves                             |
| `src/app/LowLevels.tsx`                                       | The low level of each size, a form of its own under the stock                                                    |
| `src/app/Pieces.tsx`                                          | The pieces of a size with how many of them are promised, on the page of a product and in the list of low stock   |
| `src/app/StockHistory.tsx`                                    | The window with everything that happened to one size                                                             |
| `src/app/OrdersPage.tsx`, `src/app/ordersQuery.ts`            | The list of orders with its tabs and its search, and what it asks and sends                                      |
| `src/app/OrdersTable.tsx`                                     | The orders of one page, each with a box to choose it                                                             |
| `src/app/OrderCells.tsx`                                      | The number, the states and the total of an order in a row, for this list and the one of a customer               |
| `src/app/OrdersBar.tsx`                                       | What can be done to those chosen                                                                                 |
| `src/app/OrderPage.tsx`, `src/app/orderQuery.ts`              | One order, and what this page asks                                                                               |
| `src/app/OrderActs.tsx`                                       | Where an order stands, what comes next, and what else can be done                                                |
| `src/app/OrderCustomer.tsx`                                   | Who bought, with a phone number that can be pressed, and where the parcel goes                                   |
| `src/app/OrderBought.tsx`                                     | What was bought, every cost, and the rule for a return                                                           |
| `src/app/OrderHistory.tsx`                                    | What happened to an order, the newest first                                                                      |
| `src/app/OrderNotes.tsx`, `src/app/notesQuery.ts`             | The notes of an order, and what they ask and send                                                                |
| `src/app/WriteNote.tsx`, `src/app/NoteEmail.tsx`              | Writes a note, for staff or for the customer; the e-mail that it will be                                         |
| `src/app/CustomersPage.tsx`, `src/app/CustomersTable.tsx`     | The list of customers with its search                                                                            |
| `src/app/CustomerPage.tsx`, `src/app/PastOrders.tsx`          | One customer, and all their orders                                                                               |
| `src/app/customersQuery.ts`                                   | What these two pages ask, and what was looked for last                                                           |
| `src/app/Fact.tsx`, `src/app/Phone.tsx`                       | A name with what it is, and a phone number that can be pressed: on an order and on a customer                    |
| `src/app/useOrdersAct.ts`, `src/app/ActAnswer.tsx`            | An act on one order or several, for the list and the page; what became of it                                     |
| `src/app/CancelQuestion.tsx`                                  | The question before orders are cancelled, with its reason                                                        |
| `src/app/OrderStand.tsx`                                      | What an order waits for and for how long, in the list and on its page                                            |
| `src/app/Moment.tsx`                                          | A day with its time                                                                                              |
| `src/app/SettingsPage.tsx`, `src/app/settingsQuery.ts`        | What each country asks for a delivery and a return, and what this page asks and saves                            |
| `src/app/CostField.tsx`                                       | An amount that a country asks, which may be 0                                                                    |
| `src/app/ValueField.tsx`                                      | A field for a price, a number of pieces or a code, with its hint and its reason                                  |
| `src/app/VariantField.tsx`                                    | The same in a cell of a table of sizes                                                                           |
| `src/app/TextField.tsx`                                       | One text in one language, on one line or on several                                                              |
| `src/app/SelectField.tsx`, `src/app/NumberField.tsx`          | One of a list, and a whole number                                                                                |
| `src/app/SortedRows.tsx`                                      | Rows that staff add and sort, with their buttons: sizes, colours and pictures, categories, collections, measures |
| `src/app/Name.tsx`                                            | A name in the language of the reader, or else in the main one                                                    |
| `src/app/MissingTexts.tsx`                                    | The languages in which a product, a category, a collection or a size guide has no text                           |
| `src/app/NameFields.tsx`                                      | The names of a category or a collection in the three languages                                                   |
| `src/app/SizesPage.tsx`, `src/app/sizesQuery.ts`              | The list of sizes, and what it asks and saves                                                                    |
| `src/app/SizeNames.tsx`                                       | The names of one size in each language, folded away                                                              |
| `src/app/ContentPage.tsx`                                     | Content: the ways to the bar, the categories, the collections and the size guides                                |
| `src/app/BarPage.tsx`, `src/app/barQuery.ts`                  | The bar on top of the shop, and what this page asks and saves                                                    |
| `src/app/CategoriesPage.tsx`, `src/app/CategoryPage.tsx`      | The tree of the categories; one category, and a new one                                                          |
| `src/app/categoriesQuery.ts`                                  | What these pages and a product ask of the categories, and save                                                   |
| `src/app/CollectionsPage.tsx`, `src/app/CollectionPage.tsx`   | The list of the collections; one collection, and a new one                                                       |
| `src/app/collectionsQuery.ts`                                 | What these pages and a product ask of the collections, and save                                                  |
| `src/app/SizeGuidesPage.tsx`, `src/app/SizeGuidePage.tsx`     | The list of the size guides; one guide, and a new one                                                            |
| `src/app/sizeGuidesQuery.ts`                                  | What these pages and a product ask of the size guides, and save                                                  |
| `src/app/SizeGuideFields.tsx`, `src/app/SizeGuideNumbers.tsx` | The names, the measures and the sizes of a guide; its table of numbers                                           |
| `src/app/CategoryPath.tsx`, `src/app/categoryPaths.ts`        | A category with those above it, "Women › Dresses": on the page, and as text                                      |
| `src/app/FormPage.tsx`, `src/app/Form.tsx`                    | The page around every form, and the form itself                                                                  |
| `src/app/BackLink.tsx`                                        | The way back above the title                                                                                     |
| `src/app/SaveBar.tsx`                                         | The end of every form: how the save went, and the buttons                                                        |
| `src/app/LeaveQuestion.tsx`                                   | The question of every form before typed work is lost                                                             |
| `src/lib/api.ts`                                              | The one connection to the API                                                                                    |
| `src/lib/wrongFields.ts`                                      | Which values the API refused, and why; whether it knows the id, or an e-mail address                             |
| `src/lib/price.ts`                                            | The one place that turns a price into text, and reads the one that staff type                                    |
| `src/lib/centimetres.ts`                                      | The same for a measure: whole millimetres, shown and typed as centimetres                                        |
| `src/lib/pieces.ts`                                           | The same for a number of pieces                                                                                  |
| `src/lib/wholeNumber.ts`                                      | Reads a whole number that staff type                                                                             |
| `src/lib/phone.ts`                                            | What a phone calls when somebody presses the number of a buyer                                                   |
| `src/routes/`                                                 | One file per page                                                                                                |
| `src/routeTree.gen.ts`                                        | Written by the router's plugin. Never edited by hand                                                             |

**An address begins with the shop:** `/ziwi/orders`. At `/` stands the list of all shops. `Start.tsx` asks for it first: a
word that is no shop, also one in capitals, gets "Page not found". Then the shop is the `basepath` of the router, so routes
and links do not name it. `src/lib/shop.ts` alone holds it: each question takes it from `shopHere()`, and one without it
fails the type check. No cookie and no `localStorage` has it. A plain link leads to another shop and loads the page anew, so
nothing of the first is left. For typed work and a file on its way, the browser asks before.

**A newly ticked size begins with the prices of the nearest size** of the whole product, as they stand in the list of sizes:
in each currency with the price of the nearest one that has it. Of two that are as near, the one of the same colour comes
first, then the smaller one. So a product that costs the same everywhere needs its prices typed once: for its first size,
before the others are ticked.

**Settings has a form for each country,** and a save touches that country alone. What is typed for another one stays. The
sentences of each form name its country. Whoever opens the new version gets it once it is there: what was typed stays until
then, and also when it does not come. An amount may be 0 there, other than a price: `CostField.tsx` says beside it what 0 does.
With 0 in "free from" every delivery is free. When the delivery costs something, a line says so at once and refuses nothing.
"Never free" is a box of its own and no amount: while it is ticked the amount is empty and cannot be typed, and the one from
before comes back with the next click. Before the first save nothing is ticked: whoever chooses neither is told that a value is
missing. What is no amount goes out as -1, never as 0. Whether one can buy in a country, the API alone says (`noCheckout`).

**How Home asks whether the API runs:** when somebody opens Home, comes back to its tab or presses "Try again", `ApiStatus.tsx` calls
`healthLive()` of the contract client, which sends `GET /api/health/live`. After five seconds without an answer it gives up, and
it does not try again by itself. The panel then says "Running" with the version, or "Not reachable" with the button.

## What others may use

- `./dist/`: the built files. The browser tests of the shop front open them.

**A server for them** has them at its root, where every page asks for `/assets/…`. An address that is no file, such as
`/ziwi/orders/…`, gets `index.html`. A missing file in `/assets/` gets 404, so no shop may be called `assets`.

## Rules for this part

- **It has no sign-in until plan 07. It is never put online before that.**
- Every text is in `src/messages/` in three languages: [the rules](../../docs/conventions/languages.md).
- Plain look: white on light grey. Colour is only for states, and never the only sign of one.
- Every call to the API passes `client: api` from `src/lib/api.ts`.
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/admin run test`

The seven files `src/app/*.database.test.tsx`, and `D7-order-list`, `D8-order-page`, `D9-notes`, `D14-customer`, `D17-home`
and `R9-two-tabs` in `src/acceptance/`, start the built API, each on a database of its own in the PostgreSQL of
`compose.yaml`.
Build the API first, and start the database (`docker compose up --detach --wait`). Without a database they do not run and
say so.

## What can fail

- **Home says "Not reachable"**: the API does not run, runs on another address (`VITE_API_URL`), or does not allow this one
  (`CORS_ORIGINS` of the API). When it is so from the start, no shop opens.
- **A page says that it, or its list, "could not be loaded"**: the same three, or the API has no database.
- **The file with all products opens in one column**: Excel goes by the region of the computer, the file by the language
  of the admin. Choose another language there and download it again: English writes `,` between the cells, the other two
  `;`.
- **A form says "It is not certain that this was saved"**: the API failed, or gave no answer in five seconds. Then it may
  still have saved. Saving again is safe: when the first try did arrive, the second one is refused. Only a new product,
  category, collection or size guide would then be there twice, so look in the list first. Pieces that came in or were
  damaged would be written twice as well: look in the history of the size first.
- **The list of orders says "It is not certain which of the chosen orders were changed"**, or the page of one that it is not
  certain whether this was done: the same. The list and the page are read again, so look there. Pressing once more is safe:
  what was done already is refused, with its reason.
- **A hidden product still opens in the shop**: a page that was kept shows it until a minute is over and somebody has opened
  that page once more, and a browser that had it for up to five minutes longer
  ([decision 0027](../../docs/adr/0027-how-long-a-shop-page-is-kept.md)).
- **A new page is not in the menu**: the menu is a list of its own, `src/app/menu.ts`.

## Author

[Mohamed Zhioua](https://www.mohamedzhioua.com), under the [MIT licence](../../LICENSE).
