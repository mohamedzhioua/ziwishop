# ZIWI in four views

ZIWI is an online shop for clothes, with an admin of its own: the pages where staff run the shop. This page shows it four
times: from far away, its programs, one request in motion, and where it runs. That way of drawing is called the C4 model.

- **Today** exists and works, on the machine of whoever builds it. Nothing is online: the shop opens at the end of step 7.
- **Step 3 to step 7** are planned: 3 buying, 4 paying online, 5 after the sale, 6 find and sell, 7 safe to open. Plan 03
  builds step 3, and so on ([the roadmap](../../work/ROADMAP.md)).
- **(proposed)** stands behind a decision that the owner has not accepted yet.
- **In the drawings of parts 1 and 2** a full line works today, and a dotted one is planned.

Two pages go further in: [how the API is built](backend-design.md) and [what the database keeps](data-model.md). The reasons
are in [the decisions](../adr/README.md), and the code that exists is in [the code map](../CODEBASE_MAP.md).

## 1. People and outside systems

```mermaid
flowchart LR
  buyer([Buyers])
  staff([Shop staff])
  ziwi["ZIWI<br/>shop front and admin"]
  mail["E-mail service"]
  pay["Payment company<br/>step 4"]
  courier["Courier<br/>step 5"]
  buyer -->|look and buy in Tunisia today, elsewhere from step 4 on| ziwi
  staff -->|look after products, stock and orders| ziwi
  ziwi -.->|sends messages| mail
  ziwi <-.->|asks for money, hears that it came| pay
  staff -.->|hand over parcels| courier
  buyer -.->|types in the card| pay
```

- **Buyers** come mostly on a phone. They read Arabic, French or English.
- **Staff** use the admin in the same three languages. It has no sign-in before step 7, so until then it is never online.
- **No outside company is connected today, and none is chosen.** The choice depends on the countries the shop sells in:
  Tunisia, France and the United Kingdom ([decision 0032](../adr/0032-countries-chosen-first.md)).
- **A card number never reaches us** (step 4). The buyer types it in at the payment company.
- **The courier's system is not connected in Version 1,** which is step 1 to 7. Staff type in the tracking number of a parcel.

## 2. The programs

```mermaid
flowchart LR
  buyer([Browser of a buyer])
  storefront["Shop front<br/>apps/storefront<br/>today"]
  subgraph staff [Browser of staff]
    admin["Admin<br/>apps/admin<br/>today"]
  end
  api["API<br/>apps/api<br/>today"]
  db[("PostgreSQL<br/>today")]
  buyer -->|asks for a page| storefront
  storefront -->|the facts for a page| api
  buyer -->|"pictures, the bag and its purchase"| api
  admin -->|what staff see| api
  api -->|reads and writes| db
```

| Part            | Folder                                                     | What it does                                                               | How it runs                       |
| --------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------- |
| Shop front      | [apps/storefront](../../apps/storefront/README.md)         | Makes the pages that buyers see. Built with Next.js                        | A program on the server           |
| Admin           | [apps/admin](../../apps/admin/README.md)                   | The pages where staff work. Built with Vite and React                      | Plain files. A browser runs them  |
| API             | [apps/api](../../apps/api/README.md)                       | The place for every rule about prices, stock and orders. Built with NestJS | A program on the server           |
| Contract client | [packages/api-client](../../packages/api-client/README.md) | One function for each question to the API                                  | No program: code inside the front |
| PostgreSQL      | none: a ready program                                      | The database                                                               | A program on the server           |

**Who talks to whom:**

- **The shop front asks the API** while it makes a page: for what the page shows, and for the menu and the bar. Only the
  pictures and words of its home page are still a sample. [How the shop front is built](storefront-design.md).
- **The browser of a buyer asks the API itself** for pictures, for the bag and for its checkout. It asks
  at the address of the shop, and nginx or the shop front passes that on. The bag belongs to one person, so it is never
  kept with a page.
- **The admin asks the API** from the browser of staff: for the products with their stock, the sizes, the size guides, the
  categories, the collections, the bar, the settings of a country, the orders and their notes, all of which it also changes
  there, for the customers, and on Home for what there is to do, how a country sells, and whether it runs.
  [How the admin is built](admin-design.md).
- **Only the API talks to PostgreSQL,** to the e-mail service, once `MAIL_URL` names one, and to the payment company (step
  4).
- **The two fronts never talk to each other.** A front shows and asks. It decides nothing about prices or stock: that is for
  the API.

**Inside the API** there will be ten modules, one for each subject, such as `pricing` or `stock`.
[The page on the API](backend-design.md) says what each one owns and may use.

**Work that nobody waits for,** such as freeing what somebody left in a checkout, runs inside the program of the API until
it gets in the way there ([decision 0011](../adr/0011-background-work.md)).

**What holds the parts together.** The API writes down what it promises in one file, the contract: `apps/api/openapi.json`.
The contract client is generated from it, and both fronts use it.
`pnpm run contract:check` fails when the API, the contract and the client do not fit. So a change of the API and of the pages
that use it lands in one commit: [how to change the contract](../how-to/change-the-contract.md).

## 3. One request in motion

A product comes onto the page of a buyer.

```mermaid
sequenceDiagram
  actor buyer as Browser of a buyer
  participant front as Shop front
  participant api as API
  participant db as PostgreSQL
  buyer->>front: 1. The address of a shirt in blue, for Tunisia in French
  alt 2. A kept page
    front-->>buyer: The kept page
  else No page yet
    front->>api: 3. This product for Tunisia, with its French texts
    api->>db: 4. Product, colours, sizes, the price of now
    db-->>api: The rows
    api-->>front: 5. The facts, in the agreed form
    front-->>buyer: 6. The finished page, kept for the next one
  end
```

1. A buyer opens the address of a product in one colour. It begins with the shop, the country and the language: `/ziwi/tn/fr`.
2. The shop front looks whether it has kept this page. A page is kept for 60 seconds, so that it opens fast
   ([decision 0027](../adr/0027-how-long-a-shop-page-is-kept.md)).
3. If there is none, the shop front asks the API through the contract client. It names the shop, the country, the language and
   the address of the product, and by that address the API finds it.
4. Inside the API, the module `catalogue` reads the product, its colours and its sizes. It asks the module `pricing` for the
   price, and `stock` which sizes are sold out ([the path of a request](backend-design.md)).
5. The API answers with facts, not with a page: names, sizes, and money as a whole number in the currency of the country.
6. The shop front makes the page in the language of the buyer, sends it and keeps it.

- **A kept page can be a little old.** What staff save does not renew it; time does. When the time is over, the next visitor may
  still get the old page while a new one is made: Next.js works like that. The bag and the checkout ask the API each time, so
  what a buyer pays never comes from a kept page.
- **When the API is down,** a kept page still opens. In place of a page that was never made, the buyer reads that it does not open
  now, with a button to try again.

## 4. Where it runs

**Today** everything runs on the machine of whoever builds it, and nothing is online: the shop front on port 3000, the API on
3001, the admin on 5173. PostgreSQL answers on 5435.

**From step 7 on** it runs on the owner's own server ([decision 0019](../adr/0019-our-own-server.md)):

```mermaid
flowchart LR
  buyer(["Buyers, at the<br/>address of the shop"])
  staff(["Staff, at the<br/>address of the admin"])
  subgraph server [The owner's server]
    nginx["nginx<br/>HTTPS"]
    front["Shop front<br/>container"]
    files["Admin<br/>plain files"]
    api["API<br/>container"]
    db[("PostgreSQL<br/>closed to<br/>the internet")]
    pictures["Folder with<br/>the pictures"]
  end
  out["E-mail service,<br/>payment company"]
  backup[("Backup, every<br/>night, on another<br/>machine")]
  buyer --> nginx
  staff --> nginx
  nginx --> front
  nginx --> files
  nginx -->|"/api/shop, /api/admin"| api
  front --> api
  api --> db
  api --> pictures
  api --> out
  out -->|messages| nginx
  db --> backup
  pictures --> backup
```

- **nginx** receives every visit and passes it on. The shop has one address and the admin another. Which
  two, is question Q10. A **container** is a closed box with one program and all it needs.
- **The API has no address of its own.** It answers under `/api/shop/` at the shop and under `/api/admin/` at the admin, and
  the next word of each address says for which shop. So the cookie of a sign-in never has to cross from one address to
  another ([decision 0024](../adr/0024-rules-of-the-contract.md)).
- **Three programs are new on the server:** the shop front, the API and PostgreSQL. The admin is only files, and the work that
  nobody waits for runs inside the API.
- **The folder with the pictures** belongs to the API ([decision 0028](../adr/0028-where-pictures-live.md)). Both fronts
  get a picture from the API, never from the folder.

**How a version gets there.** The server runs only a version that has a name, never whatever is newest. The owner decided that
([owner decision 0006](../client-decisions/0006-one-structure.md)). The details are in
[decision 0026](../adr/0026-releases-and-tags.md).

1. A step is finished, and GitHub has run every check on it.
2. An agent prepares the release and the owner makes it. The version gets a tag: a name such as `v0.7.1` that never moves.
   The first one on the server already holds the sign-in of staff.
3. The tag starts a job on GitHub that brings exactly this version to the server. Plan 07 builds that job.
4. The change of the database runs first, by itself. Then the new programs start.
5. **The way back** is to start the tag before. That works because a change of the database takes nothing away that the
   version before uses ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md)).

The lines to type are in [make a release](../how-to/release.md). What must still be proved on the server is on
[the deployment page](../devops-ci-note.md).
