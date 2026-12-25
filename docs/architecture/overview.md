# How ZIWI fits together

The programs, the data, and how they talk. The four zooms, from the people to the server, are in
[the C4 model](c4-model.md). The reasons are in [the decisions](../decisions/README.md). Which part of the code uses which
is in [the code map](../CODEBASE_MAP.md).

## What it is made of

- **The API** holds every rule about prices, stock and orders.
- **The shop front** is what buyers see. Its pages are made on the server, so they open fast and search engines read them.
- **The admin** is where staff run the shop.
- **The contract** is a file the API writes, `apps/api/openapi.json`. The client that both fronts use is generated from it.
- **The database** joins in plan 01 and background work in plan 03. Neither exists today.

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
