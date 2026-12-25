# Add a part

A part is one folder with one job: an app, a package, or a module of the API. `package.json` says where parts live, under
`parts`.

## A module in the API

1. A plan the owner approved must ask for it. The ten modules are listed in [the C4 model](../architecture/c4-model.md).
2. Make the folder under `apps/api/src/modules/`, with the module's name from [the glossary](../CONTEXT.md). Copy
   [the form](../templates/part-readme.md) into it as `README.md` and write the purpose first, in one sentence: the map
   copies it.
3. Write the test that shows what the module must do, see it fail, then write the code.
4. Under "What others may use", name the files that other modules may import. All other files are private to the module.
5. A new route changes the contract: [change the contract](change-the-contract.md). A new setting gets a row in
   [env.md](../reference/env.md), a new error a row in [problem-codes.md](../reference/problem-codes.md).
6. Run `pnpm verify` and commit. The commit writes the module into [the map](../CODEBASE_MAP.md).

## A page in the shop front or the admin

A page is not a part: it belongs to its app. Give it a file under the app's routes. Its texts exist in three languages.

## A package

Only when two apps need the same code. It goes under `packages/`, with its own `package.json` and `README.md`. Its new
folder is ask first, like every package.
