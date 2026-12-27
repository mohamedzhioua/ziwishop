# Admin

## Purpose

Lets staff run the shop: products, stock, orders, returns, discounts, content. Built with Vite, React, TanStack Router and
TanStack Query.

Today it has nine pages, in Arabic, French and English. Products lists every product with its variants. It leads to Sizes,
where staff add, rename and sort the sizes that all products share. Home shows whether the API runs, and the other six say
which step builds them. [How the admin is built](../../docs/architecture/admin-design.md) has the form of every list and
page.

| Path                                                   | Job                                                            |
| ------------------------------------------------------ | -------------------------------------------------------------- |
| `src/main.tsx`                                         | Starts the app                                                 |
| `src/messages/`                                        | The texts, one file per language                               |
| `src/app/languages.ts`, `src/app/LanguageProvider.tsx` | The three languages, which one opens, and the page's direction |
| `src/app/router.tsx`                                   | The router, the languages and the cache of the API's answers   |
| `src/app/Shell.tsx`, `src/app/menu.ts`                 | The top bar, the side menu, and its entries                    |
| `src/app/ApiStatus.tsx`                                | The panel on Home                                              |
| `src/app/ProductsPage.tsx`, `src/app/productsQuery.ts` | The list of products, and what it asks the API                 |
| `src/app/SizesPage.tsx`, `src/app/sizesQuery.ts`       | The list of sizes, the first form, and what it asks and saves  |
| `src/app/SaveBar.tsx`                                  | The end of every form: how the save went, and the buttons      |
| `src/lib/api.ts`                                       | The one connection to the API                                  |
| `src/lib/wrongFields.ts`                               | Which values the API refused, and why                          |
| `src/lib/price.ts`                                     | The one place that turns a price into text                     |
| `src/routes/`                                          | One file per page                                              |
| `src/routeTree.gen.ts`                                 | Written by the router's plugin. Never edited by hand           |

**How Home asks the API:** when somebody opens Home, comes back to its tab or presses "Try again", `ApiStatus.tsx` calls
`healthLive()` of the contract client, which sends `GET /api/health/live`. After five seconds without an answer it gives up, and
it does not try again by itself. The panel then says "Running" with the version, or "Not reachable" with the button.

## What others may use

- Nothing.

## Rules for this part

- **It has no sign-in until plan 07. It is never put online before that.**
- Every text is in `src/messages/` in three languages: [the rules](../../docs/conventions/languages.md).
- Plain look: white on light grey. Colour is only for states, and never the only sign of one.
- Every call to the API passes `client: api` from `src/lib/api.ts`.
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/admin run test`

The two files `src/app/*.database.test.tsx` start the built API, each on a database of its own in the PostgreSQL of
`compose.yaml`. Build the API first, and start the database (`docker compose up --detach --wait`). Without a database they do
not run and say so.

## What can fail

- **Home says "Not reachable"**: the API does not run, runs on another address (`VITE_API_URL`), or does not allow this one
  (`CORS_ORIGINS` of the API).
- **Products or Sizes says "This list could not be loaded"**: the same three, or the API has no database.
- **A form says "It is not certain that this was saved"**: the API failed, or gave no answer in five seconds. Then it may
  still have saved. Saving again is safe.
- **A new page is not in the menu**: the menu is a list of its own, `src/app/menu.ts`.
