# Conventions

Only what the code and the tools do not already show or enforce.

## Words

- Use the words of [glossary.md](glossary.md). "Bag", not cart. "Variant", not item.
- Docs are in plain English, short sentences.

## Code

- TypeScript everywhere, strict. No `any` without a comment that says why.
- Money is `{ amount: integer, currency: 'EUR' }`. Never a float, never a string with a comma.
- A rule about prices, stock or orders lives in the API. The shop front and the admin show and ask; they do not decide.
- The fronts call the API only through `@ziwishop/api-client`. No hand-written URL.
- A new API route changes `apps/api/openapi.json` in the same commit (`pnpm --filter @ziwishop/api run openapi:emit`).
- CSS uses start and end (`margin-inline-start`, `text-align: start`), not left and right, so a right-to-left
  language stays possible.
- Every dependency is an exact version. Adding or updating one is "ask first".

## Tests

- A bug fix begins with a test that fails because of the bug.
- A plan's "done means" lines are tests that can fail. They are written before the code.
- Tests check what a caller sees, not how the inside is built.

## Commits

- Conventional commits: `feat(api): ...`, `fix(storefront): ...`, `docs: ...`. A hook checks the message.
- One purpose per commit. `pnpm verify` is green before a push.

## Decisions

- A choice that is costly to change gets a record in `docs/decisions/` (use the `record-decision` skill).
- An answer of the owner goes to `docs/open-questions.md` (the Answered table) and, when it changes a rule, into a decision record.
