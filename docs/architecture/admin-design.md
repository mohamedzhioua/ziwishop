# How the admin is built

The admin is the set of pages where staff run the shop ZIWI. [ZIWI in four views](c4-model.md) shows where it stands, and
[how the API is built](backend-design.md) where its facts come from. This page shows its inside: how a page gets what it shows,
and the one form that every list and every page of a single thing has.

**Today** exists and works. **Step 2 to step 7** are planned ([the roadmap](../../work/ROADMAP.md)).

## 1. What it does and does not

- **It is a set of plain files.** A browser runs them. No program of its own runs on a server.
- **It decides nothing.** The API holds every rule and judges every value that comes in. The admin shows and asks.
- **It has no sign-in before step 7,** so until then it runs on one machine and is never online. Even then a check in the browser
  protects nothing: only the API does.
- **It does not use the look of the shop.** It is white on light grey, and colour is kept for states
  ([the look](../design/README.md)).

## 2. The pages

`src/app/menu.ts` lists the eight entries of the menu, and `src/routes/` has one file for each page.

| Page                                    | What it shows                                                                                                                                                                                                                                                                                                                                    | Step        |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------- |
| Home                                    | Whether the API runs. Later the work to do and four numbers                                                                                                                                                                                                                                                                                      | today       |
| Products                                | Every product with its colours, sizes, codes, the prices in each currency, and whether it is in the shop                                                                                                                                                                                                                                         | today       |
| One product, and a new one              | Reached from Products: its name and its description in three languages; once it is saved, its categories, and its colours in their order, with size, code, a price in each currency and model; its size guide, fit, fabric, care and origin, whether it is in the shop, and how many pieces there are of each size. From step 2 on also pictures | today, 2    |
| Sizes                                   | Reached from Products: the sizes that all products share, in their order, and what each is called in a language                                                                                                                                                                                                                                  | today       |
| Low stock, export and import            | Reached from Products: what has too few pieces; a file with all products                                                                                                                                                                                                                                                                         | 2           |
| Categories, one category, and a new one | Reached from Content: the tree with the order of each level; the name of one category in three languages, and the one it stands under                                                                                                                                                                                                            | today       |
| Size guides, one guide, and a new one   | Reached from Content: every guide; the names of one in three languages, its measures in their order, its sizes, and a number in centimetres for each                                                                                                                                                                                             | today       |
| Orders, one order, customers, settings  | What a purchase needs                                                                                                                                                                                                                                                                                                                            | 3           |
| Content                                 | The ways to the categories and to the size guides. Later collections and the bar on top, then the home page, menus, pages and looks                                                                                                                                                                                                              | today, 2, 6 |
| Discounts, reports                      | Codes and sale prices; what Reports shows is open                                                                                                                                                                                                                                                                                                | 6           |

A page that is not built yet stands in the menu and says in one sentence which step builds it. Content says that of the rest
of it. A page that is reached from another one, such as one product, has no entry in the menu.

## 3. From the question to the page

1. The address says everything about what is shown, also the number of the page of a list. So it can be sent to a colleague,
   and "back" works.
2. The route hands the page number on and judges nothing. **Only the API does.**
3. The route begins to ask before the page is drawn. A small file beside the page says what is asked and what is saved:
   `productsQuery.ts`, `productQuery.ts`, `categoriesQuery.ts`, `sizeGuidesQuery.ts`, `sizesQuery.ts`, `factsQuery.ts`,
   `stockQuery.ts`.
4. Every question and every save goes through the contract client and `src/lib/api.ts`. After five seconds without an answer
   it ends. A picture and a file with products get sixty (step 2).
5. TanStack Query keeps the answers. It alone decides how fresh one is, and asks again when somebody comes back to the page.
   After a save it keeps what the API answered, and forgets the list that names the same thing. So nobody sees an old name
   there.
6. The page turns facts into text: a name in the language of the reader, a price in `src/lib/price.ts`, pieces in
   `src/lib/pieces.ts`, a measure in `src/lib/centimetres.ts`. The same three files read what staff type. A moment is shown
   by the clock of the reader.

## 4. Every list has this form

`src/app/ProductsPage.tsx` is the first one. The next list takes the same form. What two lists share gets a file of its own when
the second one is built, not before.

| Part          | How                                                                                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Title         | The word of the menu                                                                                                                                                                    |
| Status line   | One line under the title says where the list stands, and a screen reader reads it out                                                                                                   |
| Table         | A real table with column heads. On a phone it is the same table: nothing is hidden and nothing scrolls sideways                                                                         |
| Pages         | 24 products on a page. "Previous page" and "Next page" are links, and stand only where there is such a page                                                                             |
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
| No answer, or a fault of the API        | This list could not be loaded.                      | "Try again"                          |
| The API refuses a value, such as page 0 | The same, and the name of the value with the reason | Nothing: asking again would not help |
| A later refresh in the background fails | Nothing new                                         | What was loaded before stays         |

Tabs with counts, filters and actions on many rows come with the list of orders (step 3).

## 5. Every page of one thing has this form

`src/app/FormPage.tsx` is the page around a form, and `src/app/Form.tsx` the form itself. Every page with a form uses both:
a product, the list of sizes, the tree of the categories, one category and one size guide. What follows comes from the admin
systems we studied: [the research, part 13](../research/02-admin-and-operations.md).

- **Two columns.** On the main side what can be changed, beside it the state and a summary. On a phone one column, with the
  main side first. A product has both. A new one, the sizes, the categories and the size guides have only the first: there
  is nothing to put beside it.
- **A way back** above the title, to the page that this one is reached from: from a product to the list, from a category to
  the tree. An address that names nothing says "Page not found".
- **A page with several parts has a file for each,** such as `ProductTexts.tsx`, `ProductCategories.tsx` and
  `ProductColours.tsx`. All of them change the same copy, and one save carries them. A page that needs several answers, such
  as a product, the list of sizes and the categories, waits for all of them.
- **A new product needs only its name,** and so does a new category or size guide. The first save keeps it. Then its own
  page takes the place of the empty form, begins at the title and says what is missing. "Back" leads to the list, or to the
  tree.
- **A bar to save** appears as soon as something was changed, and stays in sight on a long page: `src/app/SaveBar.tsx`. One
  save carries the whole thing. Only what has a moment of its own is an action beside it: "Show in the shop" and "Hide", a
  change of stock, and from step 2 on a picture.
- **An action where something is typed is a form of its own** under the first one, with its own bar and its own answer:
  `ProductStock.tsx`. It leaves alone what is typed in the first form, and "Discard changes" of the one keeps what stands in
  the other. What a page sends goes out one after the other. A link at the top leads to it, because on a phone the first
  form is long.
- **A change of stock** begins with what happened: received, damaged or counted. Then each size of each colour has a field,
  also one that is no longer sold. It says so, and its pieces are still there. One save writes all the numbers that were
  typed. So a delivery in five sizes is one reason and five numbers. A count is compared with the number that stood there
  when it was typed. When that one has changed, its field says the new number, the others stay, and a second save counts
  against it.
- **What happened to one size** opens in a window over the page, ten lines at a time: when, what, the change, the pieces after.
- **What was typed** is a whole copy that begins with the first change. Until then the page shows what the API says. While it
  is being saved nothing can be changed. "Discard changes" throws the copy away and asks the API again, and the keyboard
  begins again at the title.
- **Before typed work is lost, the form asks:** `src/app/LeaveQuestion.tsx`. A link, the menu, "back" and "forward" wait for
  the answer. "Stay on this page" has the keyboard, Escape means the same, and then everything is as it was. At a new load,
  and when the tab is closed, the browser asks in its own words. Nobody is asked who loses nothing: after a save, after
  "Discard changes", when a text was taken away again, when the same price or measure was typed again, at a link that opens a
  new tab.
- **Whoever leaves while a save is on its way** waits for its answer. Once it is kept they go on, also from a new product:
  its own page does not open then. When it is refused, or no answer comes, the form asks. Two forms of one page ask one
  after the other, each in its own words.
- **Texts stand under each other in the three languages,** the main one first. The name in that one must be there. Each field
  (`TextField.tsx`) has the language and the direction of its text, and a missing one is marked here and in the list.
- **Rows whose order staff choose,** such as sizes, colours, measures and the categories of one level, have the buttons of
  `SortedRows.tsx`: one to move the row up, one to move it down, and one to take it away while it is not saved yet. The
  keyboard goes with the row that moves.
- **What few rows need is folded away,** such as the names of a size in each language: S, M and L have none. The closed line
  shows the names that are there, and opens by itself when one of them is refused (`SizeNames.tsx`).
- **A tree is a list inside a list,** so a screen reader says on which level a row stands. A category that is named by itself
  has those above it in front, "Women › Dresses": there may be Dresses under Girls as well.
- **What comes from a shared list,** such as the sizes and the categories, is ticked, in the order of that list. A category
  can be unticked again. A size that is saved cannot: it gets the mark "No longer sold" instead, and in a size guide its
  numbers are emptied. The way to the list opens a new tab, so nothing that was typed is lost, and what was added there is
  seen as soon as somebody comes back.
- **On the page of a product** the categories that it is in stand above the tree. In the tree each person is a fold, so 40
  categories do not fill a phone. One that is not there any more stands apart with its reason until it is unticked.
- **A price in each currency** has a column of its own, with the currency in its head. Where there is no room, as on a phone,
  a size takes two lines: its code, then its prices, each under its currency. A size that somebody ticks begins with the
  prices of the nearest one ([the rule](../../apps/admin/README.md)). They are seen before anything is saved, and whoever
  leaves then is asked, as after every change.
- **A price is a text until it is read:** digits, then a comma or a point and at most the decimals of the currency. So
  `59.500` is 59 dinars and 500 millimes, and in euros it is no price. The digits from ٠ to ٩ and the sign ٫ of an Arabic
  keyboard count as well. Nothing is rounded. A text that is no price stays in its field and goes out as "no price", so the
  API names it with every other value that is not well formed. The smallest price is one coin: the API refuses 0, and the
  field says so. A code that is taken comes in the answer after that.
- **A price that can be meant in two ways** is said in words while somebody types: under `1,250` in dinars stands how it was
  read, 1 dinar 250 millimes, and what to type for 1250. That is a hint. It refuses nothing, and a price that comes from the
  store has none.
- **A measure is typed in centimetres** and read as a price is, with one decimal at most. An empty field is allowed: nobody has
  measured it. So a text that is no number goes out as 0, which the API refuses, and is never lost as an empty field.
- **A table with a field in each cell,** as in a size guide, moves sideways by itself when it is wider than a phone. The page
  does not. The column and the row together are the name of each field.
- **A wrong value** is named at its own field, in words, and the keyboard goes to the first one. When it is there already, a
  screen reader does not read that field again, so the line of the bar says the reason too. What was typed stays.
- **When somebody else saved meanwhile,** the page says so, keeps what was typed and offers to open the new version
  ([decision 0029](../adr/0029-refusals-and-two-who-save.md)). "Show in the shop" does the same: the addresses that it makes
  last, so nobody makes them of names that they have not seen.
- **Nothing is deleted without a question.** In step 2 only a picture can be. What was added and not saved yet goes at once.
  A category and a size guide stay for good, and their pages say so.
- **Plain parts of the browser:** field, choice, tick box, table and `<dialog>`. No ready parts and no package for forms.
- **An order** adds two things: one clear next action, and the history of what happened (D8).

**What the bar says:**

| What happens                     | The line says                                                                                                             | Its buttons                              |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Something was changed            | Nothing                                                                                                                   | Save, Discard changes                    |
| The save is on its way           | Saving…                                                                                                                   | None                                     |
| It was saved                     | Saved.                                                                                                                    | None                                     |
| The API refuses a value          | Not saved. Correct the marked fields.                                                                                     | Save, Discard changes                    |
| Somebody else saved meanwhile    | Not saved. This page was saved elsewhere meanwhile, perhaps in another tab. What you typed is still here.                 | Discard changes and open the new version |
| The same, for a count            | Not saved. Correct the marked fields.                                                                                     | Save, Discard changes                    |
| No answer, or a fault of the API | It is not certain that this was saved. What you typed is still here. Save again.                                          | Save, Discard changes                    |
| The same, for a new product      | It is not certain that this was saved. What you typed is still here. Look in the list before you save again.              | Save, Discard changes                    |
| The same, for a change of stock  | It is not certain that this was saved. What you typed is still here. Look in the history of a size before you save again. | Save, Discard changes                    |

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
