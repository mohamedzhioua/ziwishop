# Shop front

## Purpose

Shows the shop to buyers. Built with Next.js and Tailwind CSS, in the Atelier look.

Today it asks for the country first, and then shows what is new, each category and each collection with its products, and
each product on its own page, with facts from the API, its sizes, the prices of that country, and what a delivery and a
return cost there, in Arabic, French and English. A buyer puts a size into the bag, from its page or from a list, changes
it there, and orders it at the checkout without an account: in Tunisia, with cash on delivery. With its number and their e-mail address they follow the
order. Around it stand the bar on
top, which staff write for each country, the menu, which is made from the categories, and the footer. The home page is a
sample. [How it is built](../../docs/architecture/storefront-design.md).

| Path                           | Job                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/[shop]/start/`        | The page at the address of a shop alone, which asks for the country                                                                                                                                                                                                                                                                                                                                                                             |
| `src/app/[shop]/[locale]/`     | The pages of a shop in a country, "not found" for a product, and the page when the API is down                                                                                                                                                                                                                                                                                                                                                  |
| `src/app/[shop]/sitemap.xml/`  | Names the nine lists of pages for search engines, which `src/app/[shop]/[locale]/sitemap.ts` makes                                                                                                                                                                                                                                                                                                                                              |
| `src/lib/`                     | The questions of the server to the API (`api.ts`), those of the browser about the bag (`bag.ts`), its checkout (`checkout.ts`) and an order (`followed-order.ts`), what somebody types there (`typed.ts`), the memory of one tab (`tab-memory.ts`), the one place that writes a price and the one that writes a measure, a text in all three languages at once, the address of a picture, whole addresses (`shop-address.ts`), and the settings |
| `src/app/global-not-found.tsx` | The page for an address that no page has. It speaks three languages when the address names no country, and names no shop when there is none                                                                                                                                                                                                                                                                                                     |
| `src/app/globals.css`          | The values of the look, in one place                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/components/`              | The frame around the pages of a country with its bar and its menu, the one for a page without a country, the list of countries in both, the pictures, the size buttons, the button to the bag, the facts, the size guide and the search facts of a product, the parts of a list, those of the bag, those of the checkout, and those of the page that follows an order                                                                           |
| `src/i18n/`                    | The countries with their languages, the list of addresses, the shop of a page on the server (`shop.ts`) and in the browser (`here.tsx`), and the links that keep all three                                                                                                                                                                                                                                                                      |
| `src/proxy.ts`                 | Asks the API whether there is such a shop, puts an address right that lacks a part, leads "/" to the first shop and a shop to the country that was chosen, keeps a choice, passes `/api/shop/` on to the API, and lets no other address show a page in a frame                                                                                                                                                                                  |
| `src/instrumentation.ts`       | Next.js calls it at the start, and it stops there when a setting is bad (`src/lib/settings.ts`)                                                                                                                                                                                                                                                                                                                                                 |
| `messages/`                    | The texts, one file per language                                                                                                                                                                                                                                                                                                                                                                                                                |
| `src/content/sample.ts`        | The sample photograph, until the admin supplies the real ones                                                                                                                                                                                                                                                                                                                                                                                   |
| `public/icons/phone/`          | The icons that `src/app/manifest.ts` names for phones. Those for browsers stand in `src/app/`: [the logo](../../docs/design/logo/README.md)                                                                                                                                                                                                                                                                                                     |
| `public/sample/`               | Sample photographs in the four widths of every picture, and their credits                                                                                                                                                                                                                                                                                                                                                                       |
| `test/`                        | Starts the built app, and the API on a database of its own, and checks the pages. Those that call `openBrowser()` do so in a real browser                                                                                                                                                                                                                                                                                                       |

## What others may use

- Nothing.

## Rules for this part

- It decides nothing about prices or stock: it asks the API, through `@ziwishop/api-client`.
- Only the names of [the look](../../docs/design/README.md) are used for colours, typefaces and sizes.
- Every text is in `messages/` in three languages, and every link comes from `src/i18n/navigation.ts`:
  [the rules](../../docs/conventions/languages.md).
- **A page, a link, a cookie and a memory of the browser belong to one shop,** the one in the address. On the server
  `getShop()` says it, in the browser `useHere()`. There is none "by default": only "/" leads to one that a setting names.
- **Nobody writes an address by hand:** `Link` and `getPathname` of `src/i18n/navigation.ts` put the shop, the country and the
  language in front. A test looks for `next/link` and for an `<a>` with a path of its own.
- **What the browser keeps has the shop in its name,** or its path: what was typed, an order in doubt, the lock of the bag, and
  the cookie of the country. The cookie of a bag has it from the API.
- **A new folder in `public/`** is a word that no shop may have: `apps/api/src/shops/taken-words.ts`. Its files lie in a folder of
  that folder, and the `matcher` in `src/proxy.ts` names it.
- A country stands in two places: `apps/api/src/countries.ts` and `countries` in `src/i18n/routing.ts`. The type check notices
  when the second is missing. The admin has its name in `Country` of `apps/admin/src/messages/`, and its type check notices.
- **A size that is sold out stays visible** and cannot be chosen. The page can be read without a script: each size stands
  there, with its price where they differ, and a sentence says that the bag needs one. A script only puts the price of the
  chosen one beside the name.
- **"Few left" stands under the box of its size, outside the label:** `S11-sizes` reads every label as a size. A screen reader
  hears it with the button. It has the colour of the second-level text and no number, and a card does not say it.
- **Delivery and return are said as the API gives them,** and while staff have typed nothing, nothing stands there. The days of
  a return count from the day the parcel arrives, as the owner decided. The checkout says the same sentence.
- **An address can name a size:** `?size=<code>`, made in `src/lib/product-address.ts`. The script chooses it, never the server:
  the page is kept once, whatever stands behind the "?". What the buyer chose before the script was there wins. Another choice
  takes the size out of the address, so "back" and a reload ask for a size again. A size that is sold out or unknown is not
  chosen. The facts for search engines name such an address wherever they name a price.
- **The label of a card,** "Sold out" or "New", comes from the API. The page never works it out.
- **The sizes on a card stand beside its link, never in it,** and are those of the colour in its picture. A tap puts one
  piece into the bag at once. One that is sold out is no button. One that costs something else than the card says shows its
  price. A long name goes on in the next line of its card. They come with the page as words, and the script makes buttons of
  them: without one nothing looks as if it could be pressed.
- **What a tap on a card led to stands on the lower edge of its picture,** not under the sizes: so nothing on the page
  moves, also with the longest sentence on a phone. It stays until the next tap on this card. A tap on its words opens the
  product, as one on the picture does; only its link leads to the bag.
- **A press for the bag is the same on a card and on the page of a product:** `use-adding.ts` sends it, and `outcome.tsx`
  says what came of it.
- **The frame may catch an error, a page never does** ([decision 0030](../../docs/adr/0030-lists-menu-and-bar.md)). Without
  the API `site-frame.tsx` leaves out the menu and the bar, and writes why into the log. The home page asks the same question
  and catches nothing, so it is not made anew without them. The build asks for nothing.
- **The menu works without a script:** the browser opens an entry. A script closes it after a click on a link or beside it,
  on Escape, and when the Tab key leaves it. It also marks the page that is open.
- **The page is kept, so what it says of a size can be old:** for a minute, and then until somebody has opened it once more. In
  that time a buyer can choose a size whose last piece is gone, or still sees one as sold out that is back. The page promises
  nothing. The bag asks the API again. The same holds for the label and the sizes of a card.
- A picture is an `Image` of Next.js with the start of its address as `src`, as the API gives it. `src/lib/picture-address.ts`
  adds the width: 400, 800, 1200 or 1600. The four files are always there, and Next.js makes none.
- **What search engines are told, the page shows as well.** A new fact in `src/components/search-facts.tsx` needs its place on
  the page first ([why](../../docs/architecture/storefront-design.md)).
- **A kept page never holds anything of a bag.** Its number in the header and all that is in it come from the browser,
  after the page, through `src/lib/bag.ts`. The number has its place before it comes. The page `/bag` is made at each
  visit, with the menu of now, and holds only what is the same for everybody. A click that leads there reads the bag
  again.
- **The browser asks at the address of the shop,** so that the cookie of the bag goes with it. No script reads that cookie.
- **One change of the bag after the other** (`changeInTurn`), from every button and every tab: two first pieces at once would
  make two bags, and one piece would be lost ([the bag](../api/src/modules/bag/README.md)). Whoever adds a change of the bag
  sends it through there. It waits ten seconds for another tab, then it says that it did not work, and nothing was sent.
- **A look at the bag waits for its own tab alone.** So no other tab can stop a page. It is made when a page opens, when
  somebody comes back to its tab or its window, and when there is a connection again. One that fails leaves what was known
  on the page, and the page of the bag says that it can be old.
- **After an error, or no answer, the bag is read before anything is said or sent again.** When the bag does not answer
  either, the buyer hears that another try does not add the piece twice (`added`). On a card and on the page of a
  product that holds for the next press for this size, also when the bag was seen in between.
- **In the bag a press is another try only while the buyer cannot see what became of the one before.** So a "−" without an
  answer does not take out two (`asked`), and a "+" or "−" counts as a new wish once a look has shown the line. What counts is
  what was seen at the press, not when its turn comes.
- **"+" says "one more", and "−" and "Remove" say how many it shall be.** So "+" never takes out what another window put in.
- **The second press of a double one counts for nothing** where a piece goes in or a line goes out: `isSecondPress`. Some
  phones give two single clicks for it, so half a second after an answer still counts as the same press. On "+" and "−"
  each click counts.
- **A change goes on when its page is left** (`keepalive`): its answer can bring the cookie of a first bag.
- **The number of pieces is chosen in the bag,** not on the page of a product: `S11-sizes` takes every label there for a
  size.
- **The bag leads to the checkout only where that can open.** Where the API names a reason (`noCheckout`), the bag says that
  one. The checkout holds all pieces or none, so with a line that cannot be bought the bag says to take that one out first.
- **At the checkout only the button orders.** It says that one has to pay, and Enter in a field does nothing. After any answer it
  is the same button with the same key, so no press makes a second order (`buy` in `src/lib/checkout.ts`). A purchase waits 20
  seconds. Without an answer the page says that it does not know, and that one can press again. While it waits, no field can
  be changed: a correction would not go with the order.
- **A press without an answer is remembered in its tab** (`isInDoubt`), until an answer brings the number, the empty bag has
  shown it, or a refusal shows that the same bag is still there, so that nobody bought it. Until then a bag that is full
  again names the last order too, and a key that the API does not know any more leads to "we do not know", not to "nothing
  was ordered". The empty bag never takes no answer for "no order": it says that it could not check, with "Try again".
- **Nothing is bought that the buyer has not seen.** When the API says `changed`, the page opens the checkout again, shows what is
  so now, says what is different and waits for another press. The keyboard leaves the button meanwhile.
- **What is wrong is said at its field, in our words.** The page checks nothing by itself: it sends what was typed, and the API
  names all that is wrong at once. The numbers in `MOST` stand only in the sentence.
- **The checkout asks for what the country needs, and not more:** phone and postcode only where `addressNeeds` names them.
- **What was typed lives in the memory of its tab** (`src/lib/typed.ts`): it outlives a reload, a look at the bag and another
  language. It goes with the order and half an hour after the last key, in the fields too, on whatever page of the shop the
  tab stands (`useTypedEnds`). What a closed tab does is in [who may do what](../../docs/architecture/auth-flows.md), part 5.
- **The pieces are held until a time that the page names once,** without a clock that runs. After it one can still order as
  long as they are free, so nothing happens on the page when it is over. When it is the turn of others, the page says for how many
  minutes, by the clock of the answer: the one of a phone can be wrong.
- **After the purchase the page shows the number, and nothing keeps it.** Loaded again, the checkout finds an empty bag and leads
  to it, and the empty bag names the last order, for one day.
- **Whoever follows an order types its number and its e-mail address each time.** Both, and the order, live in the page alone
  (`follow-view.tsx`): not in an address, a title, a log or the memory of the browser. So a page that was loaded again, or
  that somebody comes back to, is empty, and the next person at this computer finds nothing. It also empties itself when it
  is left (`pagehide`), because a browser can keep a page as it was for "back", and half an hour after the last key or answer.
- **The server sends that page without its fields.** Before the script is there, a press would send both values to it.
- **A wrong pair is said in one sentence about both.** The answer does not say which one is wrong, and no field is marked. A
  number that waits is told with the minute from which it can be tried again, rounded up.
- **An order that is followed keeps the language of its purchase** in its names, and its money. The page has its own.
- **No page of another address shows one of ours in a frame** (`src/proxy.ts`). It holds for all of them: inside a frame a click
  leads from the bag to the checkout without a new answer.
- **Each country has its own bag.** The page of the bag asks for the other two as well, and leads to one that is not
  empty. So whoever changed the country reads there that nothing is lost.
- What is not built yet is plain text: nothing looks clickable and does nothing.
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/storefront run test`, after the build of all three apps: `pnpm run build`. Some tests need
Chrome or Edge ([decision 0031](../../docs/adr/0031-a-real-browser-in-the-tests.md)).

## What can fail

- **The test says "No build found"**: it needs the built app, the built API and the built admin, so build all three first.
- **The test says "No browser opens"**: install Google Chrome or Microsoft Edge. The lines below it say what was tried.
- **A page says that it does not open now**: the API does not answer at `API_URL`, or needs more than 3 seconds. The log has the
  cause.
- **A new price or product is not there yet**: the page was kept. Wait a minute and open it: that visit makes the new page,
  and a later one shows it.
- **There is no menu**: the API did not answer when the page was made, and the log says "was made without its menu and its
  bar". Wait a minute and open it twice. Or no product is in a category, and nothing is new in this country.
- **There is no bar**: the same, or staff have written none for this country.
- **The type check refuses a link**: its address is not in the list `pathnames` of `src/i18n/routing.ts`.
- **A product that was there is gone**: a colour without a picture is not in the shop. [The catalogue](../api/src/modules/catalogue/README.md)
  says how it comes back.
- **Words stand where a picture should be**: staff took it away after this page was kept. Wait a minute and open it twice.
- **The bag is always empty, whatever goes in**: `SHOP_URL` of the API begins with `https`, and the shop is opened with
  `http`. Then the browser throws the cookie away ([the bag](../api/src/modules/bag/README.md)).
- **Nobody can buy in Tunisia, and the bag says that the cost of delivery is not set**: staff have not saved it yet, or the
  database is new. Settings in the admin takes it.
- **The checkout says that it is the turn of others**: its 15 minutes are over, and the API opens it again two minutes later. In a
  test, `checkout_ends` of the bag is the time that counts.
- **A page shows braces such as `{count}`**: the text got no value for that argument.
- **"/" says "not found"**: `FIRST_SHOP` is not set, and the log says so, or there is no such shop.
- **The shop front does not start, and the log says "Bad environment"**: `SHOP_URL` or `FIRST_SHOP` cannot be right
  ([settings](../../docs/reference/env.md)).
- **Search engines are told addresses that begin with `http://localhost:3000`**: `SHOP_URL` was not set when the shop front
  started ([settings](../../docs/reference/env.md)).
- **Every page of a country answers 500, and the log says "Failed to proxy"**: Next.js was started with
  `--hostname 127.0.0.1`. Use `localhost`.
- **A shop forgets the country**: a browser says where a click comes from only over HTTPS and on `localhost`, and without that
  nothing is kept. So it does when a phone opens the shop on your machine.
- **The build cannot fetch a typeface**: the first build asks Google for the four typefaces and needs the internet. The
  pages then serve them from our own address.

## Author

[Mohamed Zhioua](https://www.mohamedzhioua.com), under the [MIT licence](../../LICENSE).
