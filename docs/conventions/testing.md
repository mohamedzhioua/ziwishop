# Testing

- Each need has its own test in a folder called `acceptance` in the app that serves it, against the running program: a
  request to the server, or a page as a browser gets it. Its file name starts with the number of the need, such as
  `S21-three-languages`. When one test serves two needs, the name has both numbers.
- Write that test before the code, from the words of the need, and see it fail for the right reason.
- A test of a need says what was agreed. When it must change, the plan names it and the owner approves the plan.
- Beside the code, test what is hard to see from outside: rules with many cases, dates, money, rights. Do not test the
  framework.
- Tests check what a caller or a reader sees, not how the inside is built.
- A fault gets a test that fails because of it, before it is corrected.
- Tests share no state and do not depend on their order, the clock or the network.
- A test that needs a database runs on a real PostgreSQL, never on a stand-in: the rules about stock are the database's.
- When a test is wrong, say so and correct it. Do not loosen it to make it pass.

| Part                  | Tool                                                                | Where                   |
| --------------------- | ------------------------------------------------------------------- | ----------------------- |
| API                   | Vitest, through HTTP                                                | `apps/api/test/`        |
| Shop front            | Node's own test runner, on the built app                            | `apps/storefront/test/` |
| Admin                 | Vitest in a DOM, the network stubbed at `fetch`                     | `apps/admin/src/`       |
| The checks themselves | Node's own test runner, on small repositories in a temporary folder | `scripts/test/`         |
