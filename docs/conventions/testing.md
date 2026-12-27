# Testing

- Each need has its own test in a folder called `acceptance` in the app that serves it, against the running program: a
  request to the server, or a page as a browser gets it. Its file name starts with the number of the need, such as
  `S21-three-languages`. When one test serves two needs, the name has both numbers.
- Write that test before the code, from the words of the need, and see it fail for the right reason.
- A test of a need says what was agreed. When it must change, the plan names it and the owner approves the plan.
- Beside the code, test what is hard to see from outside: rules with many cases, dates, money, rights. Do not test the
  framework.
- Tests check what a caller or a reader sees, not how the inside is built. Some tests of the API ask no route: what the
  tables refuse by themselves, whether the files that Prisma writes are complete and new, how often a save is done again, and
  the rules with many cases, such as the price at a moment and the address of a colour.
- A fault gets a test that fails because of it, before it is corrected.
- Tests share no state and do not depend on their order, the clock or the network.
- A test that needs a database runs on a real PostgreSQL, never on a stand-in: the rules about stock are the database's. It finds
  the one of `compose.yaml` at its fixed address, with no setting. The migrations, and nothing else, build a database there, and
  the test drops it at its end. So no test touches what a person filled in, and two files never meet.
- In the API that is a `describe` with the tag `database` that calls `useDatabase()`. The database is built once per run, and each
  test file gets a copy of it.
- In each front one test follows a product the whole way: `startApi()` of `apps/api/test/support/running-api.mjs` starts the
  built API on a database of its own. In the admin two more follow a size and a product through their forms, with a refusal
  at its field and a save of somebody else. No answer of the API is written by hand there.
- Without a database those tests do not run, and a line says so: `database tests: NOT RUN`. That is not a pass. On GitHub
  it is a failure.
- When a test is wrong, say so and correct it. Do not loosen it to make it pass.

| Part                  | Tool                                                                                     | Where                   |
| --------------------- | ---------------------------------------------------------------------------------------- | ----------------------- |
| API                   | Vitest, through HTTP                                                                     | `apps/api/test/`        |
| Shop front            | Node's own test runner, on the built app                                                 | `apps/storefront/test/` |
| Admin                 | Vitest in a DOM, the network stubbed at `fetch`. `*.database.test.tsx` asks the real API | `apps/admin/src/`       |
| The checks themselves | Node's own test runner, on small repositories in a temporary folder                      | `scripts/test/`         |
