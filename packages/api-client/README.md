# Contract client

## Purpose

Gives both fronts one typed function for each route of the API. It is generated from the contract, so a change in the API
cannot pass unseen.

## What others may use

- `./src/index.ts`: `createClient`, and one function per route, such as `healthLive`. Import it by its name,
  `@ziwishop/api-client`.

```ts
const client = createClient({ baseUrl: 'http://127.0.0.1:3001' }) // the origin, without /api
const { data } = await healthLive({ client, throwOnError: true })
```

## Rules for this part

- Never edit `src/generated/`. Change the API, write the contract, then run
  `pnpm --filter @ziwishop/api-client run generate`.
- `src/index.ts` is written by hand and only passes on what was generated. No logic lives here.

## Check

`pnpm run contract:check`

## What can fail

- **`src/generated is old`**: the contract changed and the client was not generated again. The message has the command.
- **An update of the generator changes many files**: it is a 0.x package. Read the difference like code.

## Author

[Mohamed Zhioua](https://www.mohamedzhioua.com), under the [MIT licence](../../LICENSE).
