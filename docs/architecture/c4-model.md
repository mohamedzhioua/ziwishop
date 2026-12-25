# ZIWI in four views

ZIWI is an online shop for clothes, with an admin of its own: the pages where staff run the shop. This page shows it four
times: from far away, its programs, one request in motion, and where it runs. That way of drawing is called the C4 model.

- **Today** exists and works.
- **Step 1 to step 7** are planned. They are the steps of [the roadmap](../../work/ROADMAP.md): plan 01 builds step 1, plan
  02 builds step 2, and so on.
- **(proposed)** stands behind a decision that the owner has not accepted yet.
- **In the pictures of parts 1 and 2** a full line works today, and a dotted one is planned.

Two pages go further in: [how the API is built](backend-design.md) and [what the database keeps](data-model.md). The reasons
are in [the decisions](../adr/README.md), and the code that exists is in [the code map](../CODEBASE_MAP.md).

## 1. People and outside systems

```mermaid
flowchart LR
  buyer([Buyers])
  staff([Shop staff])
  ziwi["ZIWI<br/>shop front and admin"]
  mail["E-mail service<br/>step 3"]
  pay["Payment company<br/>step 4"]
  courier["Courier<br/>step 5"]
  buyer -->|look, and buy from step 3 on| ziwi
  staff -.->|run the shop, from step 1 on| ziwi
  ziwi -.->|sends messages| mail
  ziwi <-.->|asks for money, hears that it came| pay
  staff -.->|hand over parcels| courier
```

- **Buyers** come mostly on a phone. They read Arabic, French or English.
- **Staff** use the admin in the same three languages. It has no sign-in before step 7, so until then it is never online.
- **No outside company is connected today, and none is chosen.** The choice depends on the first country the shop sells in,
  question Q1 of [the open questions](../open-questions.md).
- **A card number never reaches us** (step 4). The buyer types it in at the payment company.
- **The courier's system is not connected in Version 1.** Staff type in the tracking number of a parcel.

## 2. The programs

```mermaid
flowchart LR
  buyer([Browser of a buyer])
  storefront["Shop front<br/>apps/storefront<br/>today"]
  subgraph staff [Browser of staff]
    admin["Admin<br/>apps/admin<br/>today"]
  end
  api["API<br/>apps/api<br/>today"]
  db[("PostgreSQL<br/>step 1")]
  buyer -->|asks for a page| storefront
  storefront -.->|the facts for a page, step 1| api
  buyer -.->|bag and checkout, step 3| api
  admin -->|one question today, the rest from step 1| api
  api -.->|reads and writes, step 1| db
```

| Part            | Folder                                                     | What it does                                                               | When it runs                      |
| --------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------- |
| Shop front      | [apps/storefront](../../apps/storefront/README.md)         | Makes the pages that buyers see. Built with Next.js                        | A program on the server           |
| Admin           | [apps/admin](../../apps/admin/README.md)                   | The pages where staff work. Built with Vite and React                      | Plain files. A browser runs them  |
| API             | [apps/api](../../apps/api/README.md)                       | The place for every rule about prices, stock and orders. Built with NestJS | A program on the server           |
| Contract client | [packages/api-client](../../packages/api-client/README.md) | One function for each question to the API                                  | No program: code inside the front |
| PostgreSQL      | none: a ready program                                      | The database, from step 1 on                                               | A program on the server           |

**Who talks to whom:**

- **The shop front asks the API** while it makes a page, from step 1 on. Today it asks nobody: its home page shows a sample.
- **The browser of a buyer asks the API itself** for the bag and the checkout, from step 3 on. They belong to one person, so
  they are never kept with a page.
- **The admin asks the API** from the browser of staff. Today that is one question, on its Home page only: do you run?
- **Only the API talks to PostgreSQL,** to the e-mail service (step 3) and to the payment company (step 4).
- **The two fronts never talk to each other.** A front shows and asks. It decides nothing about prices or stock: that is for
  the API, which holds no such rule yet.

**Inside the API** there will be ten modules, one for each subject, such as `pricing` or `stock`.
[The page on the API](backend-design.md) says what each one owns and may use.

**Work that nobody waits for,** such as sending an e-mail, starts with step 3. It runs inside the program of the API until it
gets in the way there ([decision 0011](../adr/0011-background-work.md), proposed).

**What holds the parts together.** The API writes down what it promises in one file, the contract: `apps/api/openapi.json`.
The contract client is generated from it. Only the admin uses the client today; the shop front does so from plan 01 on.
`pnpm run contract:check` fails when the API, the contract and the client do not fit. So a change of the API and of the pages
that use it lands in one commit: [how to change the contract](../how-to/change-the-contract.md).

## 3. One request in motion

### From plan 01 on: a product comes onto the page of a buyer

```mermaid
sequenceDiagram
  actor buyer as Browser of a buyer
  participant front as Shop front
  participant api as API
  participant db as PostgreSQL
  buyer->>front: 1. The address of a shirt in blue, in French
  alt 2. A kept page
    front-->>buyer: The kept page
  else No page yet
    front->>api: 3. This product, with its French texts
    api->>db: 4. Product, colours, sizes, the price of now
    db-->>api: The rows
    api-->>front: 5. The facts, in the agreed form
    front-->>buyer: 6. The finished page, kept for the next one
  end
```

1. A buyer opens the address of a product in one colour. The first word of the address is the language, such as `/fr`.
2. The shop front looks whether it has kept this page. A page is kept for a short time, so that it opens fast. Plan 01 decides
   how long.
3. If there is none, the shop front asks the API through the contract client, and names the language.
4. Inside the API, the module `catalogue` reads the product, its colours and its sizes. It asks the module `pricing` for the
   price, and from step 2 on `stock` whether a piece is free ([the path of a request](backend-design.md)).
5. The API answers with facts, not with a page: names, sizes, and money as a whole number with its currency.
6. The shop front makes the page in the language of the buyer, sends it and keeps it.

- **A kept page can be a little old.** What staff save does not renew it; time does. When the time is over, the next visitor may
  still get the old page while a new one is made: Next.js works like that. The bag and the checkout ask the API each time, so
  what a buyer pays never comes from a kept page.
- **When the API is down,** a kept page still opens. For a page that was never made, plan 01 says what the buyer sees: the shop
  front has no error page today.

### Today: the admin asks whether the API runs

1. Somebody opens Home in the admin, comes back to its tab, or presses "Try again" there.
2. `apps/admin/src/app/ApiStatus.tsx` calls `healthLive()` of the contract client, which sends `GET /api/health/live`. After
   five seconds without an answer it gives up. It does not try again by itself.
3. The API compares the address of the asking page with its list `CORS_ORIGINS`. Only a page on the list may read the answer.
   This is no lock: the route runs for everybody.
4. The API answers `{ status, version }`. An error leaves in the one form that every error has.
5. Home shows "Running" with the version, or "Not reachable" with the button.

## 4. Where it runs

**Today** everything runs on the machine of whoever builds it, and nothing is online: the shop front on port 3000, the API on
3001, the admin on 5173. PostgreSQL joins them with plan 01.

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
  nginx -->|"/api of both"| api
  front --> api
  api --> db
  api --> pictures
  api <--> out
  db --> backup
  pictures --> backup
```

- **nginx** receives every visit and passes it on. The shop has one address and the admin another (question Q10).
- **The API has no address of its own.** It answers under `/api` of both, so the cookie of a sign-in never has to cross from one
  address to another ([decision 0024](../adr/0024-rules-of-the-contract.md), proposed).
- **Three programs are new on the server:** the shop front, the API and PostgreSQL. The admin is only files, and the work that
  nobody waits for runs inside the API.
- **The folder with the pictures** is a suggestion. Plan 02 decides where they are kept.

**How a version gets there.** The server runs only a version that has a name, never whatever is newest. The owner decided that
([owner decision 0006](../client-decisions/0006-one-structure.md)). Decision 0019 still says `main`, until
[decision 0026](../adr/0026-releases-and-tags.md) (proposed) is accepted.

1. A step is finished, and GitHub has run every check on it.
2. An agent prepares the release and the owner makes it. The version gets a tag: a name such as `v0.7.0` that never moves.
3. The tag starts a job on GitHub that brings exactly this version to the server. Plan 07 builds that job.
4. The change of the database runs first, as a step of its own. Then the new programs start.
5. **The way back** is to start the tag before. That works because a change of the database only adds
   ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md), proposed).

The lines to type are in [make a release](../how-to/release.md). What must still be proved on the server is on
[the deployment page](../devops-ci-note.md).
