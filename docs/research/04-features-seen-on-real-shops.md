# 13. Features seen on real shops and real admin screens

Research leg 3 of round 2, 2026-12-24. This replaces the feature lists of round 1 (`01-storefront-offer.md`, `02-admin-and-operations.md`) where they differ.

## Finding first

1. Thirteen clothing shops were looked at. Twelve were seen as pictures (nine full sites live, plus Uniqlo, H&M and Zara by archive or app pictures); COS was read as archived text only. Celio and Jules could not be seen at all.
2. The size choice does most of the work on a product page. Size buttons, sold-out sizes left visible, a "tell me when it is back" alert, a size guide and the model's height and size appear again and again.
3. "Shop the look" is normal, not special: 6 of 8 shops that could be checked. Round 1 called it a way to stand out. It moves to Version 1, filled by hand.
4. Buyer reviews are less universal than round 1 said: 5 of 11. Mango, NN07, Buck Mason and Colorful Standard showed none. They move to Next.
5. Nobody hides delivery and return rules: 9 of 9 product pages show the return rule and 10 of 11 show the delivery cost or free limit in full.
6. Round 1 missed small things that are common: a discount for the first e-mail sign-up (6 of 9), longer Christmas returns (6 of 6), a "withdraw from purchase" link (4 of 9), and a switch between "on model" and "product only" (2 of 7).
7. The "lowest price in 30 days" line was seen once, on Uniqlo France. It is the clearest model for ZiwiShop if it sells in the EU.
8. Five admin systems were seen as pictures. They nearly agree on the left menu: Home, Orders, Products, Customers, Discounts, Content, Reports, Settings.
9. Every order screen seen as a full page has the same shape: items and money on the left, customer and history on the right, one clear next action.
10. Not one of the five has "Returns" or "Reviews" as a main menu entry in the pictures. Returns belong inside Orders.

## How this was looked at

- Live pages were opened in a normal headless Edge browser on 2026-12-24, one page at a time, without clicking, logging in or ordering. The cap of eight page loads was kept for every shop. The Internet Archive and the admin documentation sites received a few more than eight, slowly and one at a time.
- Cookie and country pop-ups were hidden **in the picture only**, after the page loaded. Nothing was accepted. This can also hide a bar that sticks to the screen, so "sticky add to bag" is not judged here.
- Zara, H&M, Uniqlo, COS, Celio, Jules, Sezane and Octobre refused the visit. No attempt was made to get around it. Internet Archive copies, App Store pictures and Baymard's public checkout pictures were used instead.
- Pictures: 72 files in `shots/features/`, 60 of them studied by eye (36 shop, 24 admin). The other 12 are help and home pages that were read as text.

| Shop                                      | Route                                                                                                  | What was seen                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Mango (France)                            | Live                                                                                                   | Home, men's page, listing, product, returns help, phone listing and product |
| Zara (France)                             | Archive of 2026-12-22, text only; App Store pictures                                                   | Menu, footer, app home                                                      |
| H&M (France)                              | Archive, listing 2026-05-15 (text), product 2026-08-18 (text and unstyled picture); App Store pictures | Listing, product, footer, app                                               |
| Uniqlo (France)                           | Archive, listing 2026-08-26 (picture), product 2026-12-14 (text and unstyled picture)                  | Listing, product                                                            |
| COS (EU)                                  | Archive 2026-08-08, text only (the picture came out empty)                                             | Listing, footer                                                             |
| Gymshark (US)                             | Live                                                                                                   | Home, listing, product, returns help, phone listing and product             |
| Represent (US)                            | Live                                                                                                   | Listing, product, empty bag                                                 |
| Les Deux (EU)                             | Live                                                                                                   | Home, listing, product, phone product, delivery and returns help            |
| Buck Mason (US)                           | Live                                                                                                   | Listing, product, help page                                                 |
| Everlane (US)                             | Live                                                                                                   | Listing, product, returns help                                              |
| NN07 (EU)                                 | Live                                                                                                   | Home, listing, product, payment and delivery, returns help                  |
| Colorful Standard (EU, in French)         | Live                                                                                                   | Home, listing, product, empty bag                                           |
| ASKET (EU)                                | Live                                                                                                   | Home, listing, product, returns, payment help                               |
| Macy's (checkout only, not in the matrix) | Baymard public pictures, dates on screen are November 2025                                             | Bag, sign-in, delivery, payment on phone                                    |

---

# Part A. The shop front, page by page

## A1. The matrix

How to read it: **yes** = seen. **no** = looked for on the pages we opened and not found (it may exist elsewhere on the site). **partly** = a weaker form. **--** = could not see. The last column counts only the shops where we could look. We could often say "yes" from one glance but not say "no", so a score like "4 of 4" means "four shops have it", not "every shop has it". Zara and COS have many "--" because only one page of each could be read.

| Feature                                          | Mango  | Zara | H&M | Uniqlo | COS    | Gymshark | Represent | Les Deux | Buck Mason | Everlane | NN07   | Colorful Std | ASKET  | Yes / could see |
| ------------------------------------------------ | ------ | ---- | --- | ------ | ------ | -------- | --------- | -------- | ---------- | -------- | ------ | ------------ | ------ | --------------- |
| **Header and trust**                             |        |      |     |        |        |          |           |          |            |          |        |              |        |                 |
| Search in the header                             | yes    | yes  | yes | yes    | --     | yes      | yes       | yes      | --         | yes      | yes    | yes          | yes    | 11 of 11        |
| Customer account                                 | yes    | yes  | yes | yes    | yes    | yes      | yes       | yes      | yes        | yes      | yes    | yes          | yes    | 13 of 13        |
| Wishlist                                         | yes    | --   | yes | yes    | --     | yes      | yes       | yes      | no         | no       | yes    | no           | no     | 7 of 11         |
| Announcement bar (delivery, returns, sale)       | no     | --   | --  | yes    | --     | yes      | no        | no       | yes        | yes      | no     | yes          | yes    | 6 of 10         |
| Country or region choice                         | yes    | --   | yes | --     | --     | yes      | yes       | yes      | --         | yes      | yes    | yes          | yes    | 9 of 9          |
| Shop addresses or store finder                   | yes    | yes  | yes | yes    | yes    | yes      | yes       | yes      | yes        | yes      | yes    | yes          | yes    | 13 of 13        |
| Accessibility statement                          | no     | no   | yes | --     | yes    | yes      | yes       | yes      | yes        | yes      | yes    | no           | no     | 8 of 12         |
| "Withdraw from purchase" link                    | no     | no   | yes | --     | yes    | no       | --        | no       | --         | yes      | --     | no           | yes    | 4 of 9          |
| Phone app                                        | --     | yes  | yes | --     | --     | yes      | yes       | --       | --         | --       | --     | --           | --     | 4 of 4          |
| **Listing page**                                 |        |      |     |        |        |          |           |          |            |          |        |              |        |                 |
| Filter panel                                     | yes    | --   | --  | yes    | yes    | yes      | yes       | yes      | yes        | yes      | yes    | yes          | yes    | 11 of 11        |
| Sort choice seen                                 | --     | --   | --  | yes    | yes    | yes      | yes       | yes      | yes        | partly   | yes    | --           | --     | 7 of 8          |
| Number of products shown                         | no     | --   | --  | yes    | no     | yes      | --        | yes      | yes        | yes      | yes    | yes          | --     | 7 of 9          |
| Sub-category links above the products            | yes    | --   | --  | yes    | partly | yes      | yes       | yes      | --         | --       | yes    | yes          | yes    | 8 of 9          |
| Grid density switch                              | yes    | --   | --  | no     | --     | no       | --        | no       | --         | --       | yes    | yes          | yes    | 4 of 7          |
| Switch "on model / product only"                 | no     | --   | --  | no     | --     | no       | --        | no       | --         | --       | yes    | yes          | no     | 2 of 7          |
| Colours shown on the card (dots or "+4")         | yes    | --   | yes | --     | partly | yes      | yes       | no       | yes        | --       | yes    | yes          | --     | 7 of 9          |
| Choose size or add from the card                 | yes    | --   | --  | no     | --     | yes      | yes       | yes      | yes        | yes      | --     | yes          | --     | 7 of 8          |
| Wishlist heart on the card                       | yes    | --   | yes | yes    | --     | yes      | yes       | partly   | no         | no       | --     | no           | no     | 5 of 10         |
| Star rating on the card                          | no     | --   | no  | yes    | no     | yes      | no        | no       | no         | --       | no     | no           | --     | 2 of 10         |
| Labels on cards (New, Bestseller, Back in stock) | yes    | --   | yes | yes    | --     | yes      | yes       | yes      | yes        | yes      | --     | --           | --     | 8 of 8          |
| Old price crossed next to sale price             | --     | --   | --  | yes    | --     | yes      | yes       | yes      | --         | yes      | --     | --           | --     | 5 of 5          |
| "Lowest price in 30 days" line on a sale item    | --     | --   | --  | yes    | --     | no       | no        | no       | --         | no       | --     | --           | --     | 1 of 5          |
| Campaign picture inside the grid                 | --     | --   | --  | no     | --     | partly   | --        | yes      | --         | --       | yes    | yes          | --     | 3 of 5          |
| Short text about the category                    | yes    | --   | yes | --     | yes    | yes      | --        | --       | yes        | yes      | yes    | --           | --     | 7 of 7          |
| **Product page**                                 |        |      |     |        |        |          |           |          |            |          |        |              |        |                 |
| Sizes as buttons, not a drop-down                | yes    | --   | --  | yes    | --     | yes      | yes       | yes      | yes        | yes      | yes    | yes          | partly | 9 of 10         |
| Sold-out sizes stay visible                      | yes    | --   | --  | --     | --     | yes      | partly    | yes      | --         | yes      | --     | --           | --     | 4 of 5          |
| Alert when my size is back                       | yes    | --   | --  | --     | --     | yes      | yes       | no       | --         | yes      | --     | --           | --     | 4 of 5          |
| "Few left" sign                                  | yes    | --   | --  | --     | --     | no       | no        | yes      | --         | yes      | --     | --           | --     | 3 of 5          |
| Size guide or garment measurements               | yes    | --   | --  | --     | yes    | yes      | yes       | yes      | yes        | yes      | --     | yes          | yes    | 9 of 9          |
| Size recommendation tool                         | no     | --   | --  | --     | --     | no       | yes       | no       | no         | no       | --     | no           | yes    | 2 of 8          |
| Model height and size worn                       | yes    | --   | yes | partly | --     | yes      | yes       | yes      | no         | yes      | --     | yes          | yes    | 8 of 10         |
| Fit named in words (slim, regular, relaxed)      | --     | --   | yes | --     | --     | yes      | yes       | yes      | yes        | yes      | yes    | yes          | yes    | 9 of 9          |
| Delivery cost or free limit on the page          | partly | --   | yes | yes    | --     | yes      | yes       | yes      | yes        | yes      | yes    | yes          | yes    | 10 of 11        |
| Delivery days or date on the page                | --     | --   | --  | --     | --     | yes      | no        | yes      | --         | --       | partly | yes          | --     | 3 of 5          |
| Return rule on the page                          | --     | --   | yes | yes    | --     | yes      | yes       | yes      | yes        | --       | yes    | yes          | yes    | 9 of 9          |
| Stock in a shop / find in store                  | yes    | --   | yes | yes    | --     | no       | no        | no       | yes        | no       | yes    | no           | yes    | 6 of 11         |
| Fabric and care                                  | yes    | --   | yes | yes    | --     | yes      | yes       | --       | --         | yes      | yes    | yes          | yes    | 9 of 9          |
| Where it is made                                 | --     | --   | no  | yes    | --     | partly   | no        | no       | partly     | yes      | yes    | yes          | yes    | 5 of 10         |
| Buyer reviews                                    | no     | --   | no  | yes    | --     | yes      | yes       | partly   | no         | yes      | no     | no           | yes    | 5 of 11         |
| Buyers or shop say "runs small / large"          | no     | --   | no  | --     | --     | partly   | no        | no       | no         | yes      | no     | yes          | no     | 2 of 10         |
| Shop the look / wear it with                     | yes    | --   | --  | --     | --     | yes      | yes       | yes      | yes        | no       | yes    | no           | --     | 6 of 8          |
| Similar products                                 | yes    | --   | --  | --     | --     | yes      | yes       | yes      | yes        | no       | yes    | yes          | yes    | 8 of 9          |
| Recently viewed                                  | no     | --   | --  | --     | --     | yes      | yes       | yes      | no         | no       | no     | no           | no     | 3 of 9          |
| **Bag, payment and offers**                      |        |      |     |        |        |          |           |          |            |          |        |              |        |                 |
| Free delivery above an amount                    | partly | --   | yes | yes    | --     | yes      | yes       | yes      | yes        | yes      | yes    | yes          | yes    | 10 of 11        |
| "You are X away from free delivery" in the bag   | --     | --   | --  | --     | --     | --       | --        | --       | --         | yes      | --     | --           | --     | 1 of 1          |
| Multi-buy offer or bundles                       | --     | --   | yes | --     | --     | --       | --        | yes      | --         | --       | --     | yes          | --     | 3 of 3          |
| Pick-up in shop or at a parcel point             | yes    | --   | yes | yes    | --     | --       | --        | yes      | yes        | --       | --     | --           | --     | 5 of 5          |
| Express delivery                                 | --     | --   | --  | --     | --     | yes      | --        | yes      | yes        | --       | yes    | --           | yes    | 5 of 5          |
| Pay later or in parts                            | --     | --   | yes | --     | --     | yes      | yes       | yes      | yes        | --       | yes    | yes          | yes    | 8 of 8          |
| Gift card                                        | yes    | yes  | yes | --     | yes    | partly   | yes       | yes      | yes        | yes      | no     | yes          | no     | 9 of 12         |
| Loyalty programme or membership                  | yes    | --   | yes | --     | --     | yes      | yes       | partly   | no         | no       | yes    | yes          | no     | 6 of 10         |
| Discount for a first e-mail sign-up              | partly | --   | --  | --     | yes    | yes      | yes       | yes      | --         | yes      | no     | yes          | no     | 6 of 9          |
| Student discount                                 | no     | --   | --  | --     | yes    | yes      | yes       | no       | --         | no       | no     | no           | no     | 3 of 9          |
| **After the sale**                               |        |      |     |        |        |          |           |          |            |          |        |              |        |                 |
| Track an order from the footer or help page      | partly | --   | --  | --     | --     | yes      | yes       | partly   | yes        | --       | yes    | --           | yes    | 5 of 7          |
| Start a return online                            | yes    | --   | --  | yes    | --     | yes      | yes       | yes      | partly     | yes      | yes    | --           | yes    | 8 of 9          |
| Exchange for another size                        | yes    | --   | --  | partly | --     | yes      | --        | no       | yes        | --       | yes    | --           | yes    | 5 of 7          |
| Customer pays something for a return by post     | --     | --   | --  | yes    | --     | no       | --        | yes      | yes        | partly   | yes    | --           | partly | 4 of 7          |
| Longer returns at Christmas                      | --     | --   | --  | --     | --     | yes      | yes       | yes      | --         | yes      | yes    | --           | yes    | 6 of 6          |
| Live chat or shopping assistant                  | partly | --   | --  | --     | --     | --       | yes       | no       | --         | yes      | no     | --           | --     | 2 of 5          |

## A2. Header and menu

- The common header is: menu, logo, then search, account, wishlist, bag. The country choice sits beside them or in the footer (`mango-homme-1440.png`, `lesdeux-home-1440.png`).
- Mango, H&M, Uniqlo and Zara start the menu with who it is for: women, men, children. The smaller brands use Shop / Brand / Stores (Les Deux, NN07). Zara puts "New" straight after its campaign links.
- Announcement bar, real texts:
  - Colorful Standard: delivery in 2-3 working days, free from €70, returns within 90 days. One line, three answers.
  - Buck Mason: free shipping over $150 and 365-day returns, then "Order by 12/21 at 11am PT" for the holidays.
  - ASKET: "Free express shipping from 250 EUR", "Extended returns and free exchanges", "Last Xmas order date under Support".
  - Uniqlo: a limited offer with its end date.
- Moving things have a pause button on Gymshark (bar) and Les Deux (home video).
- Represent and Gymshark open with a country question on top of the page. It covered the page in our pictures. Avoid it if ZiwiShop sells in one country.

## A3. Listing page

- **Filters, exact names**
  - Gymshark: Product Type, Size, Features, Fit, Activity, Collection, Color, Discount, Price, each with counts.
  - Everlane: Fabric, Neckline, Style, Size, Color, Fit, Price.
  - Les Deux: Size, Price, Product Fit, Color, with counts.
  - Colorful Standard: material, price, colour group, colour, size.
  - Represent: Size, Colors only.
- **Sort, exact names**
  - Uniqlo: Recommended, New, Price up, Price down, Best rated.
  - Les Deux: Recommended, Most popular, Recently added, Price up, Price down.
  - Gymshark: Price up, Price down, Relevancy, Newest, Discount.
- **Sub-category links above the products** (8 of 9) do a lot of the filtering before anyone opens a filter. Mango offers Cardigans, Zip neck, 100% wool, Merino, Cashmere, Basics.
- **The card.** Always photo, name, price. Often: colour dots or "+4", a label, a heart, and a way to pick the size without leaving the page (7 of 8). Les Deux and Gymshark also print the fit ("Regular fit").
- **Labels in use:** New, Bestseller, Back in stock, Restocked, Selling fast, Online only, Final sale, 60% Off, 2 for €70.
- **Sale price.** Uniqlo France is the best example (`uniqlo-listing-archive-1440.png`): new price in red, old price crossed, end date of the offer, then "Prix le plus bas au cours des 30 derniers jours : 14,90 €". Les Deux showed €111,30 against €159 and no such line in the page text.
- **Loading more:** H&M, Gymshark and Everlane load in steps. H&M and Gymshark also have page numbers.
- **On a phone** Gymshark shows two cards per row, with Sort, "67 products" and Filter on one line (`gymshark-listing-390.png`).

## A4. Product page

- **Pictures:** Mango 8, Represent 8, NN07 7, Colorful Standard 6 to 7, Everlane 6, ASKET 6, Les Deux 5 or more. Plan for at least five per colour.
- **Sizes** are buttons (9 of 10). A sold-out size stays on the page, struck through. Mango and Gymshark add a bell to it; Mango writes "Non disponible. Je le veux !".
- **Stock signs** are quiet: Mango "Dernières unités !" beside XXL, Les Deux a small orange dot. Gymshark's "987 people viewed this in the last 24 hours" is the pushy version. Avoid it.
- **Fit help:** guide or measurements (9 of 9), model line (8 of 10). Example: "The model is 187 cm / 6'2" and wears a size M" (Les Deux). Only Represent and ASKET show a tool that recommends a size.
- **Under the button** Les Deux has the best block (`lesdeux-product-390.png`): payment logos, then four lines to open: Description; Size and fit; "Free delivery over €150, expected delivery December 29 - 31"; Extended holiday returns.
- **Origin:** Uniqlo lists the country of sewing, knitting and dyeing. Everlane names the factory. ASKET shows the whole chain and the cost.
- **Below the product:** shop the look first, then similar items, then recently viewed (3 of 9).
- **Buying on a phone:** Gymshark and Les Deux show the sizes before the button. On Mango's phone page the button came before any visible size choice.

## A5. Bag, delivery and payment

We could not put a product in a bag, so full bags and checkouts of these shops were not seen.

- **Empty bag:** Represent shows a button to new arrivals, product ideas and the loyalty offer. Colorful Standard shows one button and nothing else.
- **Progress to free delivery:** Everlane's bag holds the line "$75.00 away from free shipping", then "You've received free shipping!". Read in the page text, not seen in a picture.
- **A real checkout, Macy's on a phone** (`macys-checkout-baymard-2000.png`): bag with size and colour, quantity, a code already applied, full price breakdown before checkout, PayPal and Apple Pay buttons; then "Sign In" and "Checkout as Guest"; then delivery choices written as **dates with prices**; then card or Klarna.
- **Free delivery from:** H&M €50 for members, Uniqlo €60, Colorful Standard €70, Gymshark and Everlane $75, Les Deux €150, Buck Mason $150, Represent $175, ASKET and NN07 €250.
- **Delivery choices:** Uniqlo offers home, shop or pick-up point from €3,95. Les Deux lists every method by country with days, price and free limit.
- **Payment names:** H&M: bank card, PayPal, Apple Pay, Google Pay, Klarna in 3 parts, gift card. Les Deux: Visa, Mastercard, Apple Pay, iDEAL, Bancontact, PayPal, Klarna. NN07 changes the list by country.

## A6. After the sale

| Shop              | Return time                | Who pays, exchange                                       | How                                      |
| ----------------- | -------------------------- | -------------------------------------------------------- | ---------------------------------------- |
| H&M (Aug 2026)    | 30 days, 14 for sale items | Not seen                                                 | Not seen                                 |
| Uniqlo France     | 30 days                    | €2,95; exchange in shops only                            | Online portal                            |
| Gymshark US       | 30 days                    | Free returns; exchange for another size of the same item | Online portal; final sale items excluded |
| Les Deux          | 30 days                    | Return fee; no online exchange                           | Portal with e-mail and order number      |
| Buck Mason        | 365 days                   | Free in shop, $8 by post; exchange free                  | Packing slip form                        |
| Everlane          | 30 days US, 45 elsewhere   | Free on many orders, £5.50 in the UK                     | Online                                   |
| NN07              | 30 days                    | €6 or €20; one free exchange per order                   | Portal                                   |
| Colorful Standard | 90 days                    | Not seen                                                 | Not seen                                 |
| ASKET             | Extended to 31 January     | Depends on country; exchange free                        | E-mail and order number                  |

Six shops lengthen returns at Christmas. The admin therefore needs a return period that can be changed between two dates.

## A7. Footer and trust

- Every shop lists its shops or a shop finder. An online-only ZiwiShop needs a clear contact page in that place.
- **E-mail sign-up offers:** COS, Gymshark, Represent and Colorful Standard 10%, Les Deux 15%, Everlane 20%.
- **Withdraw link:** H&M "Rétractation", COS "Right of withdrawal", Everlane "EU Right of Withdrawal", ASKET "Withdraw Purchase". H&M's May 2026 page did not have it; the August 2026 page did.
- **Cookies:** Mango offers "Continuer sans accepter" and Colorful Standard "Deny" on the first screen. ASKET shows only settings and agree there. Copy Mango.
- **AI notices:** Zara and NN07 now have a page on how they use AI. Mango has a shopping assistant. Everlane summarises reviews with AI.

---

# Part B. The admin, from real screens

## B1. What was seen

| System      | Pictures | Date and nature                                                                                          |
| ----------- | -------- | -------------------------------------------------------------------------------------------------------- |
| Medusa      | 10       | Official user guide screenshots, February to December 2025                                               |
| Shopify     | 3        | Official pictures of the new look of September 2026. Polished by Shopify, not a real shop                |
| WooCommerce | 6        | Official documentation; dated 2024 to December 2026                                                      |
| Vendure     | 4        | Three from the user guide (they look like its older admin), one promotional picture of the new dashboard |
| Saleor      | 1        | Promotional picture from its public project page, order dates of May 2025                                |

The Vendure demo answered "503" and the Saleor demo address "404", so no live admin was used.

## B2. Left menu, in order

- **Shopify, before September 2026:** Home, Orders, Products (Collections, Inventory, Purchase orders, Transfers, Gift cards), Customers, Growth, Discounts, Content, Markets, Finance, Analytics; then sales channels, apps, Settings.
- **Shopify, new look:** Search, Home, Orders (with a count), Products, Customers, Growth, Analytics, Payments, Content; Online Store; apps; Settings at the bottom.
- **Medusa:** Search, Orders (Drafts), Products (Collections, Categories), Inventory, Customers, Promotions, Price Lists; Settings at the bottom.
- **Saleor:** Home, Search, Catalog (Products, Categories, Collections, Gift Cards), Fulfillment (Orders, Drafts), Customers, Discounts, Modeling, Translations, Extensions, Configuration.
- **WooCommerce:** Dashboard, Posts, Media, Pages, Comments, WooCommerce (Home, Orders with a count, Customers, Coupons, Checkout Fields, Reports, Settings, Status, Extensions), Products, Payments, Analytics, Marketing, Appearance.
- **Vendure, new dashboard:** Insights, Catalog, Sales, Customers, Marketing; then Settings and System.

## B3. Screen by screen

- **Home**
  - Vendure: order chart, total orders and revenue with change in percent, latest orders.
  - Shopify (help text, not a picture): sessions, sales, orders and conversion for 30 days; then open tasks with a count: capture a payment, fulfil an order, process a return, review a risky order.
  - WooCommerce: a new shop starts with a five-step checklist and a "Launch store" button.
- **Product list (Medusa):** photo, name, collection, channels, number of variants, green dot for published. Buttons: Export, Import, Create. "Add filter", search, sort.
- **New product (Medusa):** three steps, Details / Organize / Variants. Photos are dropped in and dragged into order.
- **Sizes and colours (Medusa):** the best screen for clothes. One spreadsheet: a row per "Red / XL", columns for SKU, stock tracking, price. A second spreadsheet gives stock per variant and per warehouse.
- **One variant (Medusa, October 2025):** its own code, size, **pictures**, stock and prices. WooCommerce adds the barcode (GTIN / EAN) field.
- **Stock (Vendure):** stock on hand, units already promised to orders ("allocated"), the level that counts as sold out.
- **Order list**
  - Medusa: number, date, customer, channel, payment state, delivery state, total. Payment and delivery are two columns.
  - WooCommerce: one mixed status, but status tabs with counts, bulk actions and a quick look (eye icon) without opening the order.
- **Order page**
  - Shopify: customer note on top, items to send with "Create shipping label", payment, and at the side customer, address, risk level, tags, timeline with comments.
  - Saleor: separate blocks for sent and refunded items, tracking, invoice, notes.
  - Vendure: change an order after purchase, with a summary and a preview before saving.
  - WooCommerce: notes marked private or "Sent to customer". Copy that difference.
- **Return (Medusa):** choose items and quantity, the place they come back to, return delivery, edit the fee, see the refund, choose whether to notify the customer. "Return Reasons" are managed in Settings.
- **Discounts (Medusa):** amount or percentage off products or the order, buy X get Y, free shipping.
- **Customers (Vendure):** groups, filled from a searchable list with tick boxes.
- **Settings (Medusa):** Store, Users, Regions, Tax Regions, Return Reasons, Sales Channels, Product Types, Product Tags, Locations & Shipping.
- **Staff:** Medusa's picture shows only e-mail and name, with Invite. Shopify describes ready roles and custom roles (text, not a picture).

## B4. How they look

- White content on a very light grey page. Medusa and Saleor also have a light menu; Shopify and WooCommerce use a black one; Vendure's promotional picture is dark throughout.
- Colour is kept for states: green done, orange partly or waiting, red not done. Buttons are black, white or one accent.
- Medium density: rows about 50 pixels high in Medusa, one line each, small photo first.
- Search is one key away: Ctrl+K in Medusa, Shopify and Saleor (command menu).
- Two columns on order pages: work on the left, people and history on the right.

## B5. Recommended ZiwiShop admin menu

| Menu                    | Sub-entries                                                                                  | Seen in                                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Search (Ctrl+K)         |                                                                                              | Medusa, Shopify, Saleor                                                                                                                                |
| **Home**                |                                                                                              | Shopify, Saleor, WooCommerce; Vendure "Insights"                                                                                                       |
| **Orders** (with count) | All orders; Returns and exchanges; Drafts (Next)                                             | Orders: all five. Drafts: Medusa, Saleor. _Returns as its own list was not seen in a menu: our choice, because Shopify counts returns as a daily task_ |
| **Products**            | All products; Categories; Collections; Stock; Gift cards (Next)                              | Medusa, Saleor, Shopify                                                                                                                                |
| **Customers**           | List; Groups (Next)                                                                          | All five; groups in Vendure                                                                                                                            |
| **Discounts**           | Codes and offers; Sale prices                                                                | Shopify, Saleor, Medusa ("Promotions", "Price Lists"), WooCommerce ("Coupons")                                                                         |
| **Content**             | Home page; Menus; Pages; Pictures                                                            | Shopify "Content"; WooCommerce "Pages", "Media"                                                                                                        |
| **Reports**             | Sales; Products; Returns                                                                     | Shopify, WooCommerce "Analytics"; Vendure "Insights"                                                                                                   |
| **Settings** (bottom)   | Shop; Payments; Delivery and places; Tax; Return rules and reasons; E-mails; Staff and roles | Medusa for most. _E-mails and roles were not seen in a picture_                                                                                        |

Size guides and reviews were not seen as admin entries. Put size guides under Products from the start, because the shop front needs them. Add Reviews there when reviews arrive.

## B6. Recommended home screen

1. **To do today**, each line with a count and a link: orders to send, payments to check, returns to handle (Shopify text), sizes running out (our addition, based on Vendure's stock level setting).
2. **Four numbers** with the change against the period before: sales, orders, average order, return rate (Vendure picture; Shopify text).
3. **One chart:** sales by day (Vendure).
4. **Latest orders:** five to ten rows (Vendure).
5. **For a new shop:** a checklist that disappears when done: products, payment, delivery, look, launch (WooCommerce).

---

# Part C. The features to cover

"Seen" counts the shops that have it out of the shops where we could look (Part A). For the admin it names the systems. **V1** = needed to open. **Next** = the first months after. **Later** = when size or demand asks for it. The version is our judgement; the count is what was seen.

## C1. Shop front

| Feature                                            | When                    | Seen                                               | Round 1 said                    |
| -------------------------------------------------- | ----------------------- | -------------------------------------------------- | ------------------------------- |
| Menu by person, then type, with New and Sale       | V1                      | Mango, Zara, H&M, Uniqlo, COS, Gymshark            | Same                            |
| Search                                             | V1                      | 11 of 11                                           | Same                            |
| Announcement bar: delivery, returns, end dates     | V1                      | 6 of 10                                            | Missed                          |
| Filter panel with size, colour, fit, price, fabric | V1                      | 11 of 11                                           | Same, fabric is new             |
| Sort: recommended, newest, price                   | V1                      | 7 of 8                                             | Same                            |
| Number of products                                 | V1                      | 7 of 9                                             | Missed as an item               |
| Sub-category links above products                  | V1                      | 8 of 9                                             | Missed                          |
| Card with colours and label                        | V1                      | colours 7 of 9, labels 8 of 8                      | Same, labels are new            |
| Choose the size from the card                      | V1                      | 7 of 8                                             | Missed                          |
| Old price, offer end date and 30-day lowest price  | V1 if selling in the EU | old price 5 of 5, 30-day line 1 of 5               | Right, now with a model to copy |
| Size buttons, sold-out sizes visible               | V1                      | 9 of 10, 4 of 5                                    | Same                            |
| Size guide and garment measurements                | V1                      | 9 of 9                                             | Same                            |
| Model height and size                              | V1                      | 8 of 10                                            | Same                            |
| Fit in words                                       | V1                      | 9 of 9                                             | Not stressed                    |
| Fabric, care, origin                               | V1                      | 9 of 9, origin 5 of 10                             | Same                            |
| Delivery cost and return rule on the product page  | V1                      | 10 of 11, 9 of 9                                   | Same                            |
| Shop the look, chosen by hand                      | V1                      | 6 of 8                                             | Called it a way to stand out    |
| Similar products                                   | V1                      | 8 of 9                                             | Not listed                      |
| Few-left sign, true stock only                     | V1                      | 3 of 5                                             | Same                            |
| Wishlist                                           | V1                      | 7 of 11                                            | Same                            |
| Back-in-stock alert by size                        | Next                    | 4 of 5                                             | In its first list               |
| Expected delivery date                             | Next                    | 3 of 5                                             | In its first list               |
| Buyer reviews with a fit scale                     | Next                    | reviews 5 of 11, fit scale 2 of 10                 | Must have: too strong           |
| Campaign picture inside the listing                | Next                    | 3 of 5                                             | Missed                          |
| Switch on model / product only                     | Next                    | 2 of 7                                             | Missed                          |
| Recently viewed                                    | Next                    | 3 of 9                                             | Not listed                      |
| Grid switch                                        | Later                   | 4 of 7                                             | "Nice extra": right             |
| Size recommendation tool                           | Later                   | 2 of 8                                             | Too high as a way to stand out  |
| Shopping assistant                                 | Later                   | Mango (live chat with people: Represent, Everlane) | Skip: still right               |
| Phone app                                          | Later                   | 4 of 4                                             | Skip: right for a new shop      |

## C2. Buying and paying

| Feature                                    | When                 | Seen                                                                | Round 1 said                      |
| ------------------------------------------ | -------------------- | ------------------------------------------------------------------- | --------------------------------- |
| Bag with size, colour, quantity, full cost | V1                   | Macy's picture only                                                 | Same                              |
| Buy without an account                     | V1                   | Macy's picture only; round 1 confirmed seven others from help pages | Same                              |
| Card, PayPal, Apple Pay, Google Pay        | V1                   | H&M, Colorful Standard show all four                                | Same                              |
| Home delivery and pick-up point            | V1                   | pick-up 5 of 5                                                      | Same                              |
| Free delivery above an amount              | V1                   | 10 of 11                                                            | Same                              |
| Discount code                              | V1                   | Macy's picture; first-order codes at 6 of 9                         | Same                              |
| 10% for the first e-mail sign-up           | V1                   | 6 of 9                                                              | Missed                            |
| Useful empty bag                           | V1                   | Represent, Colorful Standard                                        | Missed                            |
| "X away from free delivery" line           | Next                 | Everlane, read in text                                              | Not listed                        |
| Express delivery                           | Next                 | 5 of 5                                                              | Not stressed                      |
| Pay in parts                               | Next                 | 8 of 8                                                              | Way to stand out: it is common    |
| Gift card                                  | Next                 | 9 of 12                                                             | Same                              |
| Multi-buy offer                            | Next                 | 3 of 3                                                              | Same                              |
| Gift receipt                               | Later                | Zara; Everlane has gift returns                                     | Easy second step                  |
| Loyalty programme                          | Later                | 6 of 10                                                             | Skip: more common than it implied |
| Student discount                           | Later                | 3 of 9                                                              | Missed                            |
| Stock in a shop                            | Only with real shops | 6 of 11                                                             | Same                              |

## C3. After the sale

| Feature                                      | When                    | Seen                                       | Round 1 said                     |
| -------------------------------------------- | ----------------------- | ------------------------------------------ | -------------------------------- |
| Follow an order with e-mail and order number | V1                      | 5 of 7                                     | Same                             |
| Start a return online                        | V1                      | 8 of 9                                     | Same                             |
| "Withdraw from purchase" link                | V1 if selling in the EU | 4 of 9                                     | Right, now seen live             |
| Clear page: days, cost, refund time          | V1                      | All nine shops in the table of A6, in part | Same                             |
| Return period that changes for Christmas     | V1                      | 6 of 6                                     | Only noted for Mango             |
| Accessibility statement                      | V1                      | 8 of 12                                    | Same                             |
| Refuse cookies on the first screen           | V1                      | Mango, Colorful Standard                   | Same                             |
| Free exchange for another size               | Next                    | 5 of 7                                     | Way to stand out: already normal |
| Repair, second-hand, take-back               | Later                   | Zara, H&M, ASKET                           | Skip: right                      |

A return can carry a fee: 4 of 7 shops charge everyone or most people something.

## C4. Admin

| Feature                                             | When                   | Seen                                           | Round 1 said                        |
| --------------------------------------------------- | ---------------------- | ---------------------------------------------- | ----------------------------------- |
| Size and colour spreadsheet with price and code     | V1                     | Medusa picture                                 | Same                                |
| Pictures per colour                                 | V1                     | Medusa (pictures per variant)                  | Same                                |
| Import and export                                   | V1                     | Medusa, Shopify (Import)                       | Same                                |
| Categories and collections                          | V1                     | Medusa, Saleor, Shopify                        | Same                                |
| Stock with "already promised" units and a low level | V1                     | Vendure, Medusa                                | Same                                |
| Orders with separate payment and delivery states    | V1                     | Medusa, Shopify                                | Same                                |
| Status tabs with counts, tick-box actions           | V1                     | WooCommerce                                    | Same, tabs are new                  |
| Order page with one next action and a timeline      | V1                     | Medusa, Shopify, Saleor                        | Same                                |
| Notes: private or sent to the customer              | V1                     | WooCommerce                                    | Said only that notes may be visible |
| Send part of an order, add tracking                 | V1                     | Saleor, Medusa                                 | Same                                |
| Return with reason, fee and refund total            | V1                     | Medusa                                         | Same                                |
| Discounts: %, amount, free delivery                 | V1                     | Medusa                                         | Same                                |
| Sale price lists                                    | V1                     | Medusa menu entry                              | Same                                |
| Customer page with past orders                      | V1                     | Shopify (in the order), Saleor links           | Same                                |
| Home page pictures, menus, pages                    | V1                     | Shopify and WooCommerce menu entries only      | Same                                |
| Hand-made "looks" and size guides                   | V1                     | Needed by the shop front; not seen in an admin | Looks yes, guides partly            |
| Home with tasks and four numbers                    | V1                     | Vendure; Shopify text                          | Same                                |
| Set-up checklist                                    | V1                     | WooCommerce                                    | Missed                              |
| Staff accounts with roles                           | V1                     | Accounts in Medusa; roles in Shopify text      | Same                                |
| Search everywhere, Ctrl+K                           | V1                     | Medusa, Shopify, Saleor                        | Same                                |
| Quick look at an order from the list                | Next                   | WooCommerce                                    | Missed                              |
| Draft orders                                        | Next                   | Medusa, Saleor                                 | Noted, not planned                  |
| Change an order after purchase, with preview        | Next                   | Vendure                                        | Noted                               |
| Customer groups                                     | Next                   | Vendure                                        | Same                                |
| Buy X get Y                                         | Next                   | Medusa                                         | Same                                |
| Gift cards                                          | Next                   | Saleor, Shopify                                | Same                                |
| Saved views                                         | Next                   | Shopify text                                   | Same                                |
| Translations                                        | Next, if two languages | Saleor                                         | Same                                |
| Order risk level                                    | Later                  | Shopify                                        | Same                                |
| Purchase orders and transfers                       | Later                  | Shopify                                        | Was Next: too early                 |
| Assistant in the admin                              | Later                  | Shopify Sidekick                               | Same                                |

## C5. Ideas, not seen

No shop or admin picture shows these. They are kept apart so nobody takes them for a finding.

- Arabic and right-to-left pages.
- Cash on delivery, with a list of orders to confirm by phone or WhatsApp. Round 1 found this in sources about Tunisia and Morocco. It becomes V1 if ZiwiShop sells there.
- Two-step login and a history of staff actions. Not visible in any picture, but still advised for safety.
- A home-screen line for "sizes running out".
- Pictures of the product on several body sizes.

---

# Round 1 corrected

**Right**

- Size and fit come first; delivery and returns belong on the product page; guest purchase; online returns for guests.
- Free returns are no longer the rule.
- The 30-day price line and the withdrawal link are real, and now seen on live shops.
- Admin: two-column pages, separate states, Ctrl+K, tasks beside numbers.
- Skipping a phone app, try-on and second-hand for a new shop.
- ASKET has no loyalty programme.

**Missed**

- First-order e-mail discount and the announcement bar.
- Sub-category links, card labels, and size choice from the card.
- Campaign pictures inside the listing; switch between model and product view.
- Longer Christmas returns and last order dates, which the admin must be able to schedule.
- A useful empty bag; a set-up checklist; private and customer notes kept apart.
- Student discount; pages that explain the use of AI.
- Open question closed: Mango shows no reviews on the pages we saw.

**Over-rated**

- Reviews as a must-have for opening day.
- "Shop the look", pay in parts and free size exchange as ways to stand out. They are normal.
- Size recommendation tool: two shops.
- Purchase orders and transfers as an early step.

**Under-rated**

- Loyalty: common, but still Later, because it needs repeat customers first.

---

# Could not see

- **Celio and Jules:** refused the visit. Celio's archive copies came out empty, and its App Store listing under the brand is a staff app. Nothing in this report is evidence about Celio.
- **Zara and COS:** no product page. Their "--" cells are unknown, not absent.
- **Bag with products, checkout and account pages** of the 13 shops. Macy's pictures from Baymard are the only checkout seen, and Macy's is a department store.
- **Anything that needs a click:** open menus, filter panels, size guide windows, search suggestions, hover effects on cards.
- **Sticky buy button on phones:** not judged, see "How this was looked at".
- **Video on product pages:** not confirmed anywhere.
- **Phone view:** listing and product at Mango and Gymshark, product only at Les Deux.
- **Live admin systems:** all admin evidence is official pictures and help pages. The admin's own content editor, review handling and role editor were not seen.
- **Country effect:** Gymshark, Represent, Buck Mason and Everlane were seen in their US version, so EU price and withdrawal rules may show differently there.

# Main sources

- Shops: mango.com, gymshark.com, representclo.com, lesdeux.com, buckmason.com, everlane.com, nn07.com, colorfulstandard.com, asket.com (all 2026-12-24).
- Archive copies: https://web.archive.org/web/20260826193641/https://www.uniqlo.com/fr/fr/men/tops?tagFabric=cotton-100 ; https://web.archive.org/web/20261214214848/https://www.uniqlo.com/fr/fr/products/E494734-000/00 ; https://web.archive.org/web/20260818031219/https://www2.hm.com/fr_fr/productpage.1368064001.html ; https://web.archive.org/web/20260515112148/https://www2.hm.com/fr_fr/homme/sport/tout-afficher.html ; https://web.archive.org/web/20260808131211/https://www.cos.com/en-eu/men/trousers/slim-trousers ; https://web.archive.org/web/20261222232115/https://www.zara.com/fr/
- Checkout pictures: https://baymard.com/checkout-usability/benchmark/step-type/cart (and `/account`, `/delivery-options`, `/payment`).
- Admin: https://docs.medusajs.com/user-guide ; https://www.shopify.com/blog/admin-new-look ; https://help.shopify.com/en/manual/shopify-admin/shopify-home ; https://woocommerce.com/document/managing-orders/ ; https://woocommerce.com/document/home-screen/ ; https://docs.vendure.io/current/framework/user-guide ; https://vendure.io/blog/introducing-the-react-admin-dashboard ; Saleor dashboard picture on its public GitHub page.
