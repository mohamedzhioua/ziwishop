# How the shop front is built

The shop front is the program that makes the pages of ZIWI for buyers. [ZIWI in four views](c4-model.md) shows where it
stands, [how the API is built](backend-design.md) where its facts come from, and [the look](../design/README.md) how it should
look. This page shows its inside: which addresses it has, how long it keeps a page, and what a buyer sees when something is
missing.

**Today** exists and works. **Step 3 to step 7** are planned ([the roadmap](../../work/ROADMAP.md)).

## 1. What it does and does not

- **It makes pages, on the server.** A page arrives finished, so slow phones and search engines have it at once.
- **It decides nothing.** The API says what a product costs and from which price on. The shop front turns the number into text, in
  one place: `src/lib/price.ts`.
- **It never opens the database** and holds no secret.
- **It takes one message:** a click on a country, so that this shop leads there from then on. It has no route that could be told
  that something changed. Two are no pages: the lists for search engines, and `/api/shop/`, which is passed on to the API.

## 2. The addresses

Every address begins with the shop ([0037](../adr/0037-many-shops-in-one-database.md)), then the country, which has all three
languages ([0032](../adr/0032-countries-chosen-first.md)): `/ziwi/tn/ar`. `src/i18n/routing.ts` lists every page. The type check
refuses a link to an address that is not there, or without its shop. In the table, `…` is a shop, a country and a language. Only
`getPathname` makes a path, and only `wholeAddress` puts the domain in front.

| Address                          | What it shows                                                                                | How it is made                                       | Step  |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----- |
| `/`, and `/ziwi`                 | The first shop (`FIRST_SHOP`), and the question: which country, in which language            | on each visit, never kept                            | today |
| `…`                              | Home, with sample content                                                                    | at its first visit, and anew at one after 60 seconds | today |
| `…/products/<address>`           | One product in one colour: its sizes, their prices there, delivery and return, and its facts | at its first visit                                   | today |
| `…/categories/<address>`         | The products of a category and of those below it, with the way to it and its smaller groups  | at its first visit                                   | today |
| `…/new`                          | What was first shown in the last 30 days                                                     | at its first visit                                   | today |
| `…/collections/<address>`        | A group of products, made by hand                                                            | at its first visit                                   | today |
| `/2`, `/3` behind the three      | The next pages of the list. Page 1 has only the short address                                | at its first visit                                   | today |
| `/ziwi/sitemap.xml`              | For search engines: where the nine lists of pages of this shop are                           | on each visit, never kept                            | today |
| `…/sitemap.xml`                  | All pages of one country in one language                                                     | on each visit, never kept                            | today |
| any other                        | "Not found", in the language of the address, or in all three when it has none                | on each visit                                        | today |
| `/api/shop/…`                    | No page: the API answers. nginx passes it on, and `src/proxy.ts` where there is no nginx     | on each visit                                        | today |
| `…/bag`, `…/checkout`, `…/order` | What one buyer has chosen, where they order it, and where they follow an order               | on each visit, its content in the browser            | today |
| "Sale"                           | The products with a sale price                                                               | plan 06 says how                                     | 6     |

**A colour has its own address,** the same in every country and language, so a buyer can send exactly what they see. It is
made once from the names in the main language and does not follow a new name
([decision 0023](../adr/0023-texts-and-addresses-in-three-languages.md)). It can hold Arabic letters. The same holds for a
category and for a collection. The two may have one address: the part before it differs.

**The address of a shop alone is one page for everybody,** with nine plain links. The footer of every other page has the same
nine, to that page in each country and language. A click on one is kept for a year, for this shop alone (`Path=/<shop>`). The
browser tells `src/proxy.ts`, and that writes the cookie: Safari deletes one that a script wrote after seven days without a visit
([WebKit](https://webkit.org/tracking-prevention/), read on 2026-12-28). From then on the shop leads to that country. No other
page reads the cookie, so a link shows everybody the same. Without a script the links work, and nothing is kept.

**An address that is not quite right:**

| Asked for                           | What happens                                                                         |
| ----------------------------------- | ------------------------------------------------------------------------------------ |
| `/ziwi/fr`, `/ziwi/gb/de`           | A country without one of its languages gets its own: `/ziwi/fr/fr`, `/ziwi/gb/en/de` |
| `/ZIWI/FR/fr`, `/ziwi/fr/fr/`       | It is led to `/ziwi/fr/fr`                                                           |
| `/ziwi/en/products/x`, `/ziwi/none` | No country: 404, in all three languages, with the nine links of the shop             |
| `/nobody`, `/tn/ar`                 | No such shop: 404, in all three languages. It names no shop and has no link          |

**The menu** stands on every page of a country: New, then the categories at the top. One that has smaller ones opens and
shows them, with "See all" in front, and any other is a link. An entry stands there only when it leads to a product that the
country sells. The question for the country has no menu, because it has no country.

**The bar on top** says what staff wrote for that country, in the reader's language. An empty text falls back to the one in
the main language, as every text does: the promise holds for the whole country, so in another language it is better than
none. A text of another country never stands in. When both are empty there is no bar. It comes with the page, so nothing
moves when the page is drawn. [Content](../../apps/api/src/modules/content/README.md) has the rules.

**The page of a list** (`src/components/product-list.tsx` has the cards, `page-links.tsx` the way to the other pages) shows
24 products. `/1`, `/0`, `/02` and a page after the last one are "not found". The nine links in the footer lead to the first
page: a list can have fewer pages in another country. A card is one link, to the first colour of a product, with its first
picture. It counts the colours when there are more, and has one label or none: "Sold out", or else "New". The API says which,
and a screen reader says it after the name. Beside the link stand the sizes of that colour: one tap puts one into the bag.

**New** is what was first shown in the last 30 days, the newest first. When nothing is new, it says so and leads home.

**A category or a collection without a product in this country** opens, says that nothing is here yet, and leads to New, or
home when New is empty too. It answers 200, not 404: tomorrow it may have something. So do the shops that run on Shopify
([its own theme](https://github.com/Shopify/dawn/blob/main/sections/main-collection-product-grid.liquid), read on
2026-12-28). But Google takes an empty page that answers 200 for a mistake. So the page asks search engines not to keep it
(`noindex`), it is in no list for them, and the category above does not lead to it. The same holds for New.

**No page leads to a collection yet.** The home page will (step 6). Until then it is found through search engines, and
through its address, which its page in the admin shows.

**The lists for search engines** of a shop are nine, one for each country and language, and its `sitemap.xml` names them.
Each stands in front of its own pages: Google believes a list only about what lies below it
([Google](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), read on 2026-12-28). `/ziwi`
stands in the first one all the same: each home page names it as well. Each asks the API one question,
`/api/shop/<shop>/addresses`: it gives the countries of each colour, and the pages that New, each category and each
collection have in each country. A page names itself in every country and language that has it (`hreflang`), and only there.
One file may have 50,000 addresses and 50 MB, and all pages in one came too near to that. With 2,000 products in two colours
and 75 categories they are 38,548 addresses and 44 MB, and 4,283 and 4.9 MB in one of the nine (on 2026-12-28).

## 3. From the question to the page

1. `src/proxy.ts` asks the API whether there is such a shop, once a minute for each that is there. One that is not there is asked
   for each time, so a new one opens at once. It puts an address right that lacks a country's language, and leads to the page.
2. Next.js looks whether it has kept the page, under `[shop]/[locale]`: so each shop has pages of its own.
3. If not, the page asks the API through `src/lib/api.ts`, for its shop, with the country and the language. One question
   serves the page and its title, and a second one, `/api/shop/<shop>/frame`, the bar and the menu around it. The home page
   asks only that one.
4. The API answers with the prices of that country and facts in that language. Where a text is missing it sends the one in
   the main language and names it, and the page marks this text with its own language, so that a screen reader says it right.
5. The page is sent and kept.

**Next.js never starts with `--hostname 127.0.0.1`.** The proxy then takes our own pages for those of another server, asks
itself in a circle, and every page of a country answers 500 (version 16.5.3, seen on 2026-12-27). `localhost` works, and so
do `0.0.0.0` and no name at all.

**The size guide of a product** is a part of its page, folded under one line. The browser itself opens it, so it works
without a script and also in a page that was kept. It has the sizes that this country can buy, in centimetres, and says that
they measure the garment. A table that is wider than a phone moves sideways by itself, and the page stays.

**The pictures of a product** come from the API, at `/api/shop/<shop>/pictures/` of the shop's own address, in four widths.
The page names all four, and the browser takes the one that fits: a phone 390 pixels wide with a fine screen the one of 1200.
Only the first picture is asked for at once, in a list the first four, the others when they are near. Next.js makes no sizes,
and its route for that answers 404 ([decision 0028](../adr/0028-where-pictures-live.md)). The sample photograph lies in
`public/sample/` in the same four widths.

**The facts of a product for search engines** stand unseen in its page, as one `<script type="application/ld+json">`
(`src/components/search-facts.tsx`). They follow Google's pages, read on 2026-12-28 and 31:

- [A group of variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants),
  `ProductGroup`. Our colours have pages of their own, so each page repeats the group. The sizes of its colour stand there in
  full: code, name, colour, size and all pictures, 1,600 pixels wide. Another colour is there only as an address. The group has
  no address, because no page stands for all colours. Its id is that of the product.
- [Only what the page shows](https://developers.google.com/search/docs/appearance/structured-data/sd-policies), in its
  language and for its country. So there is no number of pieces, and a fact that is missing is left out. The id and the codes
  are the exception: Google asks for them, to tell one variant from another.
- [Price and "in stock"](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing) stand at
  each size where one can buy (`noCheckout` is empty), and with them its own address, `?size=<code>`. A script chooses that
  size, so all are one kept page. Google wants delivery and return once for the whole business, so they are not there.

Staff typed the texts, so each `<` is written as `\u003c`: no text can end the script
([Next.js](https://nextjs.org/docs/app/guides/json-ld)).

**A whole address in a kept page begins with `SHOP_URL`** ([settings](../reference/env.md)), through
`src/lib/shop-address.ts`. The question of a visitor names an address too, but the page would keep the one of whoever came
first. Only the page of a product needs it. The list for search engines is made on each visit, so it takes the address that
nginx was asked for. It alone names the other countries and languages: for Google [one of three ways is
enough](https://developers.google.com/search/docs/specialty/international/localized-versions). The page of a product also
names its own address (`canonical`), because its sizes have addresses too. [So Google
asks](https://developers.google.com/search/docs/specialty/ecommerce/designing-a-url-structure-for-ecommerce-sites).

**Only `/api/shop/` is passed on.** `src/proxy.ts` looks at the address after the dots in it are evened out, so nothing leads
from there to the routes of staff.

## 4. How long a page is kept

[Decision 0027](../adr/0027-how-long-a-shop-page-is-kept.md) has the reasons. In short:

- **60 seconds.** Then the next visitor still gets the old page, and with that visit the new one is made. While the API is down
  the old one stays.
- **Each shop, country and language on its own.** So a product has nine kept pages, each made at its first visit.
- **What a card says is as old as its page.** So for a minute "Sold out" or "New" can stand there too long, or be missing.
- **"Not found" is kept in the same way.** Somebody who looks at an address before its product is shown has to wait a minute and
  open it again until the new page is made.
- **The build asks for nothing** and knows no shop. It needs no API and no database, and a shop or a product that is added later
  needs no new build.
- **The home page and the lists are kept for 60 seconds too,** each from its first visit. So after a release somebody opens the
  nine home pages of each shop once: then they open also when the API is away ([0030](../adr/0030-lists-menu-and-bar.md)).
- **A browser keeps a page too,** one that it opened or loaded ahead, for up to five minutes more. A page that is loaded
  again comes from the server.
- **A name that is no shop keeps nothing,** also while the API is away: anybody can make up a million. Files in `public/`
  lie two folders deep, `icons/phone/`, because Next.js would keep a page for a missing one higher up.
- **Money that is paid never comes from a kept page:** the browser [asks for bag and checkout](../../apps/storefront/README.md).

## 5. When something is missing

| What happened                                         | What the buyer sees                                         | Status | Kept |
| ----------------------------------------------------- | ----------------------------------------------------------- | ------ | ---- |
| No such product in this country's shop                | "Not found", with a link home                               | 404    | yes  |
| No such category or collection, or no such page of it | The same                                                    | 404    | yes  |
| Nothing in this one in this country                   | That nothing is here yet, with a link to New                | 200    | yes  |
| Nothing is new in this country                        | That nothing is new, with a link home                       | 200    | yes  |
| The address names no country, or no shop              | "Not found" in three languages, and the nine links, or none | 404    | no   |
| The API is down, the page was kept                    | The page                                                    | 200    | yes  |
| The API is down, the page was never made              | That it does not open now, with a button to try again       | 500    | no   |
| The API needs more than 3 seconds                     | The same as when it is down                                 | 500    | no   |

- An error is never caught inside a page: the page would answer 200 and be kept as if it were good.
- **The frame around the page may catch one.** Without an API it leaves out the menu and the bar, so that "not found" and
  "does not open now" keep their frame, and writes the reason into the log. The home page asks the same itself and catches
  nothing: so it never loses a menu or a bar that it had (0030).
- **The frame stays while a buyer clicks on.** So who came in on a page whose frame failed has no menu, and who read a bar
  that staff have changed since goes on reading it, until they load a page anew.
- The page asks the API before it sends its first part, and nothing above it shows a waiting sign. Otherwise it could not
  answer 404 any more.
- "Not found" for a product and "does not open now" are drawn by a script. Without one, the buyer sees an empty page. The
  status is right all the same.

## 6. Not known yet

| Not known yet                            | Built meanwhile                    | Settled by          |
| ---------------------------------------- | ---------------------------------- | ------------------- |
| How a list with filters is kept          | Lists without filters              | Plan 06             |
| Who limits how often one visitor may ask | Nobody, and the shop is not online | Plan 07, with nginx |
