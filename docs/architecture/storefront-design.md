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
- **It takes no message.** It has no route that could be told that something changed. The one address that is no page is the
  list for search engines.

## 2. The addresses

The first word of every address is the language: `ar`, `fr` or `en`
([decision 0018](../adr/0018-three-languages.md)). `src/i18n/routing.ts` lists all of them, and the type check refuses a link to
an address that is not there.

| Address                          | What it shows                                    | How it is made             | Step  |
| -------------------------------- | ------------------------------------------------ | -------------------------- | ----- |
| `/`                              | Nothing: it leads to the language of the browser | on each visit              | today |
| `/<language>`                    | Home, with sample content                        | at the build               | today |
| `/<language>/products/<address>` | One product in one colour                        | at its first visit         | today |
| `/sitemap.xml`                   | The list of all pages, for search engines        | on each visit, never kept  | today |
| any other                        | "Not found", in the language of the address      | on each visit              | today |
| Lists of products                | Categories, "New", "Sale"                        | plan 02 says how           | 2     |
| The bag and the checkout         | What one buyer has chosen                        | in the browser, never kept | 3     |

**A colour has its own address,** the same in all three languages, so a buyer can send exactly what they see. It is made once from
the names in the main language and does not follow a new name
([decision 0023](../adr/0023-texts-and-addresses-in-three-languages.md)). It can hold Arabic letters.

## 3. From the question to the page

1. `src/proxy.ts` looks at the language. An address without one is led to the language of the browser.
2. Next.js looks whether it has kept the page.
3. If not, the page asks the API through `src/lib/api.ts`, with the address and the language. One question serves the page and
   its title.
4. The API answers with facts in that language. Where a text is missing it sends the one in the main language and names it, and
   the page marks this text with its own language, so that a screen reader says it right.
5. The page is sent and kept.

## 4. How long a page is kept

[Decision 0027](../adr/0027-how-long-a-shop-page-is-kept.md) has the reasons. In short:

- **60 seconds.** Then the next visitor still gets the old page, and with that visit the new one is made. While the API is down
  the old one stays.
- **"Not found" is kept in the same way.** Somebody who looks at an address before its product is shown has to wait a minute and
  open it again until the new page is made.
- **The build asks for nothing.** It needs no API and no database, and a product that is added later needs no new build.
- **Money that is paid never comes from a kept page.** The bag and the checkout ask the API each time (step 3).

## 5. When something is missing

| What happened                            | What the buyer sees                                   | Status | Kept |
| ---------------------------------------- | ----------------------------------------------------- | ------ | ---- |
| No product has this address              | "Not found", with a link home                         | 404    | yes  |
| The API is down, the page was kept       | The page                                              | 200    | yes  |
| The API is down, the page was never made | That it does not open now, with a button to try again | 500    | no   |
| The API needs more than 3 seconds        | The same as when it is down                           | 500    | no   |

- An error is never caught inside a page: the page would answer 200 and be kept as if it were good.
- The page asks the API before it sends its first part, and nothing above it shows a waiting sign. Otherwise it could not
  answer 404 any more.
- Both messages are drawn by a script. Without one, the buyer sees an empty page. The status is right all the same.

## 6. Not known yet

| Not known yet                            | Built meanwhile                                  | Settled by          |
| ---------------------------------------- | ------------------------------------------------ | ------------------- |
| Where pictures come from                 | One sample photograph, the same for every colour | Plan 02, slice 2    |
| How a list with filters is kept          | No lists yet                                     | Plan 02 and plan 06 |
| Who limits how often one visitor may ask | Nobody, and the shop is not online               | Plan 07, with nginx |
