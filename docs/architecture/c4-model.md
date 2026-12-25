# ZIWI in four zooms

The C4 model: the same shop from far, from near, from inside the API, and on the server. "Today" exists; everything else
carries the step of [the roadmap](../../work/ROADMAP.md) that builds it. The reasons are in
[the decisions](../adr/README.md). Which part of the code uses which is in [the code map](../CODEBASE_MAP.md).

## 1. Who uses it

```mermaid
flowchart LR
  buyer([Buyer])
  staff([Shop staff])
  ziwi[ZIWI<br/>shop and admin]
  pay[Payment company<br/>step 4]
  mail[E-mail service<br/>step 3]
  courier[Courier<br/>step 5]
  buyer -->|looks and buys| ziwi
  staff -->|run the shop| ziwi
  ziwi -.->|takes a payment| pay
  ziwi -.->|sends messages| mail
  staff -.->|hand over parcels| courier
```

People use it in Arabic, French or English. No outside company is connected today. In Version 1 staff type the tracking
number of a parcel: there is no link to the courier's system.

## 2. The parts

```mermaid
flowchart LR
  buyer([Buyer]) --> storefront[Shop front<br/>Next.js, today]
  staff([Shop staff]) --> admin[Admin<br/>Vite and React, today]
  storefront -.->|plan 01| client[Contract client<br/>generated, today]
  admin --> client
  client --> api[API<br/>NestJS on Fastify, today]
  api -.-> db[(PostgreSQL<br/>step 1)]
  api -.-> jobs[Background work<br/>pg-boss, step 3]
  jobs -.-> db
```

| Part            | Folder                                                     | Job                                                                                                                                     |
| --------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Shop front      | [apps/storefront](../../apps/storefront/README.md)         | Shows the shop. Its pages are made on the server, so they open fast and search engines read them. Decides nothing about prices or stock |
| Admin           | [apps/admin](../../apps/admin/README.md)                   | Where staff work. No sign-in until step 7, so never online before                                                                       |
| API             | [apps/api](../../apps/api/README.md)                       | The only place where a rule about prices, stock or orders lives                                                                         |
| Contract client | [packages/api-client](../../packages/api-client/README.md) | The one way both fronts talk to the API. Generated from the contract, `apps/api/openapi.json`, which the API writes                     |

## 3. Inside the API

Today: a health route, the check of the settings, the one error format, and the writer of the contract. Ten modules
follow, each created when its step starts ([decision 0001](../adr/0001-own-code-one-core.md)):

| Module    | What it holds                                          | Step    |
| --------- | ------------------------------------------------------ | ------- |
| Catalogue | Products, colours, sizes, variants, in three languages | 1 and 2 |
| Stock     | Pieces per variant and place, with a history           | 2       |
| Pricing   | Prices in whole coins, sale prices                     | 1 and 6 |
| Bag       | What a buyer chose before paying                       | 3       |
| Order     | Its own copy of the facts, its states                  | 3       |
| Payment   | One interface, the ways to pay behind it               | 3 and 4 |
| Delivery  | Cost, sending whole or in part, tracking               | 3 and 5 |
| Returns   | Reason, fee, refund total                              | 5       |
| Identity  | Buyers and staff, kept apart                           | 3 and 7 |
| Content   | Bar on top, home page, pages                           | 2 and 6 |

A module may use what the app itself shares (settings, error format). It uses another module only through the files that
module lists in its own `README.md`. A check refuses any other import.

## 4. Where it will run

Nothing is hosted today. The plan for step 7, on the owner's own server
([decision 0019](../adr/0019-our-own-server.md)):

```mermaid
flowchart LR
  visitor([Visitor]) --> nginx[nginx<br/>HTTPS]
  subgraph server [The owner's server]
    nginx --> front[Shop front<br/>container]
    nginx --> back[API<br/>container]
    nginx --> files[Admin<br/>plain files]
    back --> data[(PostgreSQL)]
  end
  github[GitHub<br/>runs the one check] -.->|main branch only| server
```

What must still be proved there is on [the deployment page](../devops-ci-note.md).

## One request, from the click to the answer and back

The one path that works today: the admin asks whether the API runs.

1. A person opens the admin, or presses "Try again" on its Home page.
2. `apps/admin/src/app/ApiStatus.tsx` asks TanStack Query for the answer. Query keeps it and knows when it is being
   fetched again. It does not try again by itself: the page says at once what is true now.
3. `healthLive()` of `@ziwishop/api-client` sends `GET /api/health/live`. The function was generated from the contract; no
   address is written by hand. After five seconds without an answer the admin gives up.
4. In the API, the browser's address is checked first: only an address named in `CORS_ORIGINS` may read the answer
   (`apps/api/src/create-app.ts`).
5. `HealthController` answers `{ status, version }`. An error would leave as one shape, `application/problem+json`
   (`apps/api/src/problem-details.ts`).
6. The admin shows "Running" with the version, or "Not reachable" with a button.

From plan 01 on, the path to follow is the product page: shop front, client, API, PostgreSQL, and back. Write it here then.

## What holds the three apps together

`pnpm run contract:check` fails when the API's code, the contract file and the generated client are not in step. A change
of a route and the screens that use it land in one commit: [how to change the contract](../how-to/change-the-contract.md).
