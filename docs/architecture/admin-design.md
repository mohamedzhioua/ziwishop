# How the admin is built

The admin is the set of pages where staff run the shop ZIWI. [ZIWI in four views](c4-model.md) shows where it stands, and
[how the API is built](backend-design.md) where its facts come from. This page shows its inside: how a page gets what it shows,
and the one form that every list and every page of a single thing has.

**Today** exists and works. **Step 3 to step 7** are planned ([the roadmap](../../work/ROADMAP.md)).

## 1. What it does and does not

- **It is a set of plain files.** A browser runs them. No program of its own runs on a server.
- **It decides nothing.** The API holds every rule and judges every value that comes in. The admin shows and asks.
- **It has no sign-in before step 7,** so until then it runs on one machine and is never online. Even then a check in the browser
  protects nothing: only the API does.
- **It does not use the look of the shop.** It is white on light grey, and colour is kept for states
  ([the look](../design/README.md)).

## 2. The pages

`src/app/menu.ts` lists the eight entries of the menu, and `src/routes/` has one file for each page.

| Page                                       | What it shows                                                                                                                                                                                                                                                                                                                                                                   | Step     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Home                                       | Whether the API runs. Later the work to do and four numbers                                                                                                                                                                                                                                                                                                                     | today    |
| Products                                   | Every product with its colours, sizes, codes, the prices in each currency, and whether it is in the shop. A button downloads all of them as a file                                                                                                                                                                                                                              | today    |
| One product, and a new one                 | Reached from Products: its name and its description in three languages; once it is saved, its categories, its collections, and its colours in their order, with size, code, a price in each currency and model; its size guide, fit, fabric, care and origin, whether it is in the shop, how many pieces there are of each size, its low level, and the pictures of each colour | today    |
| Sizes                                      | Reached from Products: the sizes that all products share, in their order, and what each is called in a language                                                                                                                                                                                                                                                                 | today    |
| Low stock                                  | Reached from Products: the sizes with fewer free pieces than their low level, the sold-out ones first                                                                                                                                                                                                                                                                           | today    |
| Import                                     | Reached from Products: brings the changed file with all products back in. It says first what would change, or which row is wrong                                                                                                                                                                                                                                                | today    |
| Categories, one category, and a new one    | Reached from Content: the tree with the order of each level; the name of one category in three languages, and the one it stands under                                                                                                                                                                                                                                           | today    |
| Collections, one collection, and a new one | Reached from Content: every collection in its order; the names of one in three languages, and its address in the shop                                                                                                                                                                                                                                                           | today    |
| Size guides, one guide, and a new one      | Reached from Content: every guide; the names of one in three languages, its measures in their order, its sizes, and a number in centimetres for each                                                                                                                                                                                                                            | today    |
| The bar on top                             | Reached from Content: a text for each country in each language, in one form with one save                                                                                                                                                                                                                                                                                       | today    |
| Settings                                   | For each country whether one can buy there and what is missing, its tax rate and its ways to pay, and the four values that staff type: the delivery, the amount from which it is free, the days and the fee of a return                                                                                                                                                         | today    |
| Orders                                     | Every order, in tabs with counts: all, to confirm (the oldest first, and how long each one waits), to send, cancelled. Several at once can be confirmed, marked as paid or cancelled. In step 3 also one order, and the customers                                                                                                                                               | today    |
| Content                                    | The ways to the bar on top, the categories, the collections and the size guides. Later the home page, menus, pages and looks                                                                                                                                                                                                                                                    | today, 6 |
| Discounts, reports                         | Codes and sale prices; what Reports shows is open                                                                                                                                                                                                                                                                                                                               | 6        |

A page that is not built yet stands in the menu and says in one sentence which step builds it. Content says that of the rest
of it. A page that is reached from another one, such as one product, has no entry in the menu.

## 3. From the question to the page

1. The address says everything about what is shown, also the number of the page of a list. So it can be sent to a colleague,
   and "back" works.
2. The route hands the page number on and judges nothing. **Only the API does.**
3. The route begins to ask before the page is drawn. A small file beside the page says what is asked and what is saved:
   `productsQuery.ts`, `productsFileQuery.ts`, `productsImportQuery.ts`, `productQuery.ts`, `picturesQuery.ts`,
   `categoriesQuery.ts`, `collectionsQuery.ts`, `barQuery.ts`, `sizeGuidesQuery.ts`, `sizesQuery.ts`, `factsQuery.ts`,
   `stockQuery.ts`, `lowStockQuery.ts`, `settingsQuery.ts`, `ordersQuery.ts`.
4. Every question and every save goes through the contract client and `src/lib/api.ts`. After five seconds without an answer
   it ends. A picture or a file with products on its way in gets sixty, the download of all products ten minutes.
5. TanStack Query keeps the answers. It alone decides how fresh one is, and asks again when somebody comes back to the page.
   After a save it keeps what the API answered, and forgets the list that names the same thing. So nobody sees an old name
   there.
6. The page turns facts into text: a name in the language of the reader, a price in `src/lib/price.ts`, pieces in
   `src/lib/pieces.ts`, a measure in `src/lib/centimetres.ts`. The same three files read what staff type. A moment is shown
   by the clock of the reader.

## 4. Every list has this form

`src/app/List.tsx` is what every list has: the status line, "Try again" and the links to the other pages. `ProductsPage.tsx`,
`LowStockPage.tsx` and `OrdersPage.tsx` put their own title and table around and into it.

| Part          | How                                                                                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title         | The word of the menu. A list that is reached from another page has a word of its own, and the way back above it                                                                         |
| Status line   | One line under the title says where the list stands, and a screen reader reads it out                                                                                                   |
| Table         | A real table with column heads. On a phone it is the same table: nothing is hidden and nothing scrolls sideways. An order stands on three lines there, as at Shopify                    |
| Pages         | 24 rows on a page: products, or sizes that are low. "Previous page" and "Next page" are links, and stand only where there is such a page                                                |
| Missing words | A name that is not there in the reader's language comes in the main language. Under a product stand the languages in which one of its texts is missing, under a colour "Not translated" |
| In the shop   | Beside the name one word: not shown yet, in the shop, hidden. A product in the shop of which buyers can see nothing says so. Under the code of a size "No longer sold"                  |
| Prices        | One cell holds the price in each currency: side by side, on a phone under each other. A missing one says so with its currency, "No price (GBP)"                                         |
| Missing sizes | A colour without a size keeps its row, which says "No sizes yet"                                                                                                                        |

**What the status line says:**

| What happens                            | The line says                                       | Below it                             |
| --------------------------------------- | --------------------------------------------------- | ------------------------------------ |
| It waits                                | Loading…                                            | The rows of the page before, if any  |
| It is there                             | Page 2 of 3                                         | The table and the links              |
| Nothing on this page                    | There are no products on this page.                 | Nothing                              |
| Nothing is low, on that list            | Nothing is low at the moment.                       | Nothing                              |
| No answer, or a fault of the API        | This list could not be loaded.                      | "Try again"                          |
| The API refuses a value, such as page 0 | The same, and the name of the value with the reason | Nothing: asking again would not help |
| A later refresh in the background fails | Nothing new                                         | What was loaded before stays         |

**The file with all products** has a button above the list, `src/app/ProductsFile.tsx`. The line under it says that the
file is being made, then its name with the day, such as `products-2026-12-28.csv`, or that nothing was downloaded. The
browser gets a whole file or none ([its columns](../reference/products-file.md)).

**The list of orders** has more, and asks the API again each minute. [What an order may become](bag-and-order.md) is there.

- **Tabs with counts** are links: tab, page, variant and number stand in the address. A field finds one order by its number.
- **Boxes, and what can be done.** `OrdersBar.tsx` stays in sight. It offers what the API allows for at least one of those
  chosen (`acts`), sends all, and names each that was refused, with its reason. That one stays chosen. What is chosen
  belongs to one page of one tab. A cancel asks first and wants a reason: nobody can take it back.
- **When no answer comes,** some may be done. The page names those it means, and shows the list of now.
- **Whoever leaves** before the answer is asked first.

## 5. Every page of one thing has this form

`src/app/FormPage.tsx` is the page around a form, and `src/app/Form.tsx` the form itself. Every page with a form uses both: a
product, the list of sizes, the tree of the categories, the collections, one category, one collection, one size guide,
the bar on top, and each country in Settings.
What follows comes from the admin systems we studied: [the research, part 13](../research/02-admin-and-operations.md).

- **Two columns.** On the main side what can be changed, beside it the state and a summary. On a phone one column, with the
  main side first. A product has both. A new one, the sizes, the categories, the collections, the size guides, the bar
  and Settings have only the first: there is nothing to put beside it.
- **A way back** above the title, to the page that this one is reached from: from a product to the list, from a category to
  the tree. Settings stands in the menu itself and has none. An address that names nothing says "Page not found".
- **A page with several parts has a file for each,** such as `ProductTexts.tsx`, `ProductCategories.tsx` and
  `ProductColours.tsx`. All of them change the same copy, and one save carries them. A page that needs several answers, such
  as a product, the list of sizes and the categories, waits for all of them.
- **A new product needs only its name,** and so does a new category, collection or size guide. The first save keeps it. Then
  its own page takes the place of the empty form, begins at the title and says what is missing. "Back" leads to the list, or
  to the tree.
- **A bar to save** appears as soon as something was changed, and stays in sight on a long page: `src/app/SaveBar.tsx`. One
  save carries the whole thing. Only what has a moment of its own is an action beside it: "Show in the shop" and "Hide", a
  change of stock, and a picture that comes or goes.
- **The page of a product** has more than one form, and fields for stock, prices and pictures:
  [the page of a product](admin-product-page.md) says how they work.
- **Settings has a form for each country,** and a save touches that country alone. An amount may be 0 there:
  [how it works](../../apps/admin/README.md).
- **What was typed** is a whole copy that begins with the first change. Until then the page shows what the API says. While it
  is being saved nothing can be changed. "Discard changes" throws the copy away and asks the API again, and the keyboard
  begins again at the title.
- **Before typed work is lost, the form asks:** `src/app/LeaveQuestion.tsx`. A link, the menu, "back" and "forward" wait for
  the answer. "Stay on this page" has the keyboard, Escape means the same, and then everything is as it was. At a new load,
  and when the tab is closed, the browser asks in its own words. Nobody is asked who loses nothing: after a save, after
  "Discard changes", when a text was taken away again, when the same price, measure or low level was typed again, at a link that opens a
  new tab.
- **Whoever leaves while a save is on its way** waits for its answer. Once it is kept they go on, also from a new product:
  its own page does not open then. When it is refused, or no answer comes, the form asks. Two forms of one page ask one
  after the other, each in its own words.
- **Texts stand under each other in the three languages,** the main one first. The name in that one must be there. Each field
  (`TextField.tsx`) has the language and the direction of its text, and a missing one is marked here and in the list.
- **Rows whose order staff choose,** such as sizes, colours, measures, collections and the categories of one level, have the
  buttons of `SortedRows.tsx`: one to move the row up, one to move it down, and one to take it away while it is not saved
  yet. The keyboard goes with the row that moves.
- **What few rows need is folded away,** such as the names of a size in each language: S, M and L have none. The closed line
  shows the names that are there, and opens by itself when one of them is refused (`SizeNames.tsx`).
- **A tree is a list inside a list,** so a screen reader says on which level a row stands. A category that is named by itself
  has those above it in front, "Women › Dresses": there may be Dresses under Girls as well.
- **What comes from a shared list,** such as the sizes, the categories and the collections, is ticked, in the order of that
  list. A category and a collection can be unticked again. A size that is saved cannot: it gets the mark "No longer sold"
  instead, and in a size guide its numbers are emptied. The way to the list opens a new tab, so nothing that was typed is
  lost, and what was added there is seen as soon as somebody comes back.
- **A text with a longest length that matters,** the bar on top, says how many characters are left, or how many are too many.
  The number comes from the API. Nothing is cut off while somebody types or pastes: the save refuses what is too long.
- **A measure is typed in centimetres** and read as [a price](admin-product-page.md) is, with one decimal at most. An empty field is allowed: nobody has
  measured it. So a text that is no number goes out as 0, which the API refuses, and is never lost as an empty field.
- **A table with a field in each cell,** as in a size guide, moves sideways by itself when it is wider than a phone. The page
  does not. The column and the row together are the name of each field.
- **A wrong value** is named at its own field, in words, and the keyboard goes to the first one. When it is there already, a
  screen reader does not read that field again, so the line of the bar says the reason too. What was typed stays.
- **When somebody else saved meanwhile,** the page says so, keeps what was typed and offers to open the new version
  ([decision 0029](../adr/0029-refusals-and-two-who-save.md)). "Show in the shop" does the same: the addresses that it makes
  last, so nobody makes them of names that they have not seen.
- **Nothing is deleted without a question.** Only a picture can be. What was added and not saved yet goes at once. A
  category, a collection and a size guide stay for good, and their pages say so.
- **A collection shows its address,** because no page of the shop leads to it before the home page does (step 6).
- **Plain parts of the browser:** field, choice, tick box, table and `<dialog>`. No ready parts and no package for forms.
- **An order** adds two things: one clear next action, and the history of what happened (D8).

**What the bar says:**

| What happens                     | The line says                                                                                                                         | Its buttons                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Something was changed            | Nothing                                                                                                                               | Save, Discard changes                    |
| The save is on its way           | Saving…                                                                                                                               | None                                     |
| It was saved                     | Saved.                                                                                                                                | None                                     |
| The API refuses a value          | Not saved. Correct the marked fields.                                                                                                 | Save, Discard changes                    |
| Somebody else saved meanwhile    | Not saved. This page was saved elsewhere meanwhile, perhaps in another tab. What you typed is still here.                             | Discard changes and open the new version |
| The same, for a count            | Not saved. Correct the marked fields.                                                                                                 | Save, Discard changes                    |
| It is being saved elsewhere now  | Not saved. This is being saved elsewhere at the moment, perhaps in another tab. What you typed is still here. Save again in a minute. | Save, Discard changes                    |
| No answer, or a fault of the API | It is not certain that this was saved. What you typed is still here. Save again.                                                      | Save, Discard changes                    |
| The same, for a new product      | It is not certain that this was saved. What you typed is still here. Look in the list before you save again.                          | Save, Discard changes                    |
| The same, for a change of stock  | It is not certain that this was saved. What you typed is still here. Look in the history of a size before you save again.             | Save, Discard changes                    |

## 6. When the API refuses a value

The API answers with the name of each wrong value and a code ([the codes](../reference/problem-codes.md)). The codes are a
closed list in the contract. `src/messages/` has words for each code in three languages, and the type check stops when a new
code has none. Where they do not say what to do, a field has a sentence of its own: for a price, a measure, a name, a count,
the code of a variant and the place of a category.

A value that is not well formed and a value that a rule refuses come in the same list of fields. So one small function reads
both: `src/lib/wrongFields.ts`. A list shows them in its status line, such as the number of the page in its address. A form
puts each reason beside the field that sent the value. There it stays when the row moves, and it goes when somebody changes
the value.

## 7. Not known yet

| Not known yet                  | Built meanwhile                       | Settled by                |
| ------------------------------ | ------------------------------------- | ------------------------- |
| Who may do what (question Q13) | No roles, and the admin is not online | The owner, before plan 07 |
