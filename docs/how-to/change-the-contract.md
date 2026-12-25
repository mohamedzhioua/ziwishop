# Change the contract

The contract is `apps/api/openapi.json`: what the API promises. The API writes it from its code, and the client of both
fronts is generated from it. Nobody edits either one by hand.

1. Change the route or the shapes in the API, with their tests.
2. Write the contract, then the client:

   ```sh
   pnpm --filter @ziwishop/api run openapi:emit
   pnpm --filter @ziwishop/api-client run generate
   ```

3. Read the difference of `apps/api/openapi.json`. It is what every caller will notice.
4. Correct the screens that use it. The type check names them: `pnpm run typecheck`.
5. Run `pnpm verify` and commit the code, the contract, the client and the screens **together**.

## What the check says

| `pnpm run contract:check` prints        | It means                               | Do                           |
| --------------------------------------- | -------------------------------------- | ---------------------------- |
| `openapi: FAIL ... is missing or old`   | The API's code and the contract differ | Step 2, both commands        |
| `api-client: FAIL src/generated is old` | The contract and the client differ     | The second command of step 2 |

## When somebody else uses the API

Today only our own two fronts do, and they change in the same commit. When a program we do not own starts to read it, a
change must not break the old promise: [when the project grows](grow.md) has the line for it.
