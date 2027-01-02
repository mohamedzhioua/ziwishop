# Add a part

A part is one folder with one job: an app, a package, or a module of the API. `package.json` says where parts live, under
`parts`.

## A module in the API

1. A plan the owner approved must ask for it. [The design of the API](../architecture/backend-design.md) lists the
   modules, each with the name of its folder.
2. Make the folder under `apps/api/src/modules/`, with the name that page gives it. Copy
   [the form](../templates/part-readme.md) into it as `README.md` and write the purpose first, in one sentence: the map
   copies it.
3. Write the test that shows what the module must do, see it fail, then write the code.
4. Under "What others may use", name the files that other modules may import. All other files are private to the module.
5. A new route changes the contract: [change the contract](change-the-contract.md). A new setting gets a row in
   [env.md](../reference/env.md), a new error a row in [problem-codes.md](../reference/problem-codes.md).
6. Run `pnpm verify` and commit. The commit writes the module into [the map](../CODEBASE_MAP.md).

## A page in the shop front or the admin

A page is not a part: it belongs to its app.

1. **Shop front:** a file under `apps/storefront/src/app/[shop]/[locale]/`, and its address in the list `pathnames` of
   `apps/storefront/src/i18n/routing.ts`. Until the address is in that list, the type check refuses a link to it. A
   test fails when a page or its address is missing.
   **Admin:** a file in `apps/admin/src/routes/`, and its entry in `apps/admin/src/app/menu.ts`. A page that is reached from
   another one has no entry: that page has the link. The `_` in the name of its file, as in `products_.sizes.tsx`, makes it
   stand in place of that page and not inside it.
2. Its texts exist in three languages: [add a text](add-a-text.md).
3. Look at it in all three, on a phone and at 1440 px, and add it to [the list of screens](../design/screens.md) with the
   picture it was looked at.

## A package

Only when two apps need the same code. It goes under `packages/`, with its own `package.json` and `README.md`. Its new
folder is ask first, like every package.
