# Leg 2: the admin dashboard and the operations behind a modern clothing store

Research date: 2026-12-24. Scope: back-office and operations only. The storefront and the technology choice belong to the other two legs.

**How to read the labels.** Every factual claim carries one label.

| Label            | Meaning here                                                   |
| ---------------- | -------------------------------------------------------------- |
| measured         | Survey, official statistic, or the text of a law I read        |
| company-reported | A company's own numbers about itself                           |
| vendor           | Product documentation or marketing by the maker of the product |
| opinion          | A person's or a law firm's view                                |
| unverified       | Secondary, conflicting, or unsourced figure                    |

"(excerpt)" means I saw the claim in a search extract of that page, not by reading the full page. Paragraphs marked **Recommendation** are my own conclusions, not sourced facts.

---

## Finding first

1. The unit of a clothing shop is the **variant** (one size in one colour), not the product. Every system studied puts SKU, barcode and stock on the variant, and stock is also split by location.
2. Stock is not one number. Leaders separate _on hand_, _available_, _committed/reserved_, _unavailable_ and _incoming_, and they keep a history of movements.
3. An order has **several independent states** (order, payment, fulfilment, return). Two yes/no flags cannot describe a partly shipped, partly refunded order.
4. Returns are a core module for fashion, not an extra. The EU environment agency estimates 20% of clothing bought online in Europe comes back, about 70% of it for fit or style.
5. In the EU, two legal rules shape the admin directly: the **30-day lowest prior price** for any announced discount, and the **online withdrawal function**, mandatory since 19 June 2026.
6. I found no built-in 30-day price history in the big platforms, only add-ons. A new build should record price history from the first day.
7. France and North Africa need different operations. France is cards, wallets and pick-up points. Tunisia and Morocco are led by cash on delivery, which adds phone or WhatsApp confirmation, refused parcels and courier cash reconciliation.
8. Granular staff permissions and an audit log are standard at Shopify, but in Medusa both need a paid enterprise licence.
9. The leaders' admin screens look alike: a home page with a few KPIs plus "work to do", list pages with filters and saved views, two-column detail pages with a timeline, and Ctrl+K search.
10. AI inside the admin is now real use, not a demo: Shopify says its assistant built about two thirds of all new automations in Q3 2026. It is still a later step for a new shop.

---

## Module map of a complete fashion back-office

"Which products have it" lists only what I could confirm. Absence from the list does not prove absence from the product.

| Module                             | What it does                                               | Level                                          | Confirmed in                                                |
| ---------------------------------- | ---------------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------- |
| Home / overview                    | KPIs for a period plus open tasks                          | Standard                                       | Shopify                                                     |
| Catalogue: products and variants   | Options, variant grid, SKU, barcode, price, media          | Standard                                       | Shopify, Medusa, Saleor, Vendure, commercetools, Salesforce |
| Attributes / product types         | Fit, fabric, neckline, gender, age group                   | Standard                                       | Shopify (category metafields), Saleor, commercetools        |
| Categories and collections         | Tree plus manual and rule-based groups                     | Standard                                       | Shopify, Medusa, commercetools, Salesforce                  |
| Import, export, bulk edit          | CSV files and a spreadsheet-like editor                    | Standard                                       | Shopify, Medusa                                             |
| Price lists / catalogues           | Prices per currency, country or customer group, with dates | Standard for multi-country, otherwise advanced | Shopify, Medusa, Salesforce (price books), commercetools    |
| Price history (30-day low)         | Proof of the legal reference price                         | Legally needed in the EU, but an add-on        | Third-party apps only                                       |
| Inventory                          | Stock per variant and location, movements                  | Standard                                       | Shopify, Medusa, Saleor, Vendure                            |
| Transfers, purchase orders, counts | Moving, ordering and counting goods                        | Advanced                                       | Shopify                                                     |
| Orders                             | Payment, fulfilment, timeline, edits, notes                | Standard                                       | All studied                                                 |
| Draft / manual orders              | Phone, chat or shop orders                                 | Standard                                       | Shopify, Medusa, Saleor                                     |
| Returns and exchanges              | Request, receive, inspect, refund or swap                  | Standard for fashion                           | Shopify, Medusa, Saleor; WooCommerce via extensions         |
| Claims                             | Wrong or faulty item, separate from a return               | Advanced                                       | Medusa                                                      |
| Customers and segments             | Profiles, groups, consent, privacy requests                | Standard                                       | Shopify, Medusa, commercetools                              |
| Promotions                         | Codes, automatic, buy X get Y, free shipping               | Standard                                       | Shopify, Medusa, commercetools, Saleor                      |
| Gift cards and store credit        | Stored value                                               | Next step                                      | Shopify, Medusa, BigCommerce (store credit)                 |
| Loyalty points and tiers           | Points, VIP levels                                         | Advanced, usually an app                       | Apps                                                        |
| Content and campaigns              | Home page, landing pages, menus, scheduling                | Standard                                       | Shopify, Salesforce; Saleor (pages and menus)               |
| Merchandising                      | Manual order in a category, sorting rules, synonyms        | Standard (manual order), advanced (rules)      | Shopify, Salesforce                                         |
| Settings: payment, tax, shipping   | Providers, zones, rates, locations                         | Standard                                       | Shopify, Medusa                                             |
| Analytics                          | Sales, stock and return reports, live view                 | Standard, with advanced depth                  | Shopify                                                     |
| Staff and roles                    | Granular permissions                                       | Standard                                       | Shopify, Saleor, commercetools; Medusa with paid licence    |
| Audit log                          | Who changed what                                           | Standard at the leaders                        | Shopify, commercetools; Medusa with paid licence            |
| Notifications                      | Email, SMS, WhatsApp templates                             | Standard                                       | Shopify                                                     |
| Automation                         | Trigger, condition, action                                 | Advanced                                       | Shopify Flow                                                |
| AI assistant                       | Text, images, questions, bulk changes                      | New                                            | Shopify, BigCommerce, commercetools                         |

---

## 1. Catalogue for fashion

**What they offer**

- Shopify allows up to 2,048 variants and 3 options per product, 250 media items per product, and one media item per variant (vendor, [Shopify: adding variants](https://help.shopify.com/en/manual/products/variants/add-variants)).
- Variants can be published or hidden one by one per sales channel, so a colour can be withdrawn without deleting it (vendor, [Shopify: variants](https://help.shopify.com/en/manual/products/variants)).
- Shopify gives each product one standard category. The category brings ready attributes. For shirts these are size, neckline, sleeve length, fabric, age group, target gender, clothing features and colour. Colour values can show as swatches, and return reasons follow the category (vendor, [Shopify: product category](https://help.shopify.com/en/manual/products/details/product-category)).
- Salesforce models base products, _variation groups_ and variations. A variation group is the "one colour, all sizes" level that fashion teams work with (vendor, [Salesforce Trailhead](https://trailhead.salesforce.com/content/learn/modules/agentforce-commerce-for-b2c-merchandisers-new/build-and-configure-your-storefront)).
- Collections are filled automatically by conditions, by hand, or by a mix that includes exclusions and nested collections (vendor, [Shopify: collections](https://help.shopify.com/en/manual/products/collections)).
- Scheduled publishing works on products, but the product must be _Active_ on the date, and single variants cannot be scheduled (vendor, excerpt, older page, [Shopify: future publishing](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/future-publishing)).
- CSV import and export covers title, description, category, tags, status, SKU, barcodes, options, price, compare-at price, cost, stock, weight, images with alt text, SEO title (70 characters) and SEO description (320) (vendor, [Shopify: product CSV](https://help.shopify.com/en/manual/products/import-export/using-csv)).
- Medusa's bulk editor is a spreadsheet inside the admin for variant prices, variant stock, price lists and shipping prices, with drag-to-fill and undo (vendor, [Medusa: bulk editor](https://docs.medusajs.com/user-guide/tips/bulk-editor)).
- Translations: Medusa translates products and variants in bulk or on the product page, from v2.12.3 (vendor, [Medusa: translations](https://docs.medusajs.com/user-guide/settings/translations)). Shopify's app auto-translates into up to 8 extra languages, but not URL handles (vendor, excerpt, [Shopify: automatic translation](https://help.shopify.com/en/manual/international/languages/translate-adapt-app/automatic-translation)).
- Size charts: Shopify's developer docs use a structured `size_chart` record (chest, waist, length) as an example of custom content. Ready-made size charts mostly come from apps (vendor, excerpt, [Shopify: metaobjects](https://shopify.dev/docs/apps/build/metaobjects)).

**Prices**

- Medusa has two price-list types: _Sale_ (temporary) and _Override_ (permanent for a customer group). Both have draft/active status, start and end dates, and prices per currency and region (vendor, [Medusa: price lists](https://docs.medusajs.com/user-guide/price-lists/create)).
- Shopify shows a sale by setting a higher _compare-at price_, per product or per variant (vendor, [Shopify: sale pricing](https://help.shopify.com/en/manual/products/details/product-pricing/sale-pricing)).

**The EU 30-day rule**

- France: article L112-1-1, in force since 28 May 2022. Any announced reduction must refer to the lowest price of the previous 30 days. For successive reductions in one period, the reference stays the price before the first reduction (measured, excerpt; the site refused a direct read, [DGCCRF, 25/08/2026](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/annonces-de-reduction-de-prix-ce-que-vous-devez-savoir)).
- The EU Court ruled on 26 September 2024 that the advertised percentage itself must be calculated on that 30-day low. Printing the low price in small text is not enough (opinion, law-firm summary, excerpt, [Baker McKenzie](https://insightplus.bakermckenzie.com/bm/international-commercial-trade/european-union-the-cjeu-confirms-that-a-price-reduction-must-be-calculated-based-on-the-lowest-price-in-the-last-30-days)).
- Platform support is by add-ons such as [Omnibus Pricing for Shopify](https://apps.shopify.com/omnibus-price) and [Amasty Price History for Adobe Commerce](https://commercemarketplace.adobe.com/amasty-module-price-history.html) (vendor, excerpt). Shopify's own sale-price page does not mention the rule.

**Other legal product fields in the EU**

- Fibre composition must be clearly visible before purchase, "including in cases where the purchase is made by electronic means" (measured, law text from 2011, [Regulation 1007/2011, art. 16](https://www.legislation.gov.uk/eur/2011/1007/article/16/adopted)).
- Since 13 December 2024 an online offer must show the manufacturer's name and postal and electronic address, plus an EU responsible person if the maker is outside the EU (opinion, excerpt, [Ecommerce Germany guide](https://ecommercegermany.com/blog/gpsr-general-product-safety-regulation/); official material: [EU Safety Gate Q&A](https://webgate.ec.europa.eu/safety/consumers/consumers_safety_gate/obligationsForBusinesses/documents/Q&A.pdf)).

**Standard vs advanced.** Standard: variants, SKU, barcode, attributes, collections, draft/active, CSV, compare-at price, SEO fields. Advanced: price lists per country, scheduled launches, translations, price-history proof.

**Recommendation.** Use three levels: product (style), colour, and variant (colour plus size). Attach photos to the colour. This matches how fashion is photographed, merchandised and sold, and avoids uploading the same photos for every size.

---

## 2. Inventory

- Shopify's states are _on hand_ (everything at the location), _available_ (sellable), _committed_ (set aside for orders), _unavailable_ (damaged, quality control, safety stock) and _incoming_ (vendor, [Shopify: inventory states](https://help.shopify.com/en/manual/products/inventory/managing-inventory-quantities/inventory-states)).
- Vendure gives the clearest formula: **saleable = on hand - allocated - out-of-stock threshold**. A negative threshold allows back-orders. Its movement types are _Allocation_, _Sale_, _Cancellation_, _Release_ and _StockAdjustment_ (vendor, [Vendure: stock control](https://docs.vendure.io/guides/core-concepts/stock-control/)).
- **When stock is reserved.** Shopify holds stock when payment starts, for several minutes, then deducts it when payment succeeds (vendor, excerpt, 2026, [Shopify Engineering](https://shopify.engineering/scaling-inventory-reservations)). Medusa creates the reservation at purchase and removes it at fulfilment (vendor, [Medusa: reservations](https://docs.medusajs.com/user-guide/inventory/reservations)). WooCommerce holds stock for unpaid orders for a set number of minutes (vendor, [WooCommerce settings](https://woocommerce.com/document/configuring-woocommerce-settings/products/)).
- **Several locations.** Saleor chooses the warehouse by fixed order or by highest stock, and one order line can draw from several warehouses (vendor, [Saleor: stock allocation](https://docs.saleor.io/developer/stock/stock-allocation)).
- **History.** Shopify shows 180 days of adjustments per variant and uses a report for older ones (vendor, excerpt, [Shopify: adjustment history](https://help.shopify.com/en/manual/products/inventory/managing-inventory-quantities/adjustment-history)).
- **Transfers.** Stages are ready to ship, in transit and transferred, with partial receiving and barcode scanning (vendor, [Shopify: transfers](https://help.shopify.com/en/manual/products/inventory/inventory-transfers)). A purchase order is only _Draft_ or _Ordered_; receiving is tracked on the linked transfer (vendor, excerpt, [Shopify: purchase orders](https://help.shopify.com/en/manual/inventory-and-locations/purchase-orders/viewing-purchase-orders)).
- **Counts.** The Fall 2026 edition lists stock counts in the admin and scheduled counts in the point of sale (vendor, [Shopify Fall '26](https://www.shopify.com/editions/fall2026)).
- **Alerts.** WooCommerce has built-in low-stock and out-of-stock emails (vendor, same settings page as above). Shopify offers a low-stock automation template (vendor, excerpt, [Flow examples](https://help.shopify.com/en/manual/shopify-flow/getting-started/workflow-examples)).
- **Back-orders.** Shopify has a "continue selling when out of stock" switch (vendor, excerpt, [Shopify](https://help.shopify.com/en/manual/products/inventory/setup/selling-when-out-of-stock)). Saleor has no back-order status and models it as a second "supplier" warehouse (vendor, [Saleor: backorders](https://docs.saleor.io/recipes/backorders)).
- **What the class leader does.** Inditex's SINT system fills online orders from both store stockrooms and online stockrooms, and RFID helps staff locate items and speeds up stocktaking (company-reported, [Inditex](https://www.inditex.com/itxcomweb/es/en/group/our-approach)).

**Recommendation.** Store stock as a ledger: every change is a row with variant, location, quantity, reason, person and linked order. The current level is the sum. Create a locations table even if there is one warehouse at launch, because adding it later touches every order and stock screen.

---

## 3. Orders

- **Separate states.** Shopify keeps order status (open, archived, cancelled), payment status, fulfilment status and return status apart (vendor, [Shopify: order status](https://help.shopify.com/en/manual/fulfillment/managing-orders/order-status)). commercetools has separate order, payment and shipment states (vendor, excerpt, old page, [commercetools: orders](https://docs.commercetools.com/api/projects/orders)). WooCommerce uses one single status line: pending, processing, on hold, completed, cancelled, refunded, failed (vendor, excerpt, [WooCommerce](https://woocommerce.com/document/managing-orders/order-statuses/)). The single line is simpler, but it cannot express "paid, half shipped, one item returned".
- **Timeline.** The Shopify order page shows history plus staff-only comments. Notes are a separate field and may be visible to the customer (vendor, excerpt, [Shopify: order details](https://help.shopify.com/en/manual/fulfillment/managing-orders/managing-order-details)). Medusa has an _Activity_ section (vendor, [Medusa: manage order](https://docs.medusajs.com/user-guide/orders/manage)).
- **Editing.** Staff can add, remove or change items, change shipping fees and add discounts, then invoice or refund the difference (vendor, [Shopify: editing orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/editing-orders)).
- **Partial fulfilment.** In Medusa each parcel is its own record with location, items and tracking. Status goes from not fulfilled to partially/fully fulfilled, shipped, then delivered. Shipped and delivered cannot be undone (vendor, [Medusa: fulfilments](https://docs.medusajs.com/user-guide/orders/fulfillments)).
- **Approval before shipping.** Saleor can hold a fulfilment in _waiting for approval_ (vendor, [Saleor: fulfilment](https://docs.saleor.io/developer/order/order-fulfillment)).
- **Cancellation.** Shopify rules let customers cancel unfulfilled items: never, until fulfilled, or within 15 minutes, 1 hour or 24 hours (vendor, [Shopify: return rules](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns/return-rules)).
- **Refunds.** Full or partial, with a managed list of refund reasons in Medusa (vendor, [Medusa: payments](https://docs.medusajs.com/user-guide/orders/payments)). Saleor requires a reason reference since 3.22 (vendor, excerpt, [Saleor: refunds](https://docs.saleor.io/developer/payments/refunds)).
- **Draft orders.** For phone, email or in-person sales, with an invoice and payment link (vendor, [Shopify: create orders](https://help.shopify.com/en/manual/fulfillment/managing-orders/create-orders)).
- **Fraud.** Shopify rates orders low, medium or high risk and advises to fulfil, confirm or cancel. The rating needs the Grow plan or Shopify Payments (vendor, [Shopify: fraud analysis](https://help.shopify.com/en/manual/fulfillment/managing-orders/protecting-orders/fraud-analysis)).
- **Invoices in France.** Every company must be able to receive e-invoices since 1 September 2026. Sales to consumers fall under _e-reporting_: large and mid-size firms from 1 September 2026, small firms from 1 September 2027 (unverified; excerpts agree on the principle but some guides differ on the small-firm date, [impots.gouv.fr FAQ](https://www.impots.gouv.fr/foire-aux-questions-je-decouvre-la-facturation-electronique), [La Poste](https://www.laposte.fr/entreprise-collectivites/actualites/e-reporting-quelles-donnees-transmettre-avec-facturation-electronique)).

**Standard vs advanced.** Standard: separate states, timeline, notes, tags, partial fulfilment, partial refund, packing slip. Advanced: automatic order routing, risk scoring, approvals, e-reporting connector.

---

## 4. Returns and exchanges

**Why it matters**

- About 20% of clothing bought online in Europe is returned, and about 70% of those returns come from poor fit or style (measured, an estimate published March 2024, excerpt, [European Environment Agency](https://www.eea.europa.eu/en/analysis/publications/the-destruction-of-returned-and-unsold-textiles-in-europes-circular-economy)).
- In Germany, Austria and Switzerland, 67.5% of fashion retailers surveyed in summer 2026 had a return rate above 20%; the survey covered 108 online retailers in all (measured, via trade press, excerpt, [retail-news.de on the EHI study](https://retail-news.de/ehi-retourenmanagement-2026-fashion-kosten/)).
- The often quoted "20-40%" range fits these figures, but no single study I read supports the whole range.

**The flow the leaders share**

1. _Request_ by the customer (self-service) or staff. Apparel reasons include "Too big" and "Too small" (vendor, [Shopify: creating returns](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns/creating-returns)).
2. _Rules_ decide: window of 14, 30, 90 days or custom, free or paid return shipping, restocking fee, final-sale items, different windows per collection (vendor, [Shopify: return rules](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns/return-rules)).
3. _Label or drop-off._ Shopify creates return labels only for the US and Canada; elsewhere staff upload one (vendor, same "creating returns" page).
4. _Receive and inspect._ Medusa staff enter undamaged and damaged quantities separately, and only undamaged units go back to stock (vendor, [Medusa: returns](https://docs.medusajs.com/user-guide/orders/returns)). commercetools uses _Returned_, then _BackInStock_ or _Unusable_ (vendor, [commercetools](https://docs.commercetools.com/api/projects/orders)).
5. _Resolve:_ refund to the original method, store credit, or a mix (vendor, [Shopify: processing returns](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns/processing-returns)).

**Exchanges**

- Medusa handles an exchange as one record with inbound and outbound items and an outstanding amount either way (vendor, [Medusa: exchanges](https://docs.medusajs.com/user-guide/orders/exchanges)).
- In Shopify the replacement size is **not reserved** until the return is processed (vendor, "creating returns" page). The size a customer wants can therefore sell out while the parcel travels back.
- A _claim_ (wrong or faulty item) is a separate flow in Medusa (vendor, [Medusa: claims](https://docs.medusajs.com/user-guide/orders/claims)).

**Specialist tools**

- Loop sells "Shop Now" exchanges, instant exchanges, bonus credit for choosing an exchange, and fraud prevention. Its Returns plan is listed from 340 USD a month for up to 1,000 returns a year (vendor, [Loop on the Shopify App Store](https://apps.shopify.com/loop-returns)). A competitor's guide quotes other prices, so treat any price as unstable.
- WooCommerce has no returns flow in what I found, only paid extensions (vendor, excerpt, [Returns and Warranty Requests](https://woocommerce.com/products/warranty-requests/)).

**Legal minimums for the three example countries**

|                     | France / EU                                                                                                                    | Tunisia                                                                                                                                                               | Morocco                                                                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Withdrawal period   | At least 14 days from receipt                                                                                                  | 10 working days from receipt                                                                                                                                          | 7 days from receipt; 30 if the written confirmation duty was not met                                                                                   |
| Refund deadline     | 14 days after notice, delivery cost included                                                                                   | 10 working days after the goods come back                                                                                                                             | 15 days after the right is used                                                                                                                        |
| Who pays the return | Not checked                                                                                                                    | Customer                                                                                                                                                              | Customer, where applicable                                                                                                                             |
| Source              | measured, excerpt, [economie.gouv.fr, 19/06/2026](https://www.economie.gouv.fr/particuliers/vente-distance-droit-retractation) | measured, text of the law of 2000 read, [Law 2000-83, art. 30](https://www.cmf.tn/sites/default/files/pdfs/reglementation/textes-reference/loi_2000-83_090800_fr.pdf) | measured, law text read, [Law 31-08, art. 36-37](https://adala.justice.gov.ma/api/uploads/2024/03/01/protection%20de%20consommateur-1709283839988.pdf) |

- **EU withdrawal function.** Since 19 June 2026 a shop selling to EU consumers needs a clearly labelled button or link, a two-step confirmation, and an automatic confirmation by a durable medium such as email. Penalties can reach 4% of turnover in some states (vendor, [Shopify: EU right of withdrawal](https://help.shopify.com/en/manual/compliance/legal/eu-right-of-withdrawal)). The admin must receive, time-stamp and confirm these requests.
- **Unsold and returned goods.** Destroying unsold clothing is banned for large companies since 19 July 2026; medium-sized ones are expected to follow in 2030; micro and small firms are exempt (measured, excerpt, [European Commission](https://environment.ec.europa.eu/news/ban-destruction-unsold-clothes-and-shoes-enters-application-2026-07-17_en)).

---

## 5. Customers

- Segments are rule-based lists that update on their own (vendor, [Shopify: segmentation](https://help.shopify.com/en/manual/customers/customer-segmentation)). Medusa has customer groups used in price lists and promotions (vendor, [Medusa user guide index](https://docs.medusajs.com/user-guide/llms.txt)).
- Privacy: staff can export a customer's data or erase it from the profile. Erasure can be cancelled for 5 days, and order facts stay (vendor, [Shopify: data requests](https://help.shopify.com/en/manual/privacy-and-security/privacy/processing-customer-data-requests)).
- French privacy guidance: marketing by email or SMS to consumers needs prior consent, with a narrow exception for existing customers. A model notice keeps marketing data 3 years after the last purchase and accounting data 10 years (measured, excerpt, [CNIL rules](https://www.cnil.fr/fr/communication-electronique-quelles-regles), [CNIL model notice](https://www.cnil.fr/fr/exemple-dinformation-clients-dun-site-de-vente-en-ligne-prospection-par-courriel-et-transmission-de)).
- Medusa's example _Customer Support_ role shows the service view: full access to customers and returns, read access to payments, no refund right (vendor, [Medusa: common roles](https://docs.medusajs.com/user-guide/settings/roles/common-roles)).

**Standard:** profile, addresses, order history, notes, groups, consent flags, export and erase. **Advanced:** live segments, customer value, merged profiles across shop and web.

---

## 6. Promotions and pricing

- Shopify types: amount off, percentage off, buy X get Y, free shipping, by code or automatic (vendor, [Shopify: discounts](https://help.shopify.com/en/manual/discounts)).
- **Stacking.** Discounts belong to a class (product, order, shipping) and combine only if each one allows it. The order is product, then order, then shipping. Limits are 5 product/order codes plus 1 shipping code per order, and 25 active automatic discounts. If they cannot combine, the best one for the cart applies (vendor, [Shopify: combinations](https://help.shopify.com/en/manual/discounts/discount-combinations)).
- commercetools lets the merchant choose _Best Deal_ or _Rank-based_ priority for the whole project (vendor, [commercetools: discounts](https://docs.commercetools.com/merchant-center/discounts-overview)).
- Medusa groups promotions into campaigns with start and end dates and a budget by uses or by money, plus limits per customer. Conditions cover customer group, region, country, category, collection, type and tag (vendor, [Medusa: create a promotion](https://docs.medusajs.com/user-guide/promotions/create)).
- **Gift cards.** Shopify gift cards do not expire by default because expiry is illegal in some countries (vendor, excerpt, older page, [Shopify: gift card settings](https://help.shopify.com/en/manual/products/gift-card-products/modify-gift-card-settings)).
- **Store credit.** Issued per customer, per currency, with optional expiry; needs a signed-in customer (vendor, [Shopify: store credit](https://help.shopify.com/en/manual/customers/store-credit)).
- **Loyalty points and tiers.** I found no native Shopify feature, only apps (unverified, [community thread](https://community.shopify.com/t/does-shopify-have-a-built-in-loyalty-program-feature-or-do-i-need-third-party-apps/422211)).

**Recommendation.** Keep two different tools: _sale prices_ (visible on the product, subject to the 30-day rule) and _promotions_ (calculated in the cart). Allow one code per order in version 1, and add stacking later.

---

## 7. Content and merchandising

- **Who edits.** Shopify's ready-made _Merchandiser_ role covers products, catalogues and content (vendor, [Shopify: roles](https://help.shopify.com/en/manual/your-account/users/roles)). In Salesforce the merchandiser works in _Page Designer_ (build, schedule and publish pages without code) and in content slots with visitor rules (vendor, [Trailhead](https://trailhead.salesforce.com/content/learn/modules/agentforce-commerce-for-b2c-merchandisers-new/build-and-configure-your-storefront)).
- **Manual order in a category.** In Shopify, choose _Manually_ and drag products. Other sorts include best selling (vendor, excerpt, [Shopify: collection layout](https://help.shopify.com/en/manual/products/collections/collection-layout)).
- **Sorting rules.** Salesforce combines a manual category position with search placement and rank. Position must come first in the rule to work well, and sub-categories inherit from the root (vendor, excerpt, [Trailhead: sorting rules](https://trailhead.salesforce.com/content/learn/modules/b2c-storefront-sorting-rules/b2c-how-sorting-rules-work)).
- **Search tuning.** Synonym groups, product boosts and related products live in Shopify's free Search & Discovery app (vendor, excerpt, [app listing](https://apps.shopify.com/search-and-discovery)).
- **Scheduling launches.** Shopify _Rollouts_ (changelog March 2026) schedules theme, discount and catalogue changes together. A _Launch_ is permanent, an _Event_ rolls back by itself, and an _Experiment_ is an A/B test (vendor, excerpt, [Shopify: rollouts](https://help.shopify.com/en/manual/markets/rollouts)).

**Recommendation.** Version 1 needs a small set of fixed blocks (hero banner, category tiles, product row, text and image, lookbook) with order, language and start/end dates. A free-form page builder can wait.

---

## 8. Payments, tax and shipping set-up

**Capture timing**

- Shopify can capture at checkout, at fulfilment or by hand. Card authorisations last 7 days on Shopify Payments (vendor, [Shopify: capture](https://help.shopify.com/en/manual/fulfillment/managing-orders/payments/capturing-payments)).
- Stripe lists online holds at 5 to 7 days for Visa and 7 for Mastercard, and says to trust the `capture_before` field (vendor, excerpt, [Stripe](https://docs.stripe.com/payments/extended-authorization)).
- Klarna authorisations last 28 days by default, and refunds are possible for 180 days (vendor, excerpt, [Checkout.com](https://www.checkout.com/docs/payments/add-payment-methods/klarna-payments/api-only), [Klarna for Shopify](https://docs.klarna.com/platform/shopify/payments/post-purchase-management/)).

**Shipping set-up**

- Medusa: each location enables _shipping_ or _pickup_, contains service zones by country, and each zone holds options with prices per currency, tax-inclusive or not, and conditions on cart total such as free above X (vendor, [Medusa: locations](https://docs.medusajs.com/user-guide/settings/locations-and-shipping/locations)).
- Click and collect in Saleor: every pick-up place is a warehouse (vendor, [Saleor](https://docs.saleor.io/recipes/click-and-collect)). Shopify has _ready for pickup_ and _picked up_ steps with their own emails (vendor, excerpt, [Shopify POS: pickup](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/order-management/local-pickup-for-online-orders)).

**Two example markets side by side**

| Topic                 | France (Western Europe example)                                                                                                                                                                                                                                               | Tunisia / Morocco (North Africa example)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| How people pay        | Card used by 89% of online buyers, electronic wallets 46%, gift cards 37%, **cash on delivery 4%** (measured, Toluna for FEVAD, January 2025, [FEVAD Key Figures 2025](https://ecommerce-europe.eu/wp-content/uploads/2025/09/Key-Figures-for-e-commerce-in-France-2025.pdf)) | **Morocco:** 84.1% of online buyers used cash on delivery, 43.3% card, 9.9% online payment services (measured, telecom regulator survey for 2024, excerpt, [Le360](https://fr.le360.ma/economie/un-quart-des-marocains-achetent-desormais-en-ligne-en-hausse-de-65-en-cinq-ans_NJBP7FBCGJF4TCG4MKYEVOJMU4/)). **Tunisia:** about 56% cash on delivery (measured, MDWEB survey Oct-Nov 2024, excerpt; sources disagree whether it is buyers or transactions, [Tunisie Numérique](https://www.tunisienumerique.com/le-e-commerce-tunisien-face-a-ses-contradictions-croissance-dusage-fragilite-economique/)) |
| Card providers        | Stripe lists France as supported (vendor, [Stripe global](https://stripe.com/global)); PayPal is one of the providers in FEVAD's panel (excerpt)                                                                                                                              | **Stripe lists neither Tunisia nor Morocco** (vendor, same page). **Tunisia:** ClicToPay, Konnect, Flouci, Paymee (unverified, integrator's comparison, [Kolonell](https://kolonell.com/en/blog/tunisia-online-payment-gateway-comparison-2026)). Flouci has public API docs with pre-authorisation, signed webhooks and refunds (vendor, excerpt, [Flouci docs](https://docs.flouci.com/)). **Morocco:** Naps, Payzone, YouCan Pay and others (unverified, [Dinaweb](https://dinaweb.ma/paiement-en-ligne-maroc/))                                                                                         |
| Market change to know | Pay-in-3 or 4 is treated as consumer credit since 20 November 2026, with solvency and information duties (opinion, excerpt, [Ecommerce Nation](https://www.ecommerce-nation.fr/paiement-fractionne-credit-consommation-2026-ecommerce/))                                      | Morocco's former card monopoly CMI stopped signing new online contracts in November 2024 and must hand over existing ones; other acquirers opened from 1 May 2025 (opinion, press excerpt, [Le360](https://fr.le360.ma/economie/comment-la-fin-du-monopole-du-cmi-propulse-le-paiement-electronique-au-maroc_KMCBQKJKOJCZJMATG5GT5WJQRI/))                                                                                                                                                                                                                                                                  |
| Instalments           | Alma and Klarna are the usual names; 42% of buyers had used split payment, but that figure is from December 2022 (measured, FEVAD PDF above)                                                                                                                                  | No provider confirmed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Delivery              | Home 81%, **relay point 70%**, click and collect 23%, parcel locker 19% of buyers. By shipments: 54% home, 46% elsewhere (measured, FEVAD PDF above)                                                                                                                          | Home delivery by local couriers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Carriers              | Mondial Relay publishes web services dated February 2026 and a relay-point file to refresh daily (vendor, excerpt, [Mondial Relay PDF](https://storage.mondialrelay.fr/Presentation%20of%20WebServices%20V1.2-1.pdf))                                                         | **Tunisia:** Aramex, First Delivery, Rapid-Poste (vendor blog, [eGrow](https://www.egrow.com/en/blog/best-delivery-companies-tunisia-cod-2026)); Intigo has a Shopify app since May 2026 (vendor, excerpt, [listing](https://apps.shopify.com/intigo-prod)). **Morocco:** Sendit, with an API used by plugins (vendor, excerpt, [WooCommerce plugin](https://wordpress.org/plugins/sendit-ma-integration/)); Amana from the national post (unverified)                                                                                                                                                      |
| Main operating risk   | Fit returns after delivery                                                                                                                                                                                                                                                    | **Refusal at the door.** Morocco: 30-40% returns outside food (opinion of Glovo Morocco's director, 28/10/2026, [Challenge](https://www.challenge.ma/e-commerce-pourquoi-le-marocain-est-il-accro-au-paiement-a-la-livraison-326026/)). Tunisia: about 30% refused (unverified, marketplace estimate, excerpt, [Tunisie Numérique](https://www.tunisienumerique.com/retours-ecommerce-menace-rentabilite/))                                                                                                                                                                                                 |
| Extra admin work      | VAT-inclusive prices, 30-day price proof, withdrawal requests, e-reporting                                                                                                                                                                                                    | Order confirmation by phone or WhatsApp, city and district lists, courier cash reconciliation, refusal history per customer                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

- The Challenge article also says dedicated teams confirm orders, that courier cash can take several days to arrive, and proposes measuring cost **per order cashed**, not per order shipped (opinion, same link).
- Morocco: courts confirmed the national post's monopoly on items under 1 kg in May 2026, against Jumia and others (unverified, excerpt, [Médias24](https://medias24.com/2026/05/06/monopole-postal-barid-al-maghrib-obtient-gain-de-cause-contre-jumia-tawssil-cash-plus-et-ghazala-messagerie-1672001/)). Most clothing parcels are light, so this needs a legal check before choosing a courier.

---

## 9. Analytics and reports

- **Home page.** Shopify Home shows sessions, total sales, total orders and conversion rate for 30 days by default, and the four metrics can be changed. Next to them it lists open tasks: capture payments, fulfil orders, process returns, review risky orders, answer chargebacks (vendor, [Shopify Home](https://help.shopify.com/en/manual/shopify-admin/shopify-home)).
- **Analytics dashboard.** Movable metric cards, period comparison, targets and automatic insights, updated within about a minute (vendor, [Shopify: overview dashboard](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/overview-dashboard)).
- **Stock reports** (vendor, [Shopify: inventory reports](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/default-reports/inventory-reports)):
  - Sell-through = sold / (sold + still in stock).
  - ABC: A products make 80% of revenue, B the next 15%, C the last 5%.
  - Days of stock left = closing stock / average daily sales over 28 days.
  - Month-end value = cost x quantity on hand.
- **Returns.** The return rate was renamed "reversed quantity rate", and reports can be split by return reason (vendor, excerpt, [Shopify: analytics fields](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/report-types/analytics-fields)).
- **Live view.** Visitors now, active carts, checkouts, sales since midnight, top places and products (vendor, [Shopify: Live View](https://help.shopify.com/en/manual/reports-and-analytics/shopify-reports/live-view)).
- **What fashion merchandisers add:**
  - _Sell-through by size._ 50% at product level can hide that the popular sizes are gone (vendor, excerpt, [Dema](https://www.dema.ai/glossary/sell-through-rate)).
  - _Size curve and broken sizes._ Learn the curve only from weeks when every size was in stock and nothing was marked down (vendor, excerpt, [Sizebay](https://sizebay.com/en/blog/how-to-read-size-curve-data/)).
  - _Weeks of supply_ = units on hand / average weekly sales, compared with weeks left in the season (vendor, excerpt, [SPS Commerce](https://www.spscommerce.com/community/articles/key-metrics-to-track-in-fashion-apparel-and-footwear)).
  - _Full-price sell-through and markdown rate_ (vendor, excerpt, [Umbrex](https://umbrex.com/resources/retail-industry-playbooks/merchandising-calendar-line-review-playbook/performance-management-kpis-and-continuous-improvement/)).

**Recommendation for ZiwiShop's home page.** Row 1: net sales, orders, average order value, conversion rate, return rate, each against the previous period. Row 2: work to do (to confirm, to ship, late, returns to inspect, low stock). Row 3: sales chart and top products. In a cash-on-delivery market, add delivered rate and cash not yet received from couriers.

---

## 10. Staff, roles and safety

- **Granularity.** Shopify separates, for example, _View cost_, _Edit price_, _Refund to original payment_, _Refund to store credit_, _Cancel_, _Export_, _Erase personal data_ (vendor, [Shopify: store permissions](https://help.shopify.com/en/manual/your-account/users/roles/permissions/store-permissions)).
- Users can hold several roles and get the sum of the rights (vendor, [Shopify: roles](https://help.shopify.com/en/manual/your-account/users/roles)). Saleor uses groups, optionally limited to sales channels, but warns this is a "soft visibility control", not a security barrier (vendor, [Saleor: permissions](https://docs.saleor.io/developer/permissions)).
- **Medusa's ready example set:** Super Admin, Product Manager, Order Manager, Customer Support, Marketing Manager, Read-Only Analyst (vendor, [Medusa: common roles](https://docs.medusajs.com/user-guide/settings/roles/common-roles)). It is a good starting list for ZiwiShop.
- **Licence point.** Medusa roles need an enterprise key; without roles every admin user has full access (vendor, [Medusa: RBAC](https://docs.medusajs.com/resources/enterprise/rbac), [guide](https://docs.medusajs.com/user-guide)). Audit logs also need the licence (vendor, [Medusa: audit logs](https://docs.medusajs.com/user-guide/settings/audit-logs)). Note for the technology leg.
- **Audit log.** Shopify rebuilt its log on 13 November 2026: who, where, what, old and new value, 18 months of history, and a "view activity" link on each product, order or discount (vendor, [changelog](https://changelog.shopify.com/posts/review-store-changes-in-the-new-store-activity-log), [help page](https://help.shopify.com/en/manual/shopify-admin/activity-logs)). Medusa also logs denied and failed attempts.
- **Two-factor sign-in.** Shopify does not force it on all staff by default; Plus stores can require it. New SMS set-ups are no longer allowed; authenticator apps, security keys and passkeys are (vendor, [Shopify: two-step](https://help.shopify.com/en/manual/your-account/account-security/two-step-authentication)). Medusa added multi-factor sign-in in 2026 (vendor, excerpt, [newsletter June 2026](https://medusajs.com/blog/newsletter-june-26)).
- **Approvals.** In Shopify's shop till, refunds can be allowed, denied or need a manager's PIN (vendor, excerpt, [Shopify: POS permissions](https://help.shopify.com/en/manual/your-account/users/roles/permissions/pos-permissions)). I found no built-in refund limit or price-change approval in the web admins. It is an advanced extra, not a standard.

---

## 11. Notifications and automation

- **Transactional messages.** Shopify sends templates per event, editable in subject and body, with shared logo and colours (vendor, excerpt, [Shopify: notification templates](https://help.shopify.com/en/manual/fulfillment/setup/notifications/customizing-notification-template)).
- **WhatsApp.** Order confirmations count as _utility_ messages: free inside an open customer conversation, paid outside, priced per message since 1 July 2025 (vendor, excerpt, [Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing)). Shopify added WhatsApp _marketing_ on 29 July 2026 (vendor, excerpt, [changelog](https://changelog.shopify.com/posts/shopify-messaging-now-supports-whatsapp-marketing)).
- **Automation.** Shopify Flow works as trigger, condition, action, and is included from the Basic plan (vendor, [Shopify Flow](https://help.shopify.com/en/manual/shopify-flow)). Typical templates are "notify when stock is low" and "cancel and restock high-risk orders" (vendor, excerpt, [Flow examples](https://help.shopify.com/en/manual/shopify-flow/getting-started/workflow-examples)).
- **Abandoned checkout.** Shopify has a ready "Recover abandoned checkout" email (vendor, [marketing automations](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/marketing-automations)).
- **Back in stock.** Not native in Shopify according to a 2026 guide; apps do it (vendor, excerpt, [Omnisend](https://www.omnisend.com/blog/shopify-notify-when-back-in-stock/)).
- **Webhooks.** Events for orders, stock levels and more are standard (vendor, excerpt, [Shopify webhooks](https://shopify.dev/docs/api/webhooks/latest)).

---

## 12. Integrations a clothing retailer usually connects

| System                     | Why                                                                                                                      | Evidence                                                                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product feeds              | Google requires colour, gender and age group for apparel, size for clothing and shoes, and one `item_group_id` per style | vendor, excerpt, [missing values](https://support.google.com/merchants/answer/14916941), [item group](https://support.google.com/merchants/answer/6324507) |
| Shop till and ERP          | Cegid Retail (Y2) is used by fashion retailers; a Shopify connector exists                                               | vendor, excerpt, [connector PDF](https://www.retailit.com/wp-content/uploads/2025/05/Shopify-Connector-for-Cegid-Retail.pdf)                               |
| Marketplaces               | Zalando Connected Retail needs matching EAN barcodes and a stock export                                                  | vendor, excerpt, [Zalando partner docs](https://partner.zalando.com/university/article/the-integration-process)                                            |
| Order routing across shops | OneStock and similar tools unify stock and choose the shop that ships                                                    | vendor, excerpt, [OneStock](https://www.onestock-retail.com/fr/oms-order-management/)                                                                      |
| Email / CRM                | Marketing emails and segments; Klaviyo designs can be pasted into Shopify's notification templates                       | vendor, excerpt, [Klaviyo](https://help.klaviyo.com/hc/en-us/articles/115005080587.md)                                                                     |
| Carriers                   | Labels, tracking, relay points; aggregators such as Sendcloud cover many at once                                         | vendor, excerpt, [Sendcloud](https://www.sendcloud.com/fr/transporteur-apis/mondial-relay-api/)                                                            |
| Accounting                 | France's e-reporting pushes sales data to an approved platform                                                           | see section 3                                                                                                                                              |

**Recommendation.** Barcodes (EAN), colour, gender, age group and size are needed by feeds and marketplaces. Make them required fields from day one, even if no feed exists yet.

---

## 13. Admin user experience

- **Navigation.** A left sidebar with orders, products, customers, analytics, marketing, discounts, then channels, apps and settings; pinning; search with Ctrl+K on every page (vendor, [Shopify admin](https://help.shopify.com/en/manual/shopify-admin/shopify-admin-overview)). Medusa is alike, with keyboard shortcuts such as G then P for products, and light/dark themes (vendor, [Medusa guide](https://docs.medusajs.com/user-guide)).
- **List pages.** Full width, search, filters, sorting, pagination, saved views, and bulk actions that appear only when rows are selected (vendor, excerpt, [Shopify: index table](https://shopify.dev/docs/api/app-home/v2.1-rc/patterns/compositions/index-table)). Show an empty-state screen only when nothing exists yet (vendor, [Shopify: resource index](https://shopify.dev/docs/api/app-home/patterns/templates/resource-index)).
- **Detail pages.** Two columns: editable fields on the main side, status and summary on the other. Breadcrumb back, a save bar that appears on unsaved changes, and confirmation before deletion (vendor, [Shopify: details template](https://shopify.dev/docs/api/app-home/patterns/templates/details)).
- **Saved views.** In Medusa a view stores columns, order, filters, sort and search, personal or shared, but is still marked experimental (vendor, [Medusa: table views](https://docs.medusajs.com/user-guide/tips/table-views)).
- **Mobile.** The Shopify app covers orders, products and analytics, and scans barcodes to adjust stock (vendor, excerpt, [Shopify app](https://help.shopify.com/en/manual/shopify-admin/shopify-app)).
- Shopify's old Polaris React pattern pages now redirect to the newer documentation on shopify.dev (observed during this research).

**Recommendation.** Build the list page and the detail page once as shared templates, then reuse them for every module. Make the orders and stock screens work on a phone; the rest can be desktop first.

---

## 14. What is new in 2025-2026

| Feature                                                                                                                                          | Status                                 | Evidence                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shopify Sidekick: edits orders, writes descriptions, creates images, builds automations and small apps, runs background tasks, always for review | Shipped                                | vendor, [help page](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/sidekick)                                                       |
| Sidekick usage: daily active merchants up 3.7 times in a year; about 2/3 of new Flow automations in Q3 2026                                      | In real use                            | company-reported, 3 Nov 2026, [earnings call](https://www.fool.com/earnings/call-transcripts/2026/11/03/shopify-shop-q3-2026-earnings-call-transcript/) |
| Shopify Magic: text suggestions, background removal, image changes by description                                                                | Shipped                                | vendor, excerpt, [Shopify Magic](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/shopify-magic)                                     |
| Shopify Canvas: whole store on one editable surface                                                                                              | **Early access**                       | vendor, 28 Oct 2026, [Shopify news](https://www.shopify.com/news/fall-26-edition-merchant)                                                              |
| SimGym: simulated shoppers to test changes                                                                                                       | Research preview at launch in Dec 2025 | vendor, [Shopify news](https://www.shopify.com/news/winter-26-edition-merchant)                                                                         |
| commercetools Promotions Agent: create discounts in plain language                                                                               | General availability 31 Aug 2026       | vendor, excerpt, [release note](https://docs.commercetools.com/merchant-center/releases/2026-08-31-promotions-agent-is-now-generally-available)         |
| BigCommerce BigAI Copywriter: product descriptions, **English only**                                                                             | Shipped                                | vendor, excerpt, [BigCommerce help](https://help.bigcommerce.com/hc/en-us/articles/56474614570132-Adding-Products-v3)                                   |

The shared pattern is worth copying: **the AI prepares the change, a person approves it**.

---

## Recommended state model

This is my own proposal. It follows the separation used by Shopify, commercetools and Medusa, and adds the cash-on-delivery steps none of them document. Each list below is an independent state. Order-level payment, fulfilment and return badges are **calculated** from the records, never typed by staff.

### A. Order state

- `draft`: created by staff, not placed.
- `pending_payment`: checkout submitted, online payment not finished.
- `to_confirm`: cash on delivery or risky order waiting for a call or message.
- `confirmed`: real order, work can start.
- `completed`: everything delivered and the return window is over.
- `cancelled`: stopped; final.
- `expired`: payment never arrived; final.

Transitions:

- `draft` -> `pending_payment` (payment link sent) or `confirmed` (marked paid)
- `pending_payment` -> `confirmed` (paid or authorised) or `expired` (time limit) or `cancelled`
- `to_confirm` -> `confirmed` (customer says yes) or `cancelled` (no, wrong number, or no answer after N tries)
- `confirmed` -> `completed`
- `confirmed` -> `cancelled` if nothing has shipped, or if every parcel came back as `returned_to_sender` (reason: refused or not collected)

### B. Payment state (one record per payment; the order shows the total)

- `pending`, `authorized`, `partially_captured`, `captured`, `failed`, `voided`, `expired`
- Transitions: `pending` -> `authorized` -> `captured`; `pending` -> `captured` (direct); `pending` -> `failed`; `authorized` -> `partially_captured` -> `captured`; `authorized` -> `voided` or `expired`

Cash on delivery:

- `cod_due` -> `cod_collected` (courier has the cash) -> `cod_remitted` (money received and matched)
- `cod_due` -> `cod_cancelled` (parcel refused)

Refund, a separate record linked to a payment:

- `requested` -> `approved` -> `processing` -> `succeeded` or `failed`; `requested` -> `rejected`
- Order badge: _partially refunded_ or _refunded_, calculated from succeeded refunds.

### C. Fulfilment state (one record per parcel)

- `to_prepare` -> `picking` -> `packed` -> `shipped` -> `out_for_delivery` -> `delivered`
- `to_prepare` -> `on_hold` -> `to_prepare`
- Any state before `shipped` -> `cancelled`
- `out_for_delivery` -> `delivery_failed` -> `out_for_delivery` (new try) or `returning_to_sender` -> `returned_to_sender`
- Click and collect or relay: `packed` or `shipped` -> `ready_for_pickup` -> `picked_up` or `returning_to_sender` (not collected in time)
- Order badge: _unfulfilled_, _partially shipped_, _shipped_, _partially delivered_, _delivered_.

`returned_to_sender` is **not** a customer return. The customer never accepted the parcel, so there is no withdrawal and, for cash on delivery, no refund. Mixing the two would spoil the fit-return statistics.

### D. Return state (one record per request)

- `requested` -> `approved` or `rejected`
- `approved` -> `in_transit` -> `received` -> `inspected` -> `closed`
- `approved` -> `cancelled` (customer keeps it) or `expired` (never sent)
- Each line gets an inspection result: `restock`, `damaged`, `not_accepted`
- Each line gets a resolution: `refund`, `store_credit`, `exchange`
- An EU withdrawal within the legal period skips the approval choice and is accepted and confirmed automatically.

Exchange, linked to the return:

- `size_reserved` -> `waiting_for_return` -> `replacement_released` -> normal fulfilment
- `size_reserved` -> `cancelled` (reservation time over), and the line falls back to a refund

### E. What each step does to stock

| Event                                                        | On hand                                     | Reserved                   |
| ------------------------------------------------------------ | ------------------------------------------- | -------------------------- |
| Payment starts or order placed                               | no change                                   | + quantity                 |
| Payment fails, order expires or is cancelled before shipping | no change                                   | - quantity                 |
| Parcel shipped                                               | - quantity                                  | - quantity                 |
| Parcel returned to sender, item fine                         | + quantity                                  | no change                  |
| Return inspected as `restock`                                | + quantity                                  | no change                  |
| Return inspected as `damaged`                                | + quantity, and + quantity in _unavailable_ | no change                  |
| Exchange accepted                                            | no change                                   | + quantity of the new size |

Rules: **available = on hand - reserved - unavailable - safety stock**. Every row above writes a movement with person, reason and link. Payment notifications can arrive twice, so each step must be safe to repeat.

---

## What to build when, for a new mid-size clothing store

### Version 1: must have

| #   | Item                                                                                                       | Evidence that put it here                                                          |
| --- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| 1   | Product, colour and size variants with SKU, EAN, price and photos per colour                               | All platforms, section 1; feeds, section 12                                        |
| 2   | Attributes: fabric composition, fit, gender, age group, season, maker details                              | Legal in the EU, section 1; Google, section 12                                     |
| 3   | Categories, manual and rule-based collections, draft/active status                                         | Section 1                                                                          |
| 4   | CSV import/export and a bulk grid for price and stock                                                      | Shopify and Medusa, section 1. A style in 4 colours and 6 sizes is already 24 rows |
| 5   | Stock per variant and location, with reservations and a movement history                                   | Section 2                                                                          |
| 6   | Low-stock list and alert                                                                                   | Built into WooCommerce, section 2                                                  |
| 7   | Orders with separate payment, fulfilment and return states, timeline, notes                                | Section 3                                                                          |
| 8   | Partial shipment, tracking, packing slip, cancel, full and partial refund                                  | Section 3                                                                          |
| 9   | Returns: request, reason, receive, inspect, restock, refund                                                | 20% average return rate, section 4                                                 |
| 10  | Sale prices with dates, plus **price history**                                                             | EU 30-day rule, section 1. The past cannot be rebuilt later                        |
| 11  | Promotions: percentage, amount, free shipping; code or automatic; dates; limits                            | Section 6                                                                          |
| 12  | Customers: history, addresses, notes, consent, export, erase                                               | Section 5                                                                          |
| 13  | Home page blocks, menus, manual product order in a category                                                | Section 7                                                                          |
| 14  | One payment provider, shipping zones and rates, tax-inclusive prices                                       | Section 8                                                                          |
| 15  | Home dashboard with KPIs and work to do; sales, stock and return reports                                   | Section 9                                                                          |
| 16  | Five or six ready roles, two-factor sign-in for staff, audit log                                           | Section 10                                                                         |
| 17  | Transactional emails for order, shipping, return and refund                                                | Section 11                                                                         |
| 18  | Ctrl+K search, filters, bulk actions, two-column detail pages                                              | Section 13                                                                         |
| 19a | **If France / EU:** withdrawal function with automatic confirmation, relay points                          | Sections 4 and 8                                                                   |
| 19b | **If Tunisia / Morocco:** cash on delivery with confirmation queue, refused parcels, courier cash matching | Section 8                                                                          |

### Next

| Item                                                 | Evidence                                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Exchange for another size with the new size reserved | Medusa and Shopify have exchanges; the reservation gap in section 4 is a chance to do better |
| Store credit and gift cards                          | Shopify and Medusa, section 6                                                                |
| Saved views per person                               | Shopify; experimental in Medusa, section 13                                                  |
| Buy X get Y, stacking rules, campaign budgets        | Section 6                                                                                    |
| Abandoned checkout and back-in-stock messages        | Section 11                                                                                   |
| Scheduled campaigns that start and end by themselves | Shopify Rollouts, section 7                                                                  |
| Google and Meta product feeds                        | Section 12                                                                                   |
| Translations and prices per country                  | Section 1                                                                                    |
| Click and collect                                    | Used by 23% of French buyers, section 8. Only if there are shops                             |
| Sell-through by size and broken-size report          | Section 9                                                                                    |
| Transfers, purchase orders and stock counts          | Shopify, section 2                                                                           |
| WhatsApp messages                                    | Move to version 1 for a cash-on-delivery market                                              |

### Later

| Item                                                     | Why it can wait                                                |
| -------------------------------------------------------- | -------------------------------------------------------------- |
| Loyalty points and tiers                                 | An app almost everywhere, section 6                            |
| No-code automation builder                               | Fixed rules cover the first needs                              |
| AI assistant in the admin                                | Useful, but needs clean data and permissions first, section 14 |
| ERP, shop till, marketplaces, order routing across shops | Only with physical shops or higher volume, section 12          |
| Approval steps for refunds and price changes             | Not standard in web admins, section 10                         |
| Free-form page builder, A/B tests, live view             | Nice to have                                                   |

---

## Gaps of the old ZiwiShop admin

Based only on the description in my brief. I did not open the old repository.

| Old ZiwiShop                                        | What a serious back-office has                          | Consequence of the gap                                |
| --------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------- |
| One stock number for the whole product              | Stock per size, colour and location                     | Cannot know that only size S is left, so it oversells |
| Sizes as a simple list                              | Variants with SKU, barcode, price and photos            | No scanning, no feeds, no price per variant           |
| No stock history                                    | Movement ledger with reason and person                  | Errors cannot be explained                            |
| `isPaid`, `isDelivered`                             | Separate order, payment, fulfilment and return states   | No partial shipment, refund, refusal or cancellation  |
| No returns                                          | Full return flow                                        | About one item in five has no process                 |
| No discounts                                        | Sale prices, codes, automatic promotions, price history | No sales season, no legal price proof                 |
| Roles admin / user                                  | Several roles, two-factor sign-in, audit log            | Anyone in the admin can do everything                 |
| Overview with a few cards and a weekly chart        | KPIs with comparison plus a work list                   | It informs but does not guide the day                 |
| Create, edit and list screens                       | Filters, saved views, bulk edit, import/export          | Slow beyond a few dozen products                      |
| No content tools mentioned                          | Banners, landing pages, menus, scheduling               | Every campaign needs a developer                      |
| No customer screen mentioned                        | Profile, history, consent, privacy requests             | No service view, no privacy compliance                |
| No shipping, tax or notification settings mentioned | Zones, rates, carriers, templates                       | Rules end up fixed in the code                        |

What can be kept: the brand, category and size vocabulary, and the idea of an overview page with a chart.

---

## Could not verify

- **Exact text of the EU price guidance** and the case number of the September 2024 judgment. The official pages were empty or refused access.
- **Exact button wording** required for the EU withdrawal function. Law firms quote "withdraw from contract here" or an equally clear wording; I did not read the directive itself.
- **Start date of French e-reporting for small sellers**, and whether a consumer invoice is always required for distance sales.
- **Return cost duty in France** for the example table.
- **Tunisia's cash-on-delivery share.** Figures run from 56% to over 85% with different definitions.
- **Moroccan and Tunisian refusal rates.** All figures are estimates from interested parties.
- **Fees and contract terms** of ClicToPay, Konnect, Flouci, Paymee, Naps, Payzone and YouCan Pay. Only blogs give numbers.
- **Courier APIs and cash remittance times** for First Delivery, Navex, Rapid-Poste, Cathedis, Ozon Express and Amana. No official documentation found.
- **PayPal for receiving money in Tunisia or Morocco.** Both countries appear in PayPal's fee document, but I could not confirm the limits.
- **Alma's refund documentation.** Not found by search.
- **Which order system Celio uses.** No published case found.
- **WooCommerce core returns.** I found only extensions, which suggests but does not prove there is no core feature.
- **BigCommerce** price lists, staff permissions and multi-location stock. Its help centre refused access.
- **Salesforce Business Manager** beyond training pages; I did not read the full product documentation.
- **Whether Shopify has a native loyalty or back-in-stock feature by December 2026.** Secondary sources say no.
- **Admin demos.** I read documentation; I did not click through live demo stores.
