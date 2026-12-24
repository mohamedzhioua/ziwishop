# What modern fashion stores offer the shopper

Research leg 1 of 3 for the ZiwiShop rebuild. Date: 2026-12-24.
Scope: the shopper side only. The admin side and the technology are covered by the other two reports.

## Finding first

1. **Size is the centre of a clothes shop.** Fit is the top reason for returns, the top thing shoppers look for in reviews, and the area where most clothing sites fail (82-83% give too little size information, Baymard).
2. **The common core is very stable.** Guest checkout, a size guide, store-stock check, a wishlist, wallets, pay-later, easy online returns and order tracking appear at nearly every leader we could check.
3. **Free postal returns are no longer the norm.** Zara, H&M, Uniqlo, Bershka and Celio charge for some or all postal returns; returning in a store usually stays free. Zalando still offers them free but cut its window from 100 to 30 days.
4. **Browsing beats search for clothes.** In Baymard's clothing tests 90% of participants never used search. Menu, category pages and filters come first.
5. **Reviews split the market.** Celio, H&M, Uniqlo, ASOS and Zalando show product reviews. Zara does not, and usability testers complained about it. A new store has no Zara-size brand to replace that trust.
6. **Mobile is the main shop.** Contentsquare puts mobile at about 78-83% of fashion site visits (its page gives both numbers).
7. **Checkout basics still lose sales.** Average cart abandonment is 70.22%; the top fixable reasons are extra costs (40%), slow delivery (20%), distrust with card data (19%) and forced accounts (18%).
8. **AI is real at the giants, but not needed for a first version.** The Zalando Assistant had 22 million visitors in 2026 and ASOS reports better conversion in try-on tests. Buying _inside_ ChatGPT was tried and pulled back in March 2026.
9. **EU law now shapes the pages.** A withdrawal button (since 19 June 2026), the 30-day lowest price rule, accessibility and cookie consent are visible features, and regulators have fined retailers over some of them.
10. **The gap to close is not flashy features.** It is variant-level stock, size help, honest delivery and returns information, guest checkout and a real returns flow.

## How this was done, and its limits

- **The big storefronts refuse automated reading.** Zara, Celio, H&M, Bershka and Sézane answered 403, Mango 429, Uniqlo and ASOS did not answer, and the Zalando address returned 404. I did not try to get around that.
- **What was used instead:** the retailers' own help, category and product pages as held in a search index; app-store listings; corporate reports; Baymard; law firms; press.
- **Mark `[i]`** means "the retailer's own page, read through the search index, not opened directly". Some of those copies are one to two years old, so prices and fees must be re-checked before anyone copies them.
- **Other sources read only as search extracts,** not opened in full: CNIL, Stripe, A&O Shearman, Coresight, web.dev, Shopify and Google help, Adobe, SCMP, RetailDetail, the FashionUnited pieces on Celio Women and on H&M's digital twins, Digital Commerce 360, and the older Baymard blog pages (luxury, list thumbnails, best practices, misspellings, no-results, guest checkout). The other linked articles and reports were opened.
- **Nobody looked at the live pages with their eyes.** Claims about layout and visual style are therefore the weakest part of this report. A 30-minute manual walk through Zara, Celio, H&M and Uniqlo on a phone would close that gap.
- **Labels:** _measured_ (a study or benchmark), _company-reported_, _vendor_ (someone selling a related product), _opinion_, _unverified_.

**The three smaller brands, and why:**

- **ASKET** (Sweden): one permanent collection, three body lengths per size, cost shown per garment. Shows what a small catalogue with deep product pages looks like.
- **Loom** (France): few products, reviews with public answers, plain writing. Close to the Celio market.
- **Asphalte** (France): pre-order and co-creation with customers. Shows a way to sell with little stock.
- Sézane was the first pick for the third seat, but its site refused reading.

## Feature matrix

Y = confirmed. P = partial, or only in some countries. N = evidence that it is absent. n/a = no own shops. **? = not confirmed, which does not mean absent.** Sources are in the sections below.

| Feature                       | Zara       | Celio | H&M | Mango | Uniqlo                   | Bershka    | ASOS | Zalando | ASKET      | Loom       | Asphalte   |
| ----------------------------- | ---------- | ----- | --- | ----- | ------------------------ | ---------- | ---- | ------- | ---------- | ---------- | ---------- |
| Guest checkout                | Y          | Y     | Y   | Y     | Y                        | Y          | Y    | ?       | ?          | ?          | ?          |
| Product reviews on page       | N          | Y     | Y   | ?     | Y                        | ?          | Y    | Y       | Y          | Y          | ?          |
| Fit rating inside reviews     | N          | ?     | Y   | ?     | Y                        | ?          | P    | P       | ?          | ?          | ?          |
| Model height and size worn    | ?          | Y     | Y   | Y     | ?                        | ?          | Y    | ?       | Y          | Y          | ?          |
| Size guide                    | Y          | Y     | ?   | Y     | Y                        | ?          | Y    | Y       | Y          | Y          | Y          |
| Size recommendation tool      | Y          | ?     | ?   | Y     | Y                        | P          | P    | P       | ?          | ?          | ?          |
| Composition and care          | Y          | Y     | Y   | Y     | ?                        | ?          | ?    | ?       | Y          | Y          | ?          |
| Colour swatches on list cards | P          | ?     | ?   | Y     | Y                        | ?          | ?    | ?       | ?          | ?          | ?          |
| Stock check in a shop         | Y          | Y     | Y   | Y     | Y                        | Y          | n/a  | n/a     | ?          | ?          | ?          |
| Back-in-stock alert           | Y          | ?     | P   | Y     | Y                        | Y          | Y    | Y       | ?          | ?          | ?          |
| Wishlist                      | Y          | P     | Y   | Y     | Y                        | Y          | Y    | Y       | ?          | ?          | ?          |
| Collect in own shop           | Y          | Y     | P   | ?     | Y                        | ?          | n/a  | n/a     | ?          | ?          | ?          |
| Pick-up points                | P          | ?     | ?   | ?     | Y                        | ?          | Y    | P       | ?          | ?          | ?          |
| PayPal                        | Y          | Y     | Y   | Y     | Y                        | ?          | Y    | Y       | ?          | ?          | Y          |
| Apple Pay                     | Y          | Y     | Y   | Y     | Y                        | P (app)    | Y    | ?       | ?          | ?          | ?          |
| Pay later / instalments       | P          | Y     | Y   | Y     | Y                        | P          | Y    | Y       | ?          | ?          | Y          |
| Gift cards                    | Y          | Y     | Y   | Y     | Y                        | Y          | Y    | Y       | ?          | Y          | Y          |
| Free return in shop           | Y          | Y     | Y   | Y     | N (exchange only, UK/DE) | Y          | n/a  | n/a     | ?          | ?          | ?          |
| Fee for some postal returns   | Y          | Y     | Y   | P     | Y                        | Y          | P    | N       | ?          | N          | N          |
| Loyalty programme             | none found | Y     | Y   | Y     | ?                        | none found | Y    | Y       | none found | none found | none found |
| Native app                    | Y          | Y     | Y   | Y     | Y                        | Y          | Y    | Y       | ?          | ?          | Y          |
| Search by photo               | ?          | ?     | Y   | ?     | ?                        | ?          | Y    | Y       | ?          | ?          | ?          |
| AI stylist / assistant        | P          | ?     | ?   | Y     | ?                        | ?          | Y    | Y       | ?          | ?          | ?          |
| Virtual try-on                | Y          | ?     | ?   | ?     | ?                        | ?          | P    | P       | ?          | ?          | ?          |
| Second-hand section           | Y          | ?     | Y   | P     | ?                        | ?          | ?    | Y       | ?          | ?          | ?          |
| Repair or alteration service  | Y          | Y     | ?   | ?     | Y                        | ?          | ?    | ?       | Y          | ?          | Y          |

## 1. Home page and merchandising

- **Two styles exist.** Zara sells through editorial pictures and campaigns; its app listing itself offers "fashion editorials" next to the shop (_company-reported_, https://apps.apple.com/gb/app/zara/id547951480). Celio leads with product families, "nouvelle collection", collaborations and pop-culture licences such as Pokémon and Death Note (_company-reported_ [i], https://www.celio.com/fr-be, https://www.celio.com/fr-fr).
- **The editorial style has a cost.** A 2023 audit found Zara's search, login and bag hard to see on white video slides, and the grid only starting after a screen of scrolling (_opinion_, 2023-09-11, https://www.uxmatters.com/mt/archives/2023/09/usability-audit-of-the-zara-web-site.php).
- **Pictures must lead to products.** 64% of sites give no direct access to the products shown in inspirational images (_measured_, https://baymard.com/research-articles/ecommerce-navigation-best-practice).
- **Carousels are a common mistake.** 31% of sites that use them do it wrong, and mobile carousels should not move by themselves (_measured_, same source). The old ZiwiShop home sliders fall under this.
- **Personalised home feeds are for the largest.** ASOS added a "For You" feed (_company-reported_, https://www.asosplc.com/media/jpgfzvjz/interim-results-for-the-26-weeks-to-1-march-2026.pdf) and Zalando an AI discovery feed (_company-reported_ [i], https://corporate.zalando.com/en/fashion/tracking-future-why-zalando-uniquely-placed-lead-next-era-retail).
- **Small brands keep it simple.** ASKET and Loom show a gift guide, seasonal pieces, a short brand statement, the shop address and a newsletter (_company-reported_, https://www.asket.com/, https://www.loom.fr/).

## 2. Navigation and catalogue structure

- **Gender comes first almost everywhere.** Zara: Woman, Man, Kids, Home, Beauty (_company-reported_ [i], https://www.zara.com/us/en/man-l534.html). ASKET and Loom also split by men and women.
- **Then garment type, with a few curated entries.** Zara's men's menu has "The New" and "Best Sellers" next to coats, blazers and knitwear [i]. Celio adds "Temps forts" and "Vêtements pas chers" [i].
- **Celio is no longer men only.** It launched "Celio Women" in March 2026, first in 27 shops (_press_, https://fashionunited.fr/actualite/mode/pret-a-porter-celio-devient-mixte-et-lance-celio-women/2026030340891).
- **Browsing dominates in clothing.** 100% of participants relied mainly on the menu and browsing; 90% never used search (_measured_, 2024-07-23, https://baymard.com/blog/apparel-search).
- **Usual faults to avoid** (_measured_, updated 2026-10-13, https://baymard.com/research-articles/ecommerce-navigation-best-practice):
  - 79% of sites make a category where a filter would be right, for example jean fits.
  - 51% do not split categories into small groups; shoppers feel lost beyond about 10 choices.
  - 96% do not show where you are in the menu.
  - 22% do not put product categories at the first level of the mobile menu.

## 3. Listing pages

- **Filters seen at the leaders:**
  - H&M: size, colour, fit, length, concept and material, with counts [i] (https://www2.hm.com/content/hmonline/en_us/women/products/dresses.html).
  - Uniqlo: size, colour, price, category, and "online / in store / both" stock [i] (https://www.uniqlo.com/us/en/women/new-arrivals).
  - Celio: price slider and sort were visible; size and colour filters could not be confirmed [i] (https://www.celio.com/fr-fr/c/chemises).
- **Sort:** recommended, newest, price up, price down is the common set. Uniqlo adds "top rated"; Celio defaults to best sellers [i].
- **The size filter matters most.** 39% of participants found on the product page that their item was not available in their size. At Levi's, where the size filter was on top and open, 90% filtered by size first (_measured_, 2024-06-04, https://baymard.com/research-articles/apparel-put-size-filter-near-top-and-expand-for-sidebar-filtering).
- **Swatches:** Mango and Uniqlo show colours on cards [i]. 73% of mobile sites do not show all of them (_measured_, https://baymard.com/research-articles/mobile-ux-ecommerce).
- **Grid density:** Zara offers a "VIEW 1 2 3" switch, which a 2026 critique found poorly labelled (_opinion_, 2026-09-08, https://ixd.prattsi.org/2026/09/design-critique-zara-website-2/). A nice extra, with no proof that it sells more.
- **Loading more products:** Baymard recommends a "Load more" button over endless scroll or page numbers (_measured_, https://baymard.com/blog/ecommerce-ux-best-practices). Celio uses numbered pages [i].
- **Several pictures per card:** Baymard advises at least three thumbnails; 67% of sites do not do it (_measured_, https://baymard.com/blog/secondary-hover-information).

## 4. Search

- **It is second in line for clothes** (section 2), but it still has to work. ASOS says _personalised_ search raised conversion by 140 basis points, about £31m a year (_company-reported_, 2026-11-05, https://www.asosplc.com/media/duwjosx5/fy26-results-rns-final.pdf). That gain belongs to a very large catalogue.
- **Spelling mistakes:** Baymard gives two numbers for sites that do not offer suggestions for misspelled words: 28% in its 2026 mobile article and 69% in an older article (https://baymard.com/research-articles/mobile-ux-ecommerce, https://baymard.com/blog/offer-autocomplete-suggestions-for-misspellings). Use the newer one.
- **No results:** 68% of sites leave the shopper at a dead end (_measured_, older benchmark, https://baymard.com/ecommerce-design-examples/35-no-search-results-page).
- **Photo search is real:** H&M "Visual Search" (https://apps.apple.com/gb/app/h-m-we-love-fashion/id834465911), ASOS "Style Match" in the app (https://www.asos.com/us/customer-care/product-stock/how-does-your-style-match-feature-work [i]) and the Zalando Assistant (https://corporate.zalando.com/en/technology/conversational-tool-lifestyle-agent-how-zalando-assistant-has-grown). A few leaders, not a must.

## 5. Product page

**Pictures**

- 23% of sites still lack images on a human model, and 37% lack "in scale" images (_measured_, updated 2026-03-18, https://baymard.com/research-articles/current-state-ecommerce-product-page-ux).
- Model information is common. Celio: model 1.87 m with the size worn [i] (https://www.celio.com/fr-fr/p/chemise-slim-en-coton-stretch---noir/1049388.html). Mango: 185 cm, wears M [i] (https://shop.mango.com/lk/en/p/men/t-shirts/regular-fit/t-shirt-with-regular-fit-structure_67017728?c=43). H&M, ASOS, ASKET and Loom do it too [i].
- Zalando says richer content (video, creator reviews) brought about 4% more favourites, 3% more bag additions and 2% fewer returns (_company-reported_, 2026-12-07, https://corporate.zalando.com/en/fashion/product-page-reimagined-bringing-together-data-and-inspiration-more-personal-shopping).

**Size**

- Sizes should be buttons, not a drop-down; 57% of sites get this wrong (_measured_, Baymard product page 2026, above).
- 83% of desktop and 87% of mobile clothing sites give too little size information. The ten parts of a good guide include centimetres and inches, conversions, how to measure, and model measurements (_measured_, 2022-07-06, https://baymard.com/research-articles/apparel-size-information).
- Recommendation tools ask a few questions: Zara "Find your size" [i] (https://www.zara.com/us/en/help-center/MySize), Uniqlo MySize Assist with sex, age, height, weight and preferred fit [i] (https://www.uniqlo.com/uk/en/special-feature/mysize-assist), Bershka on some items [i], Mango [i], ASOS Fit Assistant for logged-in shoppers [i].
- Measured effect at Zalando: its size tools prevented 8% of size-related returns in 2025 and 9% in 2026 (_company-reported_, https://corporate.zalando.com/en/about-us/what-we-do/returns-zalando). Useful, not magic.

**Stock**

- Zara shows "few items left", and "coming soon" with an email alert that lasts 15 days [i] (https://www.zara.com/us/en/help-center/ItemsAvailability). It also states that items in the cart are not reserved.
- Uniqlo, Zalando, Bershka and Mango also alert on restock (https://apps.apple.com/gb/app/uniqlo-lifewear/id6503727839, https://apps.apple.com/app/id585629514).
- A counterpoint: in Baymard's luxury tests most shoppers skipped the "notify me" option (_measured_, 2021, https://baymard.com/blog/2021-luxury-ecommerce-benchmark). It is cheap to offer, but do not count on it.
- Store stock on the product page: Zara, Celio, H&M, Uniqlo, Bershka, Mango.

**Reviews**

- With reviews: Celio (one shirt shows 1,497 [i]), H&M with "true to size" and length ratings [i], Uniqlo with a fit scale and the reviewer's height and weight [i] (https://www.uniqlo.com/us/en/products/E424873-000/00/reviews), ASOS from verified buyers with moderation [i] (https://www.asos.com/customer-care/product-stock/how-do-product-reviews-work), Zalando [i] (https://partner.zalando.com/university/article/ratings-and-reviews-on-zalando), ASKET and Loom [i].
- **Without reviews: Zara.** One usability paper says 100% of its test users were disappointed by this (_opinion_, undated, small test, https://www.zionandzion.com/download/white-paper/AnEvaluationofZaraE-CommerceUX.pdf). For Mango and Bershka no reviews were seen, but absence is not proven.
- **Why it matters:** in reviews shoppers look first for size accuracy and fit (48%), then quality over time (43%), then problems (40%) (_measured_, 1,922 US shoppers, 2026-06-12, https://baymard.com/research-articles/apparel-and-accessories-quantitative-ux-insights-2026).
- ASOS links wider review coverage (+13 points) with a lower return rate, among other causes (_company-reported_, FY26 results).

**Composition, origin, similar items**

- Mango shows composition, care and country of manufacture [i]; Zara gives composition by part [i].
- ASKET shows cost, CO2, water and energy per garment [i] (https://www.asket.com/us/mens/t-shirts/lightweight-t-shirt-white).
- Outfit suggestions are growing: ASOS has at least one outfit on 90% of eligible products, up from 57% (_company-reported_, FY26 results).

**Delivery and returns on the page**

- 60% of shoppers look for the return policy on the product page; 44% of sites do not show or link it there (_measured_, Baymard product page 2026).

## 6. Cart and checkout

**Why shoppers leave** (_measured_, updated 2026-10-28, https://baymard.com/lists/cart-abandonment-rate):

| Reason                                | Share |
| ------------------------------------- | ----- |
| Extra costs too high                  | 40%   |
| Delivery too slow                     | 20%   |
| Did not trust the site with card data | 19%   |
| Had to create an account              | 18%   |
| Checkout too long or complicated      | 17%   |
| Errors or crashes                     | 17%   |
| Return policy not good enough         | 13%   |
| Could not see the total up front      | 12%   |
| Not enough payment methods            | 9%    |

- **Form length:** the average US checkout shows 23.48 form elements; 12-14 is enough (same source).
- **Guest checkout** is confirmed at Zara, Celio, H&M, Mango, Uniqlo, Bershka and ASOS [i]. 62% of sites do not make it the most visible choice (_measured_, https://baymard.com/blog/current-state-of-checkout-ux). Offer the account _after_ the order.
- **Zara's guest model is a good one to copy:** a "Manage your order" link in the emails lets guests track, cancel and return [i] (https://www.zara.com/us/en/help-center/OnlinePurchases).
- **Wallets and pay-later:**
  - Celio: card, PayPal, Apple Pay, gift card, Alma instalments from €50 [i] (https://www.celio.com/fr-fr/service-client/conditions-generales/terms.html).
  - Uniqlo UK: cards, gift card, PayPal, Klarna, Apple Pay, Google Pay [i].
  - ASOS: the same plus Clearpay [i].
  - Mango: cards, PayPal, Klarna and others by country [i].
  - Stripe reports large gains from showing Apple Pay early, but it sells the product (_vendor_, https://stripe.com/blog/testing-the-conversion-impact-of-50-plus-global-payment-methods).
  - Since 20 November 2026 EU consumer-credit rules cover most third-party pay-later offers, so use a provider and let it carry the checks (_law firm_, https://www.aoshearman.com/en/insights/buy-now-pay-later-impact-of-the-new-eu-consumer-credit-directive).
- **Delivery:**
  - Zara: free to shop; home from £2.95 in the UK [i].
  - Celio: free from €49, free 2-hour shop pick-up, charged only once the shop confirms the item [i] (https://www.celio.com/fr-fr/faq-delivery.html).
  - Uniqlo UK: free from £50, free shop pick-up [i].
  - ASOS: next day, click and collect, pick-up lockers [i].
- **Show a date, not a speed.** 48% of sites still show "3-5 days" instead of a delivery date (_measured_, updated 2026-11-03, https://baymard.com/research-articles/current-state-of-checkout-ux).
- **Phone number:** 68% are reluctant to give it, so explain why it is needed (same source).
- **Address help:** 54% of mobile sites have no address lookup (_measured_, Baymard mobile 2026).
- **Gifts:** Zara offers a gift receipt, paid gift packaging and gift cards [i] (https://www.zara.com/us/en/help-center/GiftReceipt).

## 7. Account and loyalty

- **Common account content:** orders and tracking, returns started online, favourites, saved addresses. Zara links shop purchases to the account with a QR code and stores e-receipts (https://apps.apple.com/gb/app/zara/id547951480).
- **Loyalty is common, but not universal:**
  - Celio "be+": free; points for purchases, sign-up and visits; a voucher at 150 points; Bronze, Silver and Gold [i] (https://www.celio.com/fr-fr/programme-de-fidelite.html). One coupon site says the older Celio+ closed.
  - H&M: points, with a Core and a Plus level [i].
  - Mango Style Club: replaced "Mango Likes You", which had more than 42 million members in 16 countries (_company-reported_ [i], https://mangofashiongroup.com/en/w/mango-lanza-mango-style-club-su-renovado-club-de-fidelización-con-nuevas-ventajas-exclusivas).
  - ASOS.WORLD: 5.6 million members, 4.8 million of them in the UK. Tier 3 members ordered 16% more often than comparable customers (_company-reported_, FY26 results).
  - Zara: no programme was found.
- **Why people do not join:** they do not shop there often enough (38%) or fear too many emails (31%) (_measured_, Baymard 2026). A young shop with few repeat buyers gains little from points.

## 8. After purchase

| Retailer  | Window                                             | Return cost                                                           | Source                                                                                                                                                                                                 |
| --------- | -------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Zara      | 30 days                                            | Shop free. Drop-off: US $4.95, Austria €3.95, Ireland €1.95, UK £2.95 | [i] https://www.zara.com/us/en/help-center/HowToReturn ; Which? 2024                                                                                                                                   |
| Celio     | FAQ says 30 days, product pages say 90             | Shop free. Post paid by the customer                                  | [i] https://www.celio.com/fr-be/faq-refund.html                                                                                                                                                        |
| H&M UK    | 30 days, sale items 14                             | Shop free. Post £2.99 (page over a year old)                          | [i] https://www2.hm.com/en_gb/customer-service/returns.html                                                                                                                                            |
| Mango UK  | 30 days on most country pages; longer at Christmas | Shop and post office free. Home collection £1.95                      | [i] https://shop.mango.com/gb/en/help/returns/return-home-pickup                                                                                                                                       |
| Uniqlo UK | 30 days                                            | £2.95 per label. Shops exchange only                                  | [i] https://faq-uk.uniqlo.com                                                                                                                                                                          |
| Bershka   | 30 days                                            | Shop free. Drop-off mostly €1.95-2.95, home €3.95                     | [i] https://www.bershka.com/be/en/shopping-guide.html                                                                                                                                                  |
| ASOS UK   | 28 days                                            | Free, but £3.95 for high returners and for guests                     | [i] https://www.asos.com/customer-care/returns-refunds/what-is-your-returns-policy/ ; https://www.which.co.uk/news/article/asos-updates-returns-policy-with-new-personal-return-rate-tool-a6tF27Z9yym1 |
| Zalando   | 30 days (was 100)                                  | Free                                                                  | [i] https://www.zalando.co.uk ; https://www.retaildetail.eu/news/fashion/zalando-expands-shorter-return-period-to-belgium/                                                                             |
| Loom      | 30 days                                            | Free                                                                  | [i] https://www.loom.fr                                                                                                                                                                                |

- **The move to charging is confirmed.** In 2024 more than half of the 20 biggest UK online fashion shops had no free postal returns (_measured_, https://www.which.co.uk/news/article/more-than-half-of-online-fashion-retailers-dont-offer-free-postal-returns-afmn53B2oQRa).
- **But free returns still sell.** 51% of British adults say return policies have influenced where they buy, and among those 72% name free returns (_measured_, 2,081 adults, September 2025, https://yougov.com/en-gb/articles/53017-free-returns-and-flexibility-what-uk-shoppers-expect-from-retailer-return-policies).
- **How big returns are:** Zalando says about 50% of ordered items come back, and size and fit account for up to half of returns (_company-reported_, Zalando pages above). Coresight estimated 24.4% for US online clothing, with size and fit named by 53% (_measured_, 2023, https://coresight.com/research/the-true-cost-of-apparel-returns/).
- **Showing shoppers their own return rate worked for ASOS:** about 1 point off the return rate in each month it was active (_company-reported_, H1 results).
- **Exchanges are weak even at the leaders.** ASOS only introduced them in its 2026 financial year. ASKET offers free exchanges. A clean size-exchange flow is a real chance to stand out.
- **Messages:** order updates go by email at Zara and Mango [i]. Mango UK offers WhatsApp for support [i] (https://shop.mango.com/gb/en/help/contact).

## 9. Mobile

- **Share of visits:** about 78-83% for fashion (_measured by a vendor_, 2026 benchmark; the page shows 78% in a heading and 83% in the text, https://contentsquare.com/ja-ja/blog/retail-fashion-five-benchmark-data/).
- **Most mobile sites are weak:** 75% rate "mediocre"; one site rates "good" (_measured_, updated 2026-07-14, https://baymard.com/research-articles/mobile-ux-ecommerce).
- **All eight big retailers have an app.** What the apps add over the site:
  - Zara Store Mode: buy from one shop and collect in 2 hours, find the item on the shop map, book a fitting room [i] (https://www.zara.com/br/en/help-center/StoreMode).
  - H&M: scan a tag to see other sizes; in-store mode for favourites.
  - Uniqlo: scan a barcode for stock and reviews.
- **The value of an app is in repeat buyers.** ASOS says customers who joined through the app are worth nearly double those who joined on the web (_company-reported_, H1 results). App users may simply be keener shoppers.
- **Installable web app (PWA):** Mainline Menswear reported 55% higher conversion than its ordinary site (_vendor case study_, https://web.dev/case-studies/mainline-mensware).

## 10. Countries, languages, currencies

- **The giants localise deeply.** The Zara app has 45 languages including Arabic and Hebrew; H&M 26 including Arabic; Bershka 40 including Arabic; Zalando 23, without Arabic in its listing (app listings above).
- **Arabic, right to left:** Zara runs Arabic help pages for Saudi Arabia, the UAE, Qatar and Oman [i] (https://www.zara.com/sa/ar/help-center/DeliveryMethods).
- **Payment follows the country.** Klarna appears at Bershka in Austria and Germany but not in Sweden, Denmark or Belgium [i]. H&M offers cash on delivery in Malaysia and India, not to guests [i]. Mango lists it in Estonia [i].
- **Cash on delivery in North Africa and the Middle East** is still large, but the shares quoted (40% to 85%) come from vendor blogs and disagree (_unverified_).
- **A small brand can start with one country.** Loom has French and English in euros. Celio's French terms cover mainland France only [i].

## 11. Trust and law the shopper sees

These apply when selling to consumers in the EU. **The country ZiwiShop will sell in decides which of them bind.** This is research, not legal advice.

- **Withdrawal button, since 19 June 2026.** A clearly visible "withdraw from contract here" function, a confirm step, and a receipt by email. No login may be required (_law firm_, https://www.klgates.com/New-EU-Withdrawal-Button-Requirement-Practical-Implications-and-Recommendations-for-US-and-Global-Online-Sellers-7-8-2026). ASKET already has "Withdraw Purchase" in its footer.
- **30-day lowest price.** A discount must be measured against the lowest price of the last 30 days. Poland fined Zalando nearly 31 million zloty and Temu close to 6 million in January 2026; Zalando said it would appeal (_press_, https://notesfrompoland.com/2026/01/15/poland-fines-zalando-and-temu-e8-8m-over-discount-manipulation/). The shop therefore has to keep a price history from day one.
- **Accessibility.** The European Accessibility Act covers online shops. Very small service firms (under 10 staff and up to €2 million turnover) are exempt. In June 2026 a French court ordered Carrefour to make its site and app accessible within six months, or pay €500 a day (_vendor summary_, https://www.levelaccess.com/blog/eaa-compliance-in-2026-how-enforcement-has-evolved-and-what-to-expect-next/). Czech fines were €800-1,000.
- **Cookies.** France fined Shein €150 million in September 2025: trackers were set before consent, and "refuse all" did not work (_regulator_, https://www.cnil.fr/en/cookies-placed-without-consent-shein-fined-150-million-euros-cnil).
- **Product safety details.** Listings need the maker's name, postal address and electronic contact (_vendor help page_, https://help.shopify.com/en/manual/international/gpsr).
- **AI labels.** Since 2 August 2026 people must be told when they talk to an AI, and synthetic images have marking rules (_law firm_, https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force). How this applies to AI product photos was not settled by the sources.

## 12. Newer things, 2025-2026: real or announcement?

| Thing                             | Verdict                                       | Evidence                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI assistant                      | **Real and used at Zalando.** Early elsewhere | 22 million visitors in 2026, 29 markets (_company-reported_, Zalando 2026-11-11). Mango Stylist launched July 2025 in nine markets (https://www.digitalcommerce360.com/2025/07/08/mango-new-stylist-assistant-conversational-ai/). Usage at Mango and Zara was not found                                                                                             |
| Virtual try-on                    | **Real, still being tested**                  | Zara: live in its app, with an avatar from two photos (https://retailtechinnovationhub.com/home/2026/2/6/from-your-phone-to-your-front-door-shopping-zaras-ai-powered-fitting-room). ASOS: tests show higher conversion and a "directional" fall in returns; extended in October 2026 to UK womenswear. Zalando: jeans. No independent study was found               |
| AI-made model pictures            | **Real, spreading, sensitive**                | H&M announced digital twins of 30 models in 2025; Mango and Zalando use AI imagery (https://fashionunited.com/news/fashion/h-m-turns-to-ai-digital-twins-in-new-campaign-as-fashion-grapples-with-blurred-realities/2025070466982, https://www.scmp.com/lifestyle/fashion-beauty/article/3373393/money-over-models-big-fashion-brand-contracts-seek-range-ai-rights) |
| Second-hand                       | **Real but small**                            | 0.8% of H&M Group turnover in 2025, up 31% on 2024 (_company-reported_, https://hmgroup.com/wp-content/uploads/2026/03/HM-Group-Annual-and-sustainability-report-2025.pdf). Zara Pre-Owned runs in many European countries and the US. Mango is a US pilot                                                                                                           |
| Repair                            | **Real, tied to shops**                       | RE.UNIQLO Studio: 75 shops in 22 countries and regions (_company-reported_ [i], https://www.uniqlo.com/jp/ja/contents/corp/press-release/2026/10/26101411_news.html)                                                                                                                                                                                                 |
| Live shopping                     | **Mostly unproven in Europe**                 | Zara announced it for Europe and the US in 2024; no results were found. Zalando lists live videos in its app                                                                                                                                                                                                                                                         |
| Buying inside ChatGPT             | **Tried and pulled back**                     | OpenAI moved checkout back to merchants in March 2026. Walmart said items sold inside the chat converted three times worse than click-outs (_press_, https://www.modernretail.co/technology/what-went-wrong-with-chatgpts-instant-checkout/)                                                                                                                         |
| Being _found_ through AI          | **Real and growing from a small base**        | Adobe reports AI traffic to US retail sites up 71% in September 2026 and converting 90% better (_vendor_ [i], https://business.adobe.com/blog/ai-traffic-higher-revenue-per-visit-retail-holiday). ASOS launched in ChatGPT in May 2026 and sells on its own site (https://www.asosplc.com/news-and-media/latest-news/asos-launches-asos-stylist-app-in-chatgpt/)    |
| Google's shared cart and checkout | **US first**                                  | The help page says select US merchants; Canada, Australia and the UK come later (https://support.google.com/merchants/answer/16837055)                                                                                                                                                                                                                               |

**What this means for ZiwiShop:** clean, structured product data and a product feed are cheap and help both Google and AI assistants. A chat assistant or try-on is not needed to be credible.

## Table stakes, differentiators, skip

For a new mid-size clothes store. "Table stakes" means a shopper would notice it missing.

### Table stakes (first version)

| Item                                                                                   | Evidence that put it here                                      |
| -------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Menu by gender, then garment type, plus New and Sale                                   | Every retailer checked; 90% of clothing testers never searched |
| Filters for size, colour, price and fit, size first and open, with only in-stock sizes | 39% hit an unavailable size on the product page                |
| Sort: recommended, newest, price up and down                                           | H&M, Uniqlo, Celio                                             |
| Colour swatches and several photos on cards                                            | Mango, Uniqlo; Baymard                                         |
| Search with suggestions, typo tolerance and a helpful empty page                       | Needed as a fallback; 68% dead ends                            |
| Stock per size _and_ colour, sold-out sizes shown, "few left"                          | Zara and others; basis for everything else                     |
| Size buttons, a real size guide in cm, model height and size worn                      | 57% and 83% of sites fail here                                 |
| Composition, care, origin and maker contact                                            | Mango, Zara; EU product-safety rules                           |
| Reviews from real buyers with a fit rating                                             | 48% look for fit in reviews; Zara's absence criticised         |
| Delivery cost, delivery date and return policy on the product page                     | 60% look for it there; extra costs are the top exit reason     |
| Wishlist and back-in-stock email                                                       | Nearly all leaders; low cost                                   |
| Guest checkout, account offered afterwards                                             | 7 of 8 big retailers confirmed; 18% leave over forced accounts |
| Card, PayPal, Apple Pay, Google Pay                                                    | The usual set at the leaders                                   |
| Home delivery plus a pick-up option, free above a threshold                            | Celio €49, Uniqlo £50                                          |
| Promo codes and a clear total from the cart on                                         | 12% leave because they cannot see the total                    |
| Order tracking and returns started online, for guests too                              | Zara's email link model                                        |
| Order emails: confirmed, shipped, delivered, refunded                                  | Everyone checked                                               |
| Mobile first                                                                           | 78-83% of visits                                               |
| Legal set: cookie choice, 30-day price, withdrawal button, accessible pages            | EU rules, with fines on record                                 |

### Differentiators (choose two or three)

| Item                                                             | Why                                                                   |
| ---------------------------------------------------------------- | --------------------------------------------------------------------- |
| **Free, easy size exchange**                                     | Leaders are weak here; fit is the main return reason                  |
| **Simple size recommender** (height, weight, usual fit)          | Six leaders have one; Zalando reports 8-9% fewer size-related returns |
| **"Complete the look"** made by hand in the admin                | ASOS has outfits on 90% of eligible products                          |
| **Radical product honesty** (cost, origin, durability)           | ASKET and Loom stand out with it                                      |
| **Arabic and French from the start**, if the market calls for it | Zara, H&M and Bershka support Arabic                                  |
| Pay in instalments through a provider                            | Common, but regulated since November 2026                             |
| Gift cards and gift receipt                                      | Common at the leaders; easy second step                               |
| Clean product feed for Google and AI assistants                  | Cheap; discovery is growing                                           |

### Skip for a first version

| Item                                 | Why                                                                 |
| ------------------------------------ | ------------------------------------------------------------------- |
| Native app                           | Pays off with repeat buyers; a fast mobile site comes first         |
| Virtual try-on and AI stylist        | Costly, still in testing even at ASOS                               |
| Points and tiers                     | 38% do not join because they shop too rarely                        |
| Second-hand section                  | 0.8% of turnover at H&M                                             |
| Live shopping                        | No European results found                                           |
| Checkout inside AI chats             | Pulled back in March 2026                                           |
| Personalised home feed               | Needs traffic and data a new shop does not have                     |
| Photo search                         | Only a few giants; search is second in line for clothes             |
| Shop stock check and collect in shop | Table stakes _only if_ ZiwiShop has a physical shop                 |
| Many countries and currencies        | Start with one market, but keep the design ready for more languages |

### Compared with the old ZiwiShop (from the brief, the code was not read)

- **Keep and improve:** category menu, filters, sort, autocomplete, sizes, cart, checkout, order history, PayPal and card.
- **Change:** home sliders into static sections; size and stock tracked per colour; account made optional.
- **Missing from the brief's list:** reviews, size guide, wishlist, guest checkout, returns, order tracking, delivery choices, price history, legal pages.
- **Nice to keep, not a selling point:** dark mode. No source showed a fashion leader promoting it.

## Questions the plan must settle first

1. Which country does the shop sell in? It decides payment methods, language, delivery and which laws apply.
2. Is there, or will there be, a physical shop? It decides store stock and pick-up.
3. Men, women, or both? It decides the whole menu.

## Could not verify

- The look and layout of the live Zara, Celio, H&M, Mango, Uniqlo, Bershka, ASOS and Zalando pages, including photo counts, zoom, video, quick add and mini-cart style.
- Whether Mango and Bershka show product reviews.
- Whether Zalando allows guest checkout, and whether it takes Apple Pay today (it dropped it in 2019).
- Whether Celio has a size recommender or a back-in-stock alert, and which return window is right, 30 or 90 days.
- H&M's current UK return fee. Its own page (over a year old) says £2.99; press in January 2025 said £2.95 for members too.
- H&M member numbers; sources give between 100 and 150 million and more.
- Why Zara shows no reviews. No statement from Zara was found.
- Official mobile and app shares for ASOS and Zalando. Only third-party estimates were found.
- Usage of Zara's try-on and assistant. No figures were found.
- The full Baymard clothing benchmark, which is behind a paywall.
- Current Pull&Bear terms. An indexed page says drop-off returns are free, unlike Bershka, but the country and date are unclear.
- The start date of the EU product-safety rules (believed to be 13 December 2024); not confirmed from an official page here.
- Baymard's pages sometimes give different numbers for the same point (for example 28% and 69% on misspelled searches). The newer article was preferred.
