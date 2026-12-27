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

| Page                                   | What it shows                                                                                             | Step  |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- | ----- |
| Home                                   | Whether the API runs. Later the work to do and four numbers                                               | today |
| Products                               | Every product with its colours, sizes, codes and prices                                                   | today |
| One product                            | Its texts in three languages, colours, sizes, prices, pictures and stock, and "Show in the shop"          | 2     |
| Sizes, low stock, export and import    | Reached from Products: the shared sizes in their order; what has too few pieces; a file with all products | 2     |
| Orders, one order, customers, settings | What a purchase needs                                                                                     | 3     |
| Content                                | Categories, collections, size guides and the bar on top; later the home page, menus, pages and looks      | 2, 6  |
| Discounts, reports                     | Codes and sale prices; what Reports shows is open                                                         | 6     |

A page that is not built yet stands in the menu and says in one sentence which step builds it. A page that is reached from
another one, such as one product, has no entry in the menu.

## 3. From the question to the page

1. The address says everything about what is shown, also the number of the page of a list. So it can be sent to a colleague,
   and "back" works.
2. The route hands the page number on and judges nothing. **Only the API does.**
3. The route begins to ask before the page is drawn. A small file beside the page says what is asked: `productsQuery.ts`.
4. Every question goes through the contract client and `src/lib/api.ts`. After five seconds without an answer it ends. A
   picture and a file with products get sixty (step 2).
5. TanStack Query keeps the answers. It alone decides how fresh one is, and asks again when somebody comes back to the page.
6. The page turns facts into text: a price in `src/lib/price.ts`, a name in the language of the reader.

## 4. Every list has this form

`src/app/ProductsPage.tsx` is the first one. The next list takes the same form. What two lists share gets a file of its own when
the second one is built, not before.

| Part          | How                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| Title         | The word of the menu                                                                                            |
| Status line   | One line under the title says where the list stands, and a screen reader reads it out                           |
| Table         | A real table with column heads. On a phone it is the same table: nothing is hidden and nothing scrolls sideways |
| Pages         | 24 products on a page. "Previous page" and "Next page" are links, and stand only where there is such a page     |
| Missing words | A name that is not there in the reader's language comes in the main language, with "Not translated" under it    |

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

None is built yet. The first is the page of a product, in step 2. The form comes from the admin systems we studied:
[the research, part 13](../research/02-admin-and-operations.md).

- **Two columns.** On the main side what can be changed, beside it the state and a summary. On a phone one column, with the main
  side first.
- **A way back** to the list, above the title.
- **A bar to save** appears as soon as something was changed. One save carries the whole thing. Only what has a moment of
  its own is an action beside it: a picture, a change of stock, "Show in the shop".
- **Texts stand under each other in the three languages,** the main one first. That one must be there. Each field has the
  language and the direction of its text, and a missing one is marked here and in the list.
- **A wrong value** is named at its own field, in words. What was typed stays.
- **When somebody else saved meanwhile,** the page says so, keeps what was typed and offers to open the new version
  ([decision 0029](../adr/0029-refusals-and-two-who-save.md)).
- **Nothing is deleted without a question.** In step 2 only a picture can be.
- **Plain parts of the browser:** field, choice, tick box, table and `<dialog>`. No ready parts and no package for forms.
- **An order** adds two things: one clear next action, and the history of what happened (D8).

## 6. When the API refuses a value

The API answers with the name of each wrong value and a code ([the codes](../reference/problem-codes.md)). The codes are a closed
list in the contract. `src/messages/` has words for each code in three languages, and the type check stops when a new code has
none.

Today one value can be wrong: the number of the page in the address of a list. The forms of step 2 use the same words. A
rule that says no answers with `/problems/refused` and the same list of fields, so one small function serves both.

## 7. Not known yet

| Not known yet                  | Built meanwhile                       | Settled by                |
| ------------------------------ | ------------------------------------- | ------------------------- |
| Who may do what (question Q13) | No roles, and the admin is not online | The owner, before plan 07 |
