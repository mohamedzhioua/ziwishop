# How the shop front is built

The shop front is the program that makes the pages of ZIWI for buyers. [ZIWI in four views](c4-model.md) shows where it
stands, [how the API is built](backend-design.md) where its facts come from, and [the look](../design/README.md) how it should
look. This page shows its inside: which addresses it has, how long it keeps a page, and what a buyer sees when something is
missing.

**Today** exists and works. **Step 2 to step 7** are planned ([the roadmap](../../work/ROADMAP.md)).

## 1. What it does and does not

- **It makes pages, on the server.** A page arrives finished, so slow phones and search engines have it at once.
- **It decides nothing.** The API says what a product costs and from which price on. The shop front turns the number into text, in
  one place: `src/lib/price.ts`.
- **It never opens the database** and holds no secret.
- **It takes no message.** It has no route that could be told that something changed. Two addresses are no pages: the list
  for search engines and, from step 2 on, `/api/shop/`, which is passed on to the API.

## 2. The addresses

The first word of every address is the language: `ar`, `fr` or `en`
([decision 0018](../adr/0018-three-languages.md)). `src/i18n/routing.ts` lists all of them, and the type check refuses a link to
an address that is not there.

| Address                               | What it shows                                                                            | How it is made                                     | Step  |
| ------------------------------------- | ---------------------------------------------------------------------------------------- | -------------------------------------------------- | ----- |
| `/`                                   | Nothing: it leads to the language of the browser                                         | on each visit                                      | today |
| `/<language>`                         | Home, with sample content                                                                | at the build, from step 2 on anew after 60 seconds | today |
| `/<language>/products/<address>`      | One product in one colour                                                                | at its first visit                                 | today |
| `/sitemap.xml`                        | The list of all pages, for search engines                                                | on each visit, never kept                          | today |
| any other                             | "Not found", in the language of the address                                              | on each visit                                      | today |
| `/<language>/categories/<address>`    | The products of a category and of those below it                                         | at its first visit                                 | 2     |
| `/<language>/new`                     | What was first shown in the last 30 days                                                 | at its first visit                                 | 2     |
| `/<language>/collections/<address>`   | A group of products, made by hand                                                        | at its first visit                                 | 2     |
| `/2`, `/3` behind each of these three | The next pages of the list. Page 1 has only the short address                            | at its first visit                                 | 2     |
| `/api/shop/…`                         | No page: the API answers. nginx passes it on, and `src/proxy.ts` where there is no nginx | on each visit                                      | 2     |
| The bag and the checkout              | What one buyer has chosen                                                                | in the browser, never kept                         | 3     |
| "Sale"                                | The products with a sale price                                                           | plan 06 says how                                   | 6     |

**A colour has its own address,** the same in all three languages, so a buyer can send exactly what they see. It is made
once from the names in the main language and does not follow a new name
([decision 0023](../adr/0023-texts-and-addresses-in-three-languages.md)). It can hold Arabic letters. The same holds for a
category and a collection (step 2).

## 3. From the question to the page

1. `src/proxy.ts` looks at the language. An address without one is led to the language of the browser.
2. Next.js looks whether it has kept the page.
3. If not, the page asks the API through `src/lib/api.ts`, with the address and the language. One question serves the page and
   its title.
4. The API answers with facts in that language. Where a text is missing it sends the one in the main language and names it, and
   the page marks this text with its own language, so that a screen reader says it right.
5. The page is sent and kept.

**The pictures of a product** (step 2) come from the API, at `/api/shop/pictures/` of the shop's own address, in four
widths. The page names all four, and the browser takes the one that fits. Next.js makes no sizes
([decision 0028](../adr/0028-where-pictures-live.md)).

## 4. How long a page is kept

[Decision 0027](../adr/0027-how-long-a-shop-page-is-kept.md) has the reasons. In short:

- **60 seconds.** Then the next visitor still gets the old page, and with that visit the new one is made. While the API is down
  the old one stays.
- **"Not found" is kept in the same way.** Somebody who looks at an address before its product is shown has to wait a minute and
  open it again until the new page is made.
- **The build asks for nothing.** It needs no API and no database, and a product that is added later needs no new build.
- **From step 2 on the home page and the lists are kept for 60 seconds too.** The build makes the home page without its
  menu, and a visit brings it. So after a release somebody opens the three home pages once
  ([decision 0030](../adr/0030-lists-menu-and-bar.md)).
- **A browser keeps a page too,** one that it opened or loaded ahead, for up to five minutes more. A page that is loaded
  again comes from the server.
- **Money that is paid never comes from a kept page.** The bag and the checkout ask the API each time (step 3).

## 5. When something is missing

| What happened                            | What the buyer sees                                   | Status | Kept |
| ---------------------------------------- | ----------------------------------------------------- | ------ | ---- |
| No product in the shop has this address  | "Not found", with a link home                         | 404    | yes  |
| The API is down, the page was kept       | The page                                              | 200    | yes  |
| The API is down, the page was never made | That it does not open now, with a button to try again | 500    | no   |
| The API needs more than 3 seconds        | The same as when it is down                           | 500    | no   |

- An error is never caught inside a page: the page would answer 200 and be kept as if it were good.
- **The frame around the page may catch one** (step 2). Without an API it leaves out the menu and the bar, so that "not
  found" and "does not open now" keep their frame. The home page asks for its menu itself as well and catches nothing: so
  it never loses a menu that it had (0030).
- The page asks the API before it sends its first part, and nothing above it shows a waiting sign. Otherwise it could not
  answer 404 any more.
- Both messages are drawn by a script. Without one, the buyer sees an empty page. The status is right all the same.

## 6. Not known yet

| Not known yet                            | Built meanwhile                    | Settled by          |
| ---------------------------------------- | ---------------------------------- | ------------------- |
| How a list with filters is kept          | Lists without filters (step 2)     | Plan 06             |
| Who limits how often one visitor may ask | Nobody, and the shop is not online | Plan 07, with nginx |
