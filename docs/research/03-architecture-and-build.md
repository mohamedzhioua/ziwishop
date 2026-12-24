# How modern fashion e-commerce is built, and what that means for ZiwiShop

Research leg 3 of 3 (technology and architecture). Checked live on 2026-12-24.

**How to read the labels.** Every factual claim carries one of these:

- **[measured]**: I read it directly today in a registry, source file, licence, HTTP response, or official reference page, or the source publishes a measurement.
- **[company-reported]**: the company says it about itself.
- **[vendor]**: someone who sells the thing says it.
- **[opinion]**: judgement, mine or a named author's.
- **[unverified]**: secondary source only, not confirmed.

## Finding first

1. The big retailers build their own back ends (Inditex, Zalando, Uniqlo). Mid-size chains and direct-to-consumer brands mostly rent one: Celio, Lacoste and Jacquemus show Salesforce Commerce Cloud; SKIMS, Gymshark, Allbirds, Everlane and Alo show Shopify.
2. The shared pattern is a server-rendered React storefront, separate from a commerce core that owns price, stock and orders. That split is worth copying. Their microservices are not: they solve a problem of hundreds of engineers.
3. Stripe and Shopify Payments do not accept businesses in Tunisia, Morocco, Algeria or Egypt. **The target country is the first question**, because it decides payments and weakens the case for Shopify.
4. If the goal were only "sell clothes soonest", adopting an engine or Shopify would win. The stated goal includes a flagship the owner controls end to end, and that changes the answer.
5. **Recommendation:** a custom modular monolith. One NestJS API, one PostgreSQL database, a Next.js storefront, a separate React admin, and a worker. Borrow the data model of Medusa and Vendure instead of inventing one.
6. The hard part is correctness, not screens. Vendure, a mature engine, published an oversell race-condition advisory in October 2026. Stock, money and payment webhooks need tests against a real database before any design polish.
7. PostgreSQL fits better than MongoDB here. Medusa, Vendure and Saleor all sit on SQL databases, and reservations need row-level guarantees.
8. Three version traps are live this week: Prisma 8 became stable on 22 December, NestJS tooling still needs TypeScript 6, and the Better Auth wrapper for NestJS has only beta Fastify support.
9. Buying inside AI chats is early. OpenAI pulled back its own checkout in March 2026. The useful work now is a clean per-variant product feed, which also serves Google.
10. The plan should start with one thin slice: one product, one size, one real order with cash on delivery and one online payment, visible in the admin.

---

## A. How the leaders build

I requested public home pages with a normal browser header and read headers and page source. This shows the storefront layer only. It says nothing about back-office systems. Sites that refused the request were left alone.

| Company                             | What is known                                                                                                                                                                         | Evidence                                                                                                                                                                                                                                                                                                                       | Confidence                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| **Zara / Inditex**                  | In-house "Inditex Open Platform", described as microservices, configured in 2018 and about 60% operational in 2020                                                                    | [company-reported, 2020] [Marketing Interactive](https://www.marketing-interactive.com/zara-parent-company-inditex-pumps-us3-billion-into-digital-capabilities)                                                                                                                                                                | Medium: old press coverage                    |
|                                     | Web projects use a custom React-based framework, extended for micro-frontends. The article covers an internal purchasing platform, not the zara.com storefront                        | [company-reported, 2025, read through a search summary; the page refused my request] [Inditex Tech](https://medium.com/@InditexTech/how-inditex-is-adopting-microfrontends-for-future-proof-platform-development-bc402652a2ba)                                                                                                 | Medium                                        |
|                                     | Public repositories are mostly Java, Go and TypeScript: Kubernetes operators, Redis tools, and a transactional-outbox library supporting SQL and MongoDB                              | [measured] [InditexTech](https://github.com/InditexTech), [scs-outbox](https://github.com/InditexTech/scs-outbox)                                                                                                                                                                                                              | High for the repos, weak as proof of the shop |
|                                     | Online was 26.7% of 2025 sales                                                                                                                                                        | [unverified, press] [Modaes](https://www.modaes.com/empresas/inditex-nuevo-ritmo-tambien-online-eleva-ventas-un-48-y-llegan-al-267-del-total)                                                                                                                                                                                  | Medium                                        |
| **Zalando**                         | In-house React "Rendering Engine" powers about 90% of web pages. Pages are composed on the server from "renderers"                                                                    | [company-reported, Nov 2026] [Zalando](https://engineering.zalando.com/posts/2026/11/doubling-down-on-one-codebase.html)                                                                                                                                                                                                       | High                                          |
|                                     | More than 90% of about 100 app screens now run on React Native. Next aim is one codebase that also covers web                                                                         | [company-reported, Nov 2026] same post                                                                                                                                                                                                                                                                                         | High                                          |
|                                     | Response header `server: rendering-engine`; page source references Contentful                                                                                                         | [measured] zalando.fr                                                                                                                                                                                                                                                                                                          | High / medium                                 |
| **Uniqlo / Fast Retailing**         | Replaced separate systems per brand and region with one global platform: Japan 2020, US 2021, Korea 2024. Front end per brand, then a backend-for-frontend, then shared microservices | [company-reported, 2024] [AWS event report, part 1](https://aws.amazon.com/jp/blogs/news/fastretailing-event-20240724-en-part1)                                                                                                                                                                                                | High                                          |
|                                     | Search is its own service, fed by product, price and stock data, including in-store stock                                                                                             | [company-reported, 2024] [part 2](https://aws.amazon.com/jp/blogs/news/fastretailing-event-20240724-en-part2/)                                                                                                                                                                                                                 | High                                          |
| **ASOS**                            | Microservices on Microsoft Azure; micro-frontends sharing a React/Redux bundle                                                                                                        | [company-reported, 2017 and about 2021] [Microsoft](https://learn.microsoft.com/en-us/shows/techdaysonline-uk-techdays-online--future-decoded/evolving-asos-to-azure-microservices), [ASOS Tech](https://medium.com/asos-techblog/sharing-third-party-dependencies-in-a-micro-frontend-landscape-using-webpack-4-92766b98751b) | Medium: dated                                 |
| **H&M Group**                       | COS, & Other Stories and Weekday run on Centra, a headless fashion platform. H&M Ventures took a stake below 10% in May 2025                                                          | [unverified, trade press, 2025] [Retail Optimiser](https://retail-optimiser.de/en/hm-invests-in-e-commerce-platform-centra/)                                                                                                                                                                                                   | Medium-high                                   |
|                                     | The front end for its smaller brands: React, Next.js, TypeScript, Tailwind                                                                                                            | [company-reported, expired job ad] [SmartRecruiters](https://jobs.smartrecruiters.com/HMGroup/744000163176918-senior-software-engineer-frontend-portfolio-brands-)                                                                                                                                                             | High for those brands                         |
|                                     | The main hm.com platform                                                                                                                                                              | Not confirmed; the site blocked my request                                                                                                                                                                                                                                                                                     | Low                                           |
| **Mango**                           | Storefront is served by Vercel (`server: Vercel`). A scanning site reports Next.js                                                                                                    | [measured] shop.mango.com header; [unverified] [dnsgurus](https://dnsgurus.com/url-inspect/mango.com)                                                                                                                                                                                                                          | High for hosting, medium for framework        |
| **Celio**                           | robots.txt blocks `demandware.store` paths and the `prefn1`, `srule`, `cgid` parameters, which belong to Salesforce Commerce Cloud. It also names Algolia as a traffic source         | [measured] [robots.txt](https://www.celio.com/robots.txt)                                                                                                                                                                                                                                                                      | High: Salesforce. Medium: Algolia             |
|                                     | Earlier platform was SAP Hybris; old `medias/sys_master` paths remain in the file                                                                                                     | [vendor] [Fasterize](https://www.fasterize.com/en/success-story-celio/)                                                                                                                                                                                                                                                        | High                                          |
|                                     | Payments run on Adyen, online and in 500+ shops, with instalments from Alma                                                                                                           | [vendor, May 2025] [Adyen](https://www.adyen.com/fr_FR/ressources/cas-celio-paiements-unifies)                                                                                                                                                                                                                                 | High                                          |
| **Lacoste, Jacquemus**              | Page source loads Salesforce Commerce Cloud assets (`demandware.static`)                                                                                                              | [measured] home pages                                                                                                                                                                                                                                                                                                          | High                                          |
| **SKIMS**                           | Shopify with Hydrogen on Oxygen (header `powered-by: Shopify, Oxygen, Hydrogen`), Sanity content, imgix images                                                                        | [measured] skims.com                                                                                                                                                                                                                                                                                                           | High                                          |
| **Gymshark**                        | Next.js (`x-powered-by`), Shopify assets, Contentful                                                                                                                                  | [measured] gymshark.com                                                                                                                                                                                                                                                                                                        | High                                          |
| **Allbirds, Everlane, Alo Yoga**    | Standard Shopify storefront paths (`/cdn/shop/`), no headless marker                                                                                                                  | [measured] home pages                                                                                                                                                                                                                                                                                                          | Medium-high                                   |
| **Exist (Tunisian clothing chain)** | PrestaShop on PHP 8.2                                                                                                                                                                 | [measured] exist.com.tn                                                                                                                                                                                                                                                                                                        | High                                          |

**What the pattern says**

- **Own the core only at scale, or for a reason.** Fast Retailing gives its reason: different systems per brand and region were costly and slow. [company-reported]
- **Headless is common, not universal.** Three of the five Shopify fashion brands I checked use the ordinary storefront. [measured, small sample]
- **The front end is React almost everywhere I could see it.** [measured, small sample]
- **Micro-frontends and microservices follow team size.** Martin Fowler's observation still fits a small team: almost all successful microservice systems he heard of began as a monolith. [opinion, 2015] [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html). Shopify chose a modular monolith with more than a thousand developers. [company-reported, 2019] [Shopify Engineering](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity)
- **"Composable" is retreating to "composable where it matters"** according to trade writing. I found no primary data. [unverified]

---

## B. Build or adopt

### Comparison

| Option                                                   | Version and activity today             | Licence                                                                           | Clothing fit                                                                      | Admin                                      | Payments freedom                                                    | Small-scale cost                                     | Main catch                                         |
| -------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------- |
| **Custom** (NestJS + PostgreSQL + Next.js + React admin) | See version table                      | Yours                                                                             | As good as you make it                                                            | You build every screen                     | Total                                                               | Hosting only                                         | You own every bug in money, stock, returns and tax |
| **Medusa**                                               | 2.25.4, 2026-12-24; about 37.9k stars  | MIT, except role permissions, single sign-on and audit logs, which are commercial | Strong: options, variants, stock per location, reservations, price lists, returns | React admin with extension points          | Write a provider module                                             | Free self-hosted, or Cloud from $29/$99/$299 a month | Fast-moving; staff roles are paid                  |
| **Vendure**                                              | 3.9.0, 2026-12-18; about 8.7k stars    | GPLv3 or commercial, with a plugin exception                                      | Strong: variants, stock locations, channels, promotions                           | React dashboard, extensible                | Write a payment handler                                             | Free; paid business plans from €199                  | GPL; GraphQL; smaller community                    |
| **Saleor**                                               | 3.23.56, 2026-12-18; about 23.7k stars | BSD-3                                                                             | Strong: stock per variant and warehouse, channels                                 | Mature dashboard                           | Through apps                                                        | Free self-hosted; Cloud from $1,599                  | Python core, outside the team's skills             |
| **Sylius**                                               | 2.3.6, 2026-12-21                      | MIT core, paid Plus                                                               | Strong                                                                            | Built in                                   | Plugins                                                             | Hosting                                              | PHP/Symfony                                        |
| **Spree**                                                | 6.1.1, 2026-12-16; about 15.9k stars   | BSD-3                                                                             | Strong; now ships a React admin, TypeScript SDKs and a Next.js storefront         | React                                      | Provider code                                                       | Hosting                                              | Ruby core                                          |
| **Solidus**                                              | 4.8.3, 2026-12-15                      | BSD-3                                                                             | Good                                                                              | Rails admin                                | Provider code                                                       | Hosting                                              | Ruby                                               |
| **Payload e-commerce plugin**                            | 3.97.0, 2026-12-16; v4 in beta         | MIT                                                                               | Basic: variants, carts, orders                                                    | Excellent for content, thin for operations | Adapter pattern, Stripe only today                                  | Hosting                                              | Plugin still beta; no shipping or tax              |
| **Shopware**                                             | 6.7.17.1, 2026-12-15                   | MIT repository                                                                    | Strong                                                                            | Mature                                     | Plugins                                                             | Hosting                                              | PHP; aimed at larger merchants                     |
| **Shopify** (+ Hydrogen 2026.10.5)                       | 2026-12-18                             | Hosted; Hydrogen is MIT                                                           | Strong: up to 2,048 variants and 3 options per product                            | Best of the group, hosted                  | Limited in North Africa; 2% extra fee on Basic for outside gateways | $39 a month monthly, $29 yearly; Plus from $2,300    | Lock-in; you do not own the core                   |
| **BigCommerce + Catalyst**                               | Not version-checked                    | Hosted; Catalyst reported as MIT                                                  | Good                                                                              | Good                                       | Reported outside-gateway fee                                        | Reported from $39                                    | Revenue caps per plan                              |
| **commercetools**                                        | SDK 9.11.0, 2026-12-16                 | Hosted                                                                            | Strong; built-in reservations                                                     | Good                                       | Open                                                                | Reported from about $40,000 a year                   | Wrong size for this project                        |
| **Swell**                                                | SDK 5.14.1, 2026-12-18                 | Hosted                                                                            | Good                                                                              | Good                                       | Several                                                             | $29–$2,250 a month, billed yearly                    | Revenue ceilings with overage fees                 |

**Sources**

- Versions, stars and dates: GitHub and npm. [measured]
- Medusa: [licence](https://github.com/medusajs/medusa/blob/develop/ENTERPRISE-LICENSE.md) [measured], [pricing](https://medusajs.com/pricing/) [vendor], [inventory](https://docs.medusajs.com/resources/commerce-modules/inventory/concepts) [vendor], [returns](https://docs.medusajs.com/resources/commerce-modules/order/return) [vendor].
- Vendure: [licence](https://github.com/vendurehq/vendure/blob/master/LICENSE.md) [measured], [plans, Oct 2026](https://vendure.io/blog/introducing-vendure-plans) [vendor], [stock](https://docs.vendure.io/guides/core-concepts/stock-control/) [vendor].
- Saleor: [pricing](https://saleor.io/pricing) [vendor], [stock](https://docs.saleor.io/developer/stock/overview) [vendor].
- Others: [Spree](https://github.com/spree/spree) [vendor], [Payload plugin](https://payloadcms.com/docs/ecommerce/overview) [vendor], [Shopify pricing](https://www.shopify.com/pricing) [vendor], [Shopify variants](https://help.shopify.com/en/manual/products/variants/add-variants) [vendor], [commercetools inventory](https://docs.commercetools.com/api/projects/inventory) [vendor], [Swell pricing](https://www.swell.is/pricing) [vendor].
- BigCommerce prices ([arrowbin](https://arrowbin.com/blog/headless-commerce), [Swell](https://www.swell.is/content/best-headless-commerce-platforms)) and the commercetools entry price ([Elogic](https://elogic.co/blog/commercetools-pricing/)) come from third parties. [unverified]

### Payment reach decides more than features

- Shopify Payments lists 41 countries. Tunisia, Morocco, Algeria and Egypt are not among them. [vendor] [Shopify Help](https://help.shopify.com/en/manual/payments/shopify-payments/supported-countries)
- Stripe lists 44 standard countries, 2 in preview and 5 African countries through Paystack. None is in North Africa. [vendor] [Stripe](https://stripe.com/global)
- Tunisian gateways with public developer docs exist:
  - **Konnect** publishes 1.3% on Tunisian and e-dinar cards and 2.9% on international cards. [vendor] [pricing](https://konnect.network/en/pricing)
  - **Flouci** describes itself as licensed by the Central Bank of Tunisia and offers signed webhooks. [vendor] [docs](https://docs.flouci.com/)
- I found no ready Medusa plugin for Konnect or Flouci. With any engine you would still write that adapter.

### What each serious option feels like

**Medusa** gives the most ready-made clothing features in TypeScript.

- It uses its own framework on Express, not NestJS. [measured] npm dependencies
- It ships fast: I counted 48 releases in 2026 so far, and 15 of their notes mention breaking changes. [measured] [releases](https://github.com/medusajs/medusa/releases)
- Staff role permissions are in the commercial part, so a free self-hosted shop has no licensed role system. That matters for an admin-heavy project. [measured]
- The deployment guide asks for a server process, a worker process, PostgreSQL, Redis and at least 2 GB of RAM. [vendor] [guide](https://docs.medusajs.com/learn/deployment/general)

**Vendure** is the closest match to the team's skills.

- It runs on NestJS 12, but through Express and TypeORM, not Fastify and Prisma. [measured] npm dependencies
- With several stock locations you must write your own strategy for choosing one. [vendor]
- Its security record is active: 20 advisories published between September and December 2026, several about restricted staff reaching too much. That shows both real defects and real disclosure. [measured] [advisories](https://github.com/vendurehq/vendure/security/advisories)

**Shopify** is the honest benchmark. The admin, checkout and fraud tools are done. Hydrogen is now a library that works in any JavaScript framework, with Next.js and React Router starters, and Oxygen hosting is free. [vendor, Oct 2026] [Shopify changelog](https://shopify.dev/changelog/blog/hydrogen-2026-10-is-now-available)

### Custom versus engine, plainly

|                              | Custom build                                                                                | Adopt an engine                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **You learn**                | Domain modelling, transactions, payment state, permissions, operations                      | How to extend someone else's model; upgrades; integration  |
| **It proves**                | You can design a commerce core                                                              | You can deliver a shop fast on a proven base               |
| **You pay**                  | Returns, promotions, tax, exports and staff permissions are all yours to write and maintain | Upgrade work, framework limits, some paid features         |
| **Typical failure**          | Never launching, because the admin and edge cases are endless                               | A shop that works but shows little of your own engineering |
| **Risk to customers' money** | Higher until proven by tests                                                                | Lower, not zero                                            |

[opinion] If this shop had to earn money this quarter, I would not build the core. As a flagship with controlled scope, building is defensible, provided version one stays small.

---

## C. The parts

### C1. Storefront rendering and performance

**Options**

| Framework                       | State today                                                                               | Fit                                                                           |
| ------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| **Next.js 16.5.3**              | Next.js 16 long-term support runs through late 2028; version 17 is planned for early 2027 | Strongest evidence in fashion: Gymshark, H&M's smaller brands, probably Mango |
| **React Router 8.5.5**          | Stable; one of two Hydrogen starters                                                      | Good, simpler server model, fewer built-in caching tools                      |
| **TanStack Start 1.170.3**      | Its docs now say stable                                                                   | Attractive typing; younger, fewer commerce examples                           |
| **Astro 7.5.3**                 | Stable                                                                                    | Excellent for content, less natural for cart and account                      |
| **Nuxt 4.7.1, SvelteKit 3.7.0** | Stable                                                                                    | Good tools, outside the team's React skills                                   |

Sources: npm [measured]; [Next.js blog](https://nextjs.org/blog) [vendor]; [TanStack Start](https://tanstack.com/start/latest/docs/framework/react/overview) [vendor]. Fit column: [opinion].

**Next.js caching today**

- Caching is opt-in with the `use cache` directive. The old Partial Prerendering flag is gone; its idea now lives inside "Cache Components". [vendor] [Next.js 16](https://nextjs.org/blog/next-16)
- Since 16.4 (October 2026) Cache Components is recommended for every app and enabled in new projects. It becomes the default in 17. [vendor] [Next.js 16.4](https://nextjs.org/blog/next-16-4)
- 16.4 adds `ensureStatic`, which fails the build if a page that must be static becomes dynamic. Vercel names e-commerce as a use. [vendor]
- Self-hosting works. With more than one server instance you must configure a shared cache. [vendor] [self-hosting](https://nextjs.org/docs/app/guides/self-hosting)

**Applied to a shop** [opinion]

| Page part                               | Treatment                                                                               |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| Home, category, product text and images | Cached, refreshed by tag when the admin saves                                           |
| Price                                   | Cached with a short life, refreshed by tag; always recomputed on the server at checkout |
| Stock badge                             | Short cache or live fetch; never trusted for the sale                                   |
| Cart, account, checkout                 | Never shared-cached                                                                     |

**Speed targets.** Largest Contentful Paint within 2.5 s, Interaction to Next Paint 200 ms or less, Cumulative Layout Shift 0.1 or less, at the 75th percentile, mobile and desktop separately. [vendor] [web.dev](https://web.dev/articles/vitals)

**What moved money**

- Farfetch found conversion fell 1.3% on average for each extra 100 ms of LCP. This is a correlation from about 2021. [company-reported] [web.dev](https://web.dev/case-studies/farfetch)
- Rakuten 24 ran an A/B test on speed work and reported 33.13% higher conversion and 53.37% more revenue per visitor. Older than 12 months; not fashion. [company-reported] [web.dev](https://web.dev/case-studies/rakuten)
- Repeated techniques in these cases: server-render the critical HTML, preload and compress the main image, ship less JavaScript. [company-reported] [web.dev](https://web.dev/case-studies/vitals-business-impact)

**Images**

- `next/image` can serve AVIF with WebP as fallback. The docs still recommend WebP for most uses, and storing both increases cache storage. [vendor] [docs](https://nextjs.org/docs/app/api-reference/components/image)
- Prices: Cloudflare Images $0.50 per 1,000 unique transformations after 5,000 free; Bunny Optimizer $9.50 a month per site; Cloudinary has a free plan with 25 credits, then $89–$99. [vendor] [Cloudflare](https://developers.cloudflare.com/images/pricing/), [Bunny](https://bunny.net/optimizer/), [Cloudinary](https://cloudinary.com/pricing)
- Fashion multiplies images: products × colours × angles × sizes. Fix a short list of widths early, because every extra width is billed or stored. [opinion]

### C2. Data model

**What the engines agree on**

| Concept                        | Meaning                                                                           | Seen in                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Product → options → variants   | "Linen shirt" has colour and size; each combination is a variant with its own SKU | Medusa, Shopify, Payload, Google's own schema                                     |
| Inventory item and level       | Stock belongs to a variant **at a location**, not to a product                    | Medusa, Vendure, Saleor                                                           |
| Reserved versus physical stock | Available = on hand − reserved                                                    | Medusa (`reserved_quantity`), Vendure (`allocated`), commercetools (reservations) |
| Price set and price list       | Prices per currency, with dated or group overrides                                | Medusa                                                                            |

Sources: vendor docs linked in section B. [vendor]

**Suggested core tables** [opinion, derived from the above]

- **Catalogue:** `product`, `product_colour` (own slug and images), `variant` (SKU, barcode, size), `category`, `collection`, `size_guide`.
- **Stock:** `stock_location`, `inventory_level` (variant, location, on_hand, reserved), `reservation` (with expiry), `stock_movement` (append-only history with a reason).
- **Price:** `price` (variant, currency, amount), `price_list`, `price_history`.
- **Order:** `order`, `order_line` (copied name, SKU, size, colour, image, unit price, tax, discount), `order_address` (copied), `order_event`.
- **Money movement:** `payment`, `payment_attempt`, `refund`, `webhook_event`.
- **After sale:** `shipment`, `return_request`, `return_line`, `exchange`.
- **People:** `customer`, `staff_user`, `role`, `permission`, `audit_log`.

Colour deserves its own level in clothing. Shoppers browse by colour, images differ by colour, and Google wants a distinct URL for a variant. [opinion]

**Money**

- Vendure stores integers in the minor unit to avoid rounding errors. [vendor] [docs](https://docs.vendure.io/guides/core-concepts/money/)
- Medusa stores major units instead (20.5 for $20.50). Copy the idea of a money type, not one engine's choice blindly. [vendor] [docs](https://docs.medusajs.com/resources/commerce-modules/pricing/concepts)
- **The Tunisian dinar has three decimals.** Konnect takes amounts in millimes, but euro and dollar amounts in cents. [vendor] [docs](https://docs.konnect.network/docs/en/api-integration/endpoints/initiate-payment)
- So store an integer plus a currency, and look up the number of decimals per currency. A hard-coded "divide by 100" is a bug in Tunisia. [opinion]

**Separate states.** `isPaid` and `isDelivered` cannot express "paid, half shipped, one item returned, partly refunded". Use three independent states for payment, fulfilment and return, plus an event log. [opinion]

**EU rule that shapes the schema.** When a shop announces a discount in the EU, the reference price is the lowest price of the previous 30 days. National rules vary. That needs a price history from day one. [unverified: law-firm summary] [RPC](https://www.rpclegal.com/snapshots/consumer/spring-2022/european-commission-publishes-guidance-on-price-promotions-under-the-omnibus-directive/)

**PostgreSQL or MongoDB**

- Medusa requires PostgreSQL. Vendure uses TypeORM over SQL. Saleor's stack includes PostgreSQL. Payload is the outlier, coming from the content side. [measured / vendor]
- Orders, stock and payments are related records that must change together. Constraints and row locks are the safety net. [opinion]
- MongoDB can do this work: Inditex's outbox library supports both SQL and MongoDB. It is a weaker default here, not an impossible one. [measured + opinion]
- Clothing attributes that vary (fabric, fit, care) go in a JSON column. That removes the usual argument for a document database. [opinion]

### C3. Search and discovery

| Option                         | State today                                                           | Good for                                          | Cost and catch                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL**                 | Built in; word stemming, including Arabic; `pg_trgm` for near matches | First version, up to a few thousand products      | No extra service; weaker typing and ranking experience                                                                 |
| **Meilisearch**                | 1.60.2, 2026-12-17                                                    | Fast search-as-you-type                           | MIT core, some parts under Business Source licence; Cloud from $20. A competitor notes the free edition is single-node |
| **Typesense**                  | 30.2, 2026-04-19                                                      | Same, plus merchandising                          | GPL-3.0; index lives in memory                                                                                         |
| **Algolia**                    | Hosted                                                                | Best merchandising tools; Celio appears to use it | 10,000 searches and 100,000 records free on Grow, then $0.50 per 1,000 searches                                        |
| **Elasticsearch / OpenSearch** | 9.6 / 3.10.1                                                          | Large catalogues, custom ranking                  | Heavy to run                                                                                                           |

Sources: GitHub releases [measured]; [PostgreSQL 12 notes](https://www.postgresql.org/docs/release/12.0/) [measured]; [Meilisearch pricing](https://www.meilisearch.com/pricing) and [licence](https://github.com/meilisearch/meilisearch/blob/main/LICENSE); [Typesense comparison](https://typesense.org/docs/overview/comparison-with-alternatives.html) [vendor, competitor]; [Algolia pricing](https://www.algolia.com/pricing) [vendor].

- **Filters matter more than the search box** in clothing. Size filters must count **in-stock variants**, not products that once had that size. [opinion]
- **Semantic and image search:** the common design embeds catalogue images, finds near neighbours, then filters by stock and price. Boyner, a Turkish retailer, published such a system. [company-reported] [paper](https://www.researchgate.net/publication/399690685_Visual_Discovery_in_Retail_Operationalizing_AI-Powered_Visual_Search_at_Boyner). `pgvector` can hold the vectors inside PostgreSQL. [vendor] [pgvector](https://github.com/pgvector/pgvector)
- **Recommendations:** start with rules (same collection, complete the look, bought together). [opinion]

### C4. Cart and checkout correctness

**The lesson from Vendure.** Until version 3.7.4 it read the stock number, added to it in JavaScript, and wrote it back. Two simultaneous checkouts could each pass the check and both sell the same units. The advisory's fix is an atomic SQL update plus a row lock. [measured] [GHSA-8ghm-q833-cmgp](https://github.com/vendurehq/vendure/security/advisories/GHSA-8ghm-q833-cmgp)

One safe shape in PostgreSQL:

```sql
UPDATE inventory_level
SET reserved = reserved + $qty
WHERE variant_id = $v AND location_id = $l
  AND on_hand - reserved >= $qty;
-- 0 rows changed means "not enough stock": stop the checkout
```

It works because, at the default isolation level, PostgreSQL re-checks the `WHERE` condition on the updated row when two writers collide. [measured] [PostgreSQL docs](https://www.postgresql.org/docs/current/transaction-iso.html). Add a `CHECK (reserved <= on_hand)` constraint as a second guard, and lock lines in a fixed order to avoid deadlocks. [opinion]

**When to reserve.** Reserve when the shopper starts paying, with an expiry of about 15 minutes, not when they add to the cart. Cart holds let bots or idle carts block stock. [opinion]

**Checkout sequence** [opinion]

1. Recompute prices, discounts, shipping and tax on the server.
2. In one transaction: create the order as pending, copy all lines, reserve stock, write the outbox job.
3. Create the payment with an idempotency key tied to the attempt.
4. Redirect or show the hosted fields.
5. Mark paid **only** after a verified provider message or a server-side status check, with matching amount and currency.
6. Confirm the reservation. Release it on failure or expiry.
7. Run a scheduled job that asks the provider about payments stuck in pending.

**Provider facts to design around**

| Provider             | Behaviour                                                                                                                                                                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stripe**           | Signed webhooks; may arrive twice; order not guaranteed; idempotency keys on requests; 3-D Secure handled by its payment flow. [vendor] [webhooks](https://docs.stripe.com/webhooks), [idempotency](https://docs.stripe.com/api/idempotent_requests), [SCA](https://docs.stripe.com/strong-customer-authentication) |
| **Flouci**           | Signed with HMAC; 5 retries; tells you to call Verify Payment before delivery, and warns never to deliver on the success page. [vendor] [webhooks](https://docs.flouci.com/api-reference/payment-webhooks), [checklist](https://docs.flouci.com/getting-started/integration-checklist)                              |
| **Konnect**          | A plain `GET` carrying only a payment reference; no signature is documented. You must fetch the payment status yourself. [vendor] [webhook](https://docs.konnect.network/docs/en/api-integration/endpoints/webhook)                                                                                                 |
| **Cash on delivery** | No online event. Paid only when the courier hands over the money                                                                                                                                                                                                                                                    |

**One interface for all of them** [opinion]: `createPayment`, `getStatus`, `parseNotification`, `refund`, plus a list of capabilities (can refund by API, can capture later, currencies). Treat every notification as a hint and `getStatus` as the truth. Cash on delivery is a normal provider, with extra states: _to confirm by phone, handed to courier, collected, refused_.

Cash on delivery is large in Tunisia, but estimates run from 56% to 86% of orders and I found no primary figure. [unverified] It needs refusal tracking and phone confirmation from version one if Tunisia is the market.

**Tax.** Store tax rate and amount on each line at the time of sale. One country needs only a small rate table. Several EU countries justify a tax service. [opinion]

### C5. Accounts and sign-in

| Option                     | State today                                | Note                                                                                  |
| -------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------- |
| **Better Auth**            | 1.7.32, 2026-12-23; MIT                    | Plugins for two-factor, passkeys and admin. Joined Vercel in July 2026                |
| **Auth.js / next-auth**    | 4.24.15; version 5 still beta              | Now maintained by the Better Auth team, which recommends Better Auth for new projects |
| **Clerk**                  | Hosted; Pro from $20 a month billed yearly | Fast, but customer accounts live with a vendor                                        |
| **Own sessions in NestJS** | Your code                                  | Full control; you own reset, lockout and two-factor flows                             |

Sources: npm [measured]; [Better Auth blog](https://better-auth.com/blog) [vendor]; [Auth.js announcement, Sept 2025](https://github.com/nextauthjs/next-auth/discussions/13252) [company-reported]; [Clerk pricing](https://clerk.com/pricing) [vendor].

- **Patch discipline:** the 3 November 2026 release fixed 12 security issues, and recent advisories include critical ones. Enable only the plugins you use. [vendor] [advisories](https://github.com/better-auth/better-auth/security/advisories)
- **Trap for this team:** the NestJS integration is community-maintained and says Fastify support is beta. Its package also lists Express as a peer dependency. [measured] [docs](https://better-auth.com/docs/integrations/nestjs)
- **Guest checkout is required.** Baymard reports 18% drop out because of forced account creation. [measured by Baymard] [Baymard](https://baymard.com/learn/reduce-cart-abandonment). European data-protection authorities also recommend offering a guest mode or a voluntary account, in a text I found only in its consultation version. [measured] [EDPB, Dec 2025](https://www.edpb.europa.eu/system/files/2025-12/edpb-recommendations-202502-mandatory-user-accounts_en.pdf)
- **Staff are not customers.** Use a separate staff table and session, mandatory two-factor, permissions checked in the API, and an audit log. [opinion]

### C6. Admin dashboard

| Option                                                                                                                    | State                                                    | Verdict for this project [opinion]                                                               |
| ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Custom React**: Vite, TanStack Router 1.172.1, Query 5.108.9, Table 9.3.7, shadcn/ui, React Hook Form 7.94.0, Zod 4.6.7 | All active                                               | **Best fit.** Clothing screens are special: size × colour grids, stock per shop, return handling |
| **react-admin** 5.15.9, 2026-12-15                                                                                        | Active, MIT                                              | Fast for lists and forms; Material UI look                                                       |
| **Refine** 5.0.12, 2026-04-02                                                                                             | Last core release 8 months ago; last push September 2026 | Flexible, but slower activity is a warning                                                       |
| **Extend an engine's admin**                                                                                              | Medusa or Vendure                                        | Only if that engine is adopted                                                                   |

Versions: [measured], npm and GitHub.

- Build the size × colour grid editor first. It is the screen staff use most and the best showcase. [opinion]
- Charts: Recharts 3.11.3 is enough. Start with sales, returns rate by size, and low stock. [opinion]
- Keep the admin a separate app from the storefront. It needs no search indexing, has different security, and should not slow the shop. [opinion]

### C7. Campaigns and lookbooks

- SKIMS uses Sanity; Gymshark and Zalando show Contentful. [measured]
- Prices: Sanity free, then $15 per seat; Strapi Community is MIT and free, then $45 a month; Storyblok free, then $99; Payload is MIT. [vendor] [Sanity](https://www.sanity.io/pricing), [Strapi](https://strapi.io/pricing-self-hosted), [Storyblok](https://www.storyblok.com/pricing)
- **Advice** [opinion]: in version one, build 5 or 6 fixed blocks inside the admin (hero, product row, editorial image, text, lookbook with product links). Move to a CMS only when a non-technical person publishes campaigns weekly. Two admin systems on day one doubles training and sign-in work.

### C8. Background work and events

- **Outbox pattern:** save the order and the "send email" job in the same database transaction, so neither can exist without the other. [opinion] [microservices.io](https://microservices.io/patterns/data/transactional-outbox.html). Inditex publishes a library for exactly this. [measured]
- **pg-boss** 12.43.0 keeps jobs in PostgreSQL and can create them inside an existing transaction, with a Prisma adapter among others. [vendor] [pg-boss](https://github.com/timgit/pg-boss)
- **BullMQ** 6.9.1 is richer. It runs on Redis and, per its docs, now also on PostgreSQL. [vendor] [BullMQ](https://docs.bullmq.io/)
- **Choice:** pg-boss first. One database, no Redis, and the outbox comes nearly free. [opinion]
- **Email:** React Email 6.11.23 for templates; Resend 6.51.2 or any SMTP provider behind a small interface. [measured versions]
- **Scheduled jobs:** expire reservations, check stuck payments, rebuild the product feed, start and end price lists. [opinion]

### C9. Security and compliance

- **OWASP Top 10:2025** starts with broken access control, security misconfiguration and software supply-chain failures. [measured] [OWASP](https://owasp.org/Top10/2025/)
- **What that means here** [opinion]: check order ownership on every request, test each staff role, pin dependencies, and never accept a price from the browser.
- **Do not protect routes only in Next.js middleware.** Next.js now states its Proxy is not an authorization boundary. [vendor, Dec 2026] [release](https://nextjs.org/blog/december-2026-security-release)
- **Patch monthly.** Next.js published security releases in both November and December 2026. [vendor]
- **Card data:** never let card numbers touch your server.
  - Shops that embed a provider's payment form must confirm their page is protected from script attacks.
  - Shops that fully redirect to the provider's page are outside that specific criterion.
  - [measured, Feb 2025] [PCI Council](https://blog.pcisecuritystandards.org/faq-clarifies-new-saq-a-eligibility-criteria-for-e-commerce-merchants)
  - A redirect is therefore the simplest start. [opinion]
- **Bots:** rate-limit sign-in, password reset, coupon tries and checkout. Several fashion sites I requested sit behind Cloudflare, Akamai or DataDome. [measured]
- **Privacy:** export and delete customer data, set retention periods, and load marketing scripts only after consent. For Tunisia, the 2004 law is the baseline; sources disagree on whether a 2025–2026 replacement is in force. [unverified] **Ask a local lawyer.**
- **Accessibility:** the European Accessibility Act covers e-commerce and has applied since 28 June 2025, with an exemption for very small service companies. [unverified: legal summaries] [Commission](https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/european-accessibility-act-eaa_en), [CMS Law](https://cms.law/en/ita/legal-updates/european-accessibility-act-what-does-this-mean-for-your-organisation). Building to WCAG 2.1 AA from the start is cheaper than repair. [opinion]

### C10. Search engines and AI assistants

**Google, real and worth doing on day one**

- Mark up a clothing product as `ProductGroup` with `variesBy` and `hasVariant`. [vendor] [Google](https://developers.google.com/search/docs/appearance/structured-data/product-variants)
- Give each variant a distinct URL, by path (`/shirt/green`) or query (`?color=green`), with one canonical URL. [vendor] [Google](https://developers.google.com/search/docs/specialty/ecommerce/designing-a-url-structure-for-ecommerce-sites)
- Merchant Center needs `item_group_id` to group variants for free listings. [vendor] [Google](https://support.google.com/merchants/answer/6324507)
- Product images must be at least 500 × 500 pixels, enforced from 31 January 2027. [vendor] [Google](https://support.google.com/merchants/answer/7052112)

**AI shopping: what is real**

| Item                                                         | Status                                                                                                                                                                                                                                                                                                                     | Action                                           |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **OpenAI product discovery**                                 | Since March 2026 merchants share product feeds through the Agentic Commerce Protocol. Its feed takes one row per variant; checkout is a separately enabled integration. [vendor] [OpenAI](https://openai.com/index/powering-product-discovery-in-chatgpt/), [feed spec](https://developers.openai.com/commerce/specs/feed) | Generate the feed from the same data as Google's |
| **OpenAI in-chat checkout**                                  | Reported as scaled back in March 2026 after few merchants went live. [unverified] [Rye](https://rye.com/blog/openai-chatgpt-checkout-agentic-commerce)                                                                                                                                                                     | Skip                                             |
| **Universal Commerce Protocol** (Google, Shopify and others) | Open standard, latest release 2026-08-25. Google's page still shows a waitlist. [measured / vendor] [Google](https://developers.google.com/merchant/ucp), [ucp.dev](https://ucp.dev/)                                                                                                                                      | Watch; a clean checkout API keeps the door open  |
| **llms.txt**                                                 | Google says it ignores the file. [vendor] [Google](https://developers.google.com/search/docs/appearance/ai-features)                                                                                                                                                                                                       | Not needed for Google                            |
| **Volume**                                                   | Shopify reports AI-channel orders up 6.6 times over the 2026 Black Friday weekend. It names electronics, home and sporting goods as the stronger categories, not clothing. [company-reported] [Shopify](https://www.shopify.com/news/bfcm-data-2026)                                                                       | Growing, from an unknown base                    |

### C11. Languages, direction and currency

- Put the language in the URL (`/fr/...`, `/ar/...`) and add `hreflang` links with an `x-default`. [vendor] [Google](https://developers.google.com/search/docs/specialty/international/localized-versions)
- next-intl 4.17.5 is active for Next.js. [measured]
- **Arabic affects layout, not only words.** Use logical CSS (start/end instead of left/right) from the first component. Retrofitting is painful. [opinion] Tailwind has `rtl` and `ltr` variants. [vendor]
- Translate product names in dedicated tables, not duplicated products. [opinion]
- Use fixed prices per currency, not live conversion. Clothing prices are commercial decisions. [opinion]

### C12. Testing, monitoring, delivery and cost

**Test first, in this order** [opinion]

1. Money: rounding, three-decimal currency, discounts, partial refunds.
2. Stock: 50 parallel checkouts for the last 5 units must produce exactly 5 orders.
3. Payments: duplicate, late, out-of-order and forged notifications.
4. Permissions: each role against each admin action.
5. One browser test from product page to paid order to admin.

Tools: Vitest 5.1.2, Testcontainers 12.2.3 (a real PostgreSQL in tests), Playwright 1.66.1, axe for accessibility. [measured versions] NestJS 12 already defaults new projects to Vitest. [unverified] [migration guide](https://dev.to/fabwaseem/nestjs-12-migration-guide-upgrading-from-v11-tested-and-benchmarked-3nd9)

**Monitoring:** Sentry (Team $29 a month, 50,000 errors), Pino logs with an order ID, and alerts on business signals: no orders for N hours, payments stuck in pending, webhook failures. [vendor price] [Sentry](https://sentry.io/pricing/) [opinion on signals]

**Hosting at small scale**

| Shape                                | Rough monthly cost                                                            | Basis                                                                                                                                                                                                                            |
| ------------------------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One server with Coolify**          | From about €6, realistically more for a larger machine, plus off-site backups | Hetzner plans from €5.49–€5.99 without VAT; Coolify self-hosted is free and asks for 2 cores and 2 GB for itself. [vendor] [Hetzner](https://www.hetzner.com/cloud), [Coolify](https://coolify.io/docs/get-started/installation) |
| **Railway, everything**              | About $20–$25                                                                 | My arithmetic: list rates equal about $10 per GB of memory and $20 per CPU a month; assumed 1.75 GB and 0.2 CPU on average. [vendor rates] [Railway](https://railway.com/pricing)                                                |
| **Vercel + Neon + a small API host** | About $45–$75                                                                 | Vercel Pro $20 regular price, Neon estimate $16, API and worker $10–$20, extras. [vendor rates] [Vercel](https://vercel.com/pricing), [Neon](https://neon.com/pricing)                                                           |

Payment fees, email volume and images are extra. The totals are estimates. [opinion]

**Repository:** pnpm 12.30.1 workspaces with Turborepo 2.11.17. [measured versions] Suggested layout: `apps/api`, `apps/storefront`, `apps/admin`, `packages/contracts`, `packages/ui`, `packages/config`. The worker is the API code started in another mode. [opinion]

### C13. Mobile

- Responsive web first, designed for phones. [opinion]
- A native app earns its place with repeat buyers, notifications and in-store features. Zalando shows React Native works at the top end, but it moved there from existing apps over about a year and a half. [company-reported]
- If an app comes later, Expo 58.1.5 and React Native 0.89.1 reuse the team's skills and the same API. [measured versions] This is one real reason to keep the API separate from Next.js. [opinion]

---

## D. How to write the plan

### Documents and order [opinion, from common practice]

1. **Product brief** (1–2 pages): market, customer, goal, what version one will **not** do.
2. **Requirements:** shopper and staff journeys with acceptance checks.
3. **Domain model:** glossary, tables, and state diagrams for order, payment, shipment and return.
4. **Architecture decisions:** one short record each, with rejected options. [ADR reference](https://adr.github.io/)
5. **Design direction:** brand, components, key screens.
6. **Roadmap:** phases, each with a demo and a check that can fail.
7. **Operations notes:** backups, secrets, deploy, incident steps.

### Phase order

| Phase                      | Contents                                                                                                  | Exit check                                        |
| -------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **0. Walking skeleton**    | Repository, CI, deploy, one seeded product from database to live page to admin                            | A change reaches production automatically         |
| **1. Catalogue and stock** | Products, colours, sizes, images, locations, stock history; admin grid; public pages with structured data | Staff add a real product without a developer      |
| **2. Money path**          | Cart, guest checkout, cash on delivery, reservations, order snapshot, emails, admin orders                | The 50-buyers-for-5-units test passes             |
| **3. Online payment**      | One provider, webhooks, reconciliation, refunds                                                           | Duplicate and forged notifications change nothing |
| **4. After sale**          | Shipping labels or courier export, returns, exchanges, stock back in                                      | A partial return refunds the right amount         |
| **5. Find and sell**       | Search, filters, promotions, collections, campaign blocks, product feeds                                  | Filters show only sizes in stock                  |
| **6. Launch hardening**    | Roles, two-factor, audit log, legal pages, consent, accessibility, load test, restore test                | A backup is restored, not only taken              |
| **Later**                  | Loyalty, wish list, store pickup, app, visual search                                                      |                                                   |

Checkout cannot be trusted before variants, stock per location, an integer money type, order snapshots, and server-side pricing exist. Admin screens are built **inside** each phase, never at the end.

### Version one scope [opinion]

- **In:** one country, one or two languages, one currency, guest checkout, cash on delivery plus one online provider, returns, basic promotions, two or three staff roles.
- **Out:** marketplace, loyalty points, native app, AI stylist, multiple warehouses with smart routing. The schema should still have a location column.

### Classic mistakes, and where ZiwiShop stood

| Mistake                        | In the old project              | Fix                                              |
| ------------------------------ | ------------------------------- | ------------------------------------------------ |
| Decimal money                  | Yes                             | Integer plus currency, decimals per currency     |
| Stock on the product           | Yes                             | Stock per variant and location                   |
| No order snapshot              | Risk: not confirmed in this leg | Copy name, price, tax and address into the order |
| `isPaid` / `isDelivered` flags | Yes                             | Separate payment, fulfilment and return states   |
| Read, compute, write stock     | Not checked                     | One conditional SQL update                       |
| Paid on the success page       | Not checked                     | Verified notification plus status check          |
| No server rendering            | Yes                             | Server-rendered catalogue                        |
| Admin last                     | Not checked                     | Admin in every phase                             |

### What Anthropic published on large builds with agents

- **Spec first.** Ask Claude to interview you, write `SPEC.md`, then build from it in a **fresh session**, so the build starts with a clean context and a written definition of done. [vendor] [Best practices](https://code.claude.com/docs/en/best-practices)
- **Give it a check that passes or fails.** Without one, "looks done" is all it has. [vendor] same page
- **Keep `CLAUDE.md` short.** Exact commands, misleading spots, and decisions not visible in code. The docs recommend staying under 200 lines. [vendor] same page
- **Rules without exceptions belong in hooks, deny rules or CI,** not in prose. [vendor, 16 Dec 2026] [Rethinking best practices](https://claude.dev/blog/rethinking-claude-code-best-practices)
- **Agree what "done" means before each chunk.** In a March 2026 experiment a builder and a separate evaluator negotiated a contract first, and the evaluator tested the running app with Playwright. The full setup took 6 hours and $200, against 20 minutes and $9 for a single agent, with clearly better output. [company-reported] [Harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- **Keep the plan at product level.** The same post warns that wrong technical detail in an early spec cascades into the build. [company-reported]
- **One feature at a time, with a progress file and Git history** to carry memory between sessions. [company-reported, Nov 2025] [Effective harnesses](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- **Tests steer the agents.** The C-compiler project's author says most of his effort went into tests and feedback around Claude. [company-reported] [C compiler](https://www.anthropic.com/engineering/building-c-compiler)

---

## Questions whose answers change the choice

| Question                                          | If A                                                                                                           | If B                                                                                         |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **1. Which country sells first?**                 | Tunisia or neighbours: cash on delivery, Konnect or Flouci, three-decimal currency, custom or open-source core | France/EU: Stripe or Adyen, EU price and accessibility rules; Shopify becomes a strong rival |
| **2. Real shop or showcase?**                     | Real sales soon: adopt Shopify or Medusa                                                                       | Flagship: custom core, small scope                                                           |
| **3. Is there a real brand and stock behind it?** | Yes: photos, couriers and returns drive the plan                                                               | No: use test payments and seeded data, and say so publicly                                   |
| **4. How many products?**                         | Up to a few thousand: PostgreSQL search                                                                        | Tens of thousands: a search engine from phase 1                                              |
| **5. One country or several?**                    | One: simple tax table                                                                                          | Several: price lists, tax service, `hreflang` from the start                                 |
| **6. Physical shops?**                            | Yes: stock per shop, pickup, perhaps a till                                                                    | Online only: one location, same schema                                                       |
| **7. Who edits campaigns?**                       | The team: blocks in the admin                                                                                  | A marketer, weekly: a CMS                                                                    |
| **8. Expected traffic and launches?**             | Steady: one server is enough                                                                                   | Timed "drops": queueing, load tests, bot protection                                          |
| **9. Which languages?**                           | French only: simpler                                                                                           | Arabic too: right-to-left from the first component                                           |
| **10. Is GPL acceptable?**                        | Yes: Vendure stays on the table                                                                                | No: Medusa's MIT core or custom                                                              |

---

## Recommendation

**Build a custom modular monolith, with a deliberately small first version.**

| Part            | Choice                                                                                                                                        | Why                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Core**        | One NestJS 12 app on Fastify, split into modules: catalogue, pricing, inventory, cart, order, payment, fulfilment, returns, identity, content | One place for the rules that both shop and admin need. Team already knows it. Leaves room for an app |
| **Database**    | PostgreSQL 18.7 now; 19 after its first fix releases                                                                                          | Row guarantees for stock and money; same family as the leading engines                               |
| **Data access** | Prisma, with hand-written SQL for the stock update. Pick 7 or 8 by a spike in phase 0                                                         | See below                                                                                            |
| **Storefront**  | Next.js 16.5 with Cache Components                                                                                                            | Server rendering and tagged caching suit a catalogue; best evidence in fashion                       |
| **Admin**       | Separate Vite + React app with TanStack and shadcn/ui                                                                                         | The clothing screens are special, and this is the showcase                                           |
| **Jobs**        | pg-boss                                                                                                                                       | Same transaction as the order; no Redis                                                              |
| **Search**      | PostgreSQL behind an interface; Meilisearch or Typesense later                                                                                | Avoid a second system before it is needed                                                            |
| **Sign-in**     | Better Auth for customers; separate staff identity with two-factor. Test the Fastify fit in phase 0                                           | Active and complete, with a known integration risk                                                   |
| **Payments**    | One interface; cash on delivery plus one provider for the chosen country                                                                      | Country not decided                                                                                  |
| **Content**     | Fixed blocks in the admin                                                                                                                     | No second system yet                                                                                 |
| **Hosting**     | One server with Coolify, or Railway; CDN in front                                                                                             | Low cost; nothing ties the code to one host                                                          |

**The Prisma decision.** Version 8.0.1 reached npm on 22 December 2026. It is declared production-ready on PostgreSQL only, and Prisma 7 gets 18 more months of support. [vendor] [release notes, via Releasebot](https://releasebot.io/updates/prisma) One independent test found everyday queries 22–32% slower than version 7, and notes missing features such as client extensions and read replicas. [unverified] [Sulat](https://news.sulat.com/2026/12/24/prisma-orm-8/) In phase 0, test three things on version 8: the conditional stock update inside a transaction, a migration with data, and pg-boss in the same transaction. If all pass, start on 8 to avoid a rewrite. If one fails, use 7.10.1.

**The TypeScript decision.** Use TypeScript 6.0.3 for the API. TypeScript 7.1 is out, but on 21 December the NestJS maintainer wrote that CLI support is an unreleased draft and to stay on 6. [company-reported] [issue 3479](https://github.com/nestjs/nest-cli/issues/3479)

**Why not Next.js alone?** It would mean fewer moving parts and is a fair choice for one developer. I prefer a separate core because the admin, the worker, payment notifications and a possible app all need the same rules. [opinion]

### What would overturn this

1. **The goal becomes sales within weeks.** Then use Shopify if the country's payments work, otherwise Medusa.
2. **The team is one part-time person.** Then use Vendure or Medusa and spend the effort on storefront and admin extensions.
3. **France or the EU is the market and showcase value drops.** Shopify's cost is hard to beat.
4. **Phase 2 cannot pass its stock and money tests in reasonable time.** Stop and move the core to Vendure, whose NestJS base keeps some knowledge useful. The storefront and admin design survive if they talk to a clean API.
5. **Business-customer features become central** (company accounts, quotes, contract prices). Engines already sell these.

---

## Version table

All checked 2026-12-24. Versions and dates came from the npm registry API, the GitHub API and endoflife.date. The npm web pages linked below open in a browser but refuse scripts.

| Name                           | Latest stable        | Released                  | Source                                                           |
| ------------------------------ | -------------------- | ------------------------- | ---------------------------------------------------------------- |
| Node.js (LTS)                  | 26.15.1              | 2026-12-17                | [endoflife.date](https://endoflife.date/nodejs)                  |
| PostgreSQL 19                  | 19.0                 | 2026-11-19                | [postgresql.org](https://www.postgresql.org/docs/current/)       |
| PostgreSQL 18                  | 18.7                 | 2026-11-12 (Neon's table) | [Neon](https://neon.com/docs/postgresql/postgres-version-policy) |
| MongoDB                        | 9.0.9                | 2026-12-09                | [endoflife.date](https://endoflife.date/mongodb)                 |
| Redis                          | 8.12.2               | 2026-12-08                | [endoflife.date](https://endoflife.date/redis)                   |
| TypeScript                     | 7.1.2                | 2026-12-17                | [npm](https://www.npmjs.com/package/typescript)                  |
| TypeScript 6 (use with NestJS) | 6.0.3                | 2026-04-16                | [npm](https://www.npmjs.com/package/typescript)                  |
| NestJS                         | 12.7.6               | 2026-12-22                | [npm](https://www.npmjs.com/package/@nestjs/core)                |
| Fastify                        | 5.12.10              | 2026-12-15                | [npm](https://www.npmjs.com/package/fastify)                     |
| Express                        | 5.3.0                | 2026-10-09                | [npm](https://www.npmjs.com/package/express)                     |
| Prisma                         | 8.0.1                | 2026-12-22                | [npm](https://www.npmjs.com/package/prisma)                      |
| Prisma 7                       | 7.10.1               | 2026-10-15                | [npm](https://www.npmjs.com/package/prisma)                      |
| Drizzle ORM                    | 0.45.4 (1.0 in beta) | 2026-10-08                | [npm](https://www.npmjs.com/package/drizzle-orm)                 |
| Mongoose                       | 9.13.6               | 2026-12-15                | [npm](https://www.npmjs.com/package/mongoose)                    |
| React                          | 19.3.1               | 2026-10-14                | [npm](https://www.npmjs.com/package/react)                       |
| Next.js                        | 16.5.3               | 2026-12-17                | [GitHub](https://github.com/vercel/next.js/releases)             |
| React Router                   | 8.5.5                | 2026-12-16                | [npm](https://www.npmjs.com/package/react-router)                |
| TanStack Start                 | 1.170.3              | 2026-12-23                | [npm](https://www.npmjs.com/package/@tanstack/react-start)       |
| Astro                          | 7.5.3                | 2026-12-21                | [npm](https://www.npmjs.com/package/astro)                       |
| Nuxt                           | 4.7.1                | 2026-11-30                | [npm](https://www.npmjs.com/package/nuxt)                        |
| SvelteKit                      | 3.7.0                | 2026-12-22                | [npm](https://www.npmjs.com/package/@sveltejs/kit)               |
| Vite                           | 8.4.6                | 2026-12-24                | [npm](https://www.npmjs.com/package/vite)                        |
| Tailwind CSS                   | 4.3.5                | 2026-11-06                | [npm](https://www.npmjs.com/package/tailwindcss)                 |
| shadcn CLI                     | 4.24.1               | 2026-12-04                | [npm](https://www.npmjs.com/package/shadcn)                      |
| TanStack Query                 | 5.108.9              | 2026-12-18                | [npm](https://www.npmjs.com/package/@tanstack/react-query)       |
| TanStack Table                 | 9.3.7                | 2026-12-22                | [npm](https://www.npmjs.com/package/@tanstack/react-table)       |
| TanStack Router                | 1.172.1              | 2026-12-23                | [npm](https://www.npmjs.com/package/@tanstack/react-router)      |
| React Hook Form                | 7.94.0               | 2026-12-18                | [npm](https://www.npmjs.com/package/react-hook-form)             |
| Zod                            | 4.6.7                | 2026-10-12                | [npm](https://www.npmjs.com/package/zod)                         |
| react-admin                    | 5.15.9               | 2026-12-15                | [npm](https://www.npmjs.com/package/react-admin)                 |
| Refine core                    | 5.0.12               | 2026-04-02                | [npm](https://www.npmjs.com/package/@refinedev/core)             |
| Recharts                       | 3.11.3               | 2026-11-29                | [npm](https://www.npmjs.com/package/recharts)                    |
| Better Auth                    | 1.7.32               | 2026-12-23                | [npm](https://www.npmjs.com/package/better-auth)                 |
| next-auth                      | 4.24.15              | 2026-07-20                | [npm](https://www.npmjs.com/package/next-auth)                   |
| pg-boss                        | 12.43.0              | 2026-12-17                | [npm](https://www.npmjs.com/package/pg-boss)                     |
| BullMQ                         | 6.9.1                | 2026-12-23                | [npm](https://www.npmjs.com/package/bullmq)                      |
| Stripe Node SDK                | 23.4.0               | 2026-12-17                | [npm](https://www.npmjs.com/package/stripe)                      |
| React Email                    | 6.11.23              | 2026-12-23                | [npm](https://www.npmjs.com/package/react-email)                 |
| Resend SDK                     | 6.51.2               | 2026-12-23                | [npm](https://www.npmjs.com/package/resend)                      |
| next-intl                      | 4.17.5               | 2026-12-23                | [npm](https://www.npmjs.com/package/next-intl)                   |
| Meilisearch                    | 1.60.2               | 2026-12-17                | [GitHub](https://github.com/meilisearch/meilisearch/releases)    |
| Typesense                      | 30.2                 | 2026-04-19                | [GitHub](https://github.com/typesense/typesense/releases)        |
| OpenSearch                     | 3.10.1               | 2026-11-24                | [endoflife.date](https://endoflife.date/opensearch)              |
| Medusa                         | 2.25.4               | 2026-12-24                | [GitHub](https://github.com/medusajs/medusa/releases)            |
| Vendure                        | 3.9.0                | 2026-12-18                | [GitHub](https://github.com/vendurehq/vendure/releases)          |
| Saleor                         | 3.23.56              | 2026-12-18                | [GitHub](https://github.com/saleor/saleor/releases)              |
| Sylius                         | 2.3.6                | 2026-12-21                | [GitHub](https://github.com/Sylius/Sylius/releases)              |
| Spree                          | 6.1.1                | 2026-12-16                | [GitHub](https://github.com/spree/spree/releases)                |
| Solidus                        | 4.8.3                | 2026-12-15                | [GitHub](https://github.com/solidusio/solidus/releases)          |
| Payload                        | 3.97.0               | 2026-12-16                | [GitHub](https://github.com/payloadcms/payload/releases)         |
| Shopware                       | 6.7.17.1             | 2026-12-15                | [GitHub](https://github.com/shopware/shopware/releases)          |
| Shopify Hydrogen               | 2026.10.5            | 2026-12-18                | [npm](https://www.npmjs.com/package/@shopify/hydrogen)           |
| Sanity                         | 7.1.0                | 2026-12-15                | [npm](https://www.npmjs.com/package/sanity)                      |
| Strapi                         | 5.68.0               | 2026-12-23                | [GitHub](https://github.com/strapi/strapi/releases)              |
| Vitest                         | 5.1.2                | 2026-11-25                | [npm](https://www.npmjs.com/package/vitest)                      |
| Playwright                     | 1.66.1               | 2026-12-17                | [npm](https://www.npmjs.com/package/@playwright/test)            |
| Testcontainers (Node)          | 12.2.3               | 2026-12-14                | [npm](https://www.npmjs.com/package/testcontainers)              |
| Sentry SDK                     | 11.29.0              | 2026-12-21                | [npm](https://www.npmjs.com/package/@sentry/node)                |
| pnpm                           | 12.30.1              | 2026-12-17                | [npm](https://www.npmjs.com/package/pnpm)                        |
| Turborepo                      | 2.11.17              | 2026-12-17                | [npm](https://www.npmjs.com/package/turbo)                       |
| Coolify                        | 4.7.13               | 2026-12-19                | [GitHub](https://github.com/coollabsio/coolify/releases)         |
| Dokploy                        | 0.31.13              | 2026-12-19                | [GitHub](https://github.com/Dokploy/dokploy/releases)            |
| Expo                           | 58.1.5               | 2026-12-22                | [npm](https://www.npmjs.com/package/expo)                        |
| React Native                   | 0.89.1               | 2026-12-15                | [npm](https://www.npmjs.com/package/react-native)                |

**Starters to avoid copying blindly.** `medusajs/nextjs-starter-medusa` is archived on GitHub. `vercel/commerce` calls itself deprecated and points to `vercel/shop`. [measured]

---

## Could not verify

- **Zara's storefront stack.** The site returned only a small challenge page. Rendering approach, search vendor and image pipeline are unknown.
- **hm.com main platform, uniqlo.com and cos.com page source.** All refused the request.
- **ASOS's current web framework.** Sources are old; its blog refused the request.
- **Mango on Next.js.** Hosting on Vercel is measured; the framework comes from a scanning site.
- **Search vendors** for most brands. Algolia appears in the source of Gymshark, SKIMS and Everlane, and in Celio's robots file, which is a hint, not proof of use.
- **Back offices of any brand.** Page source shows the shop platform only, never stock or finance systems.
- **commercetools and BigCommerce prices**, from third parties only.
- **Share of cash on delivery in Tunisia.** Sources conflict (56% to 86%).
- **Tunisia's new data-protection law** and the exact legal duties of an online shop there.
- **EU 30-day price rule and accessibility exemption details.** I read summaries, not the legal texts.
- **Final version of the European guest-checkout recommendations.** Only the consultation version was found.
- **Prisma 8 speed.** Prisma says it is faster than version 7; one outside test says everyday queries are slower. Not tested here.
- **Whether pg-boss's Prisma adapter supports Prisma 8.** To test in phase 0.
- **Whether Konnect signs its notifications.** None is documented on the page I read.
- **Exact Hetzner price for a 4–8 GB server** and Resend's paid price.
- **Whether Vercel's free plan allows a commercial shop.** The pages I read did not state it.
- **Pages I read only through a search summary**, because they refused my request or I did not open them: both Medium articles (Inditex, ASOS), the Microsoft talk on ASOS, Modaes, Marketing Interactive, dnsgurus, CMS Law, RPC, Baymard, the Boyner paper, Elogic, Arrowbin, the Swell comparison, Rye, and the NestJS migration guide.
- **The old ZiwiShop code.** This leg used the description given in the brief and did not open the repository.
