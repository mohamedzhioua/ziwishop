# API

## Purpose

Holds every rule about prices, stock and orders, and answers the shop front and the admin. Built with NestJS on Fastify.

Today it holds no rule yet: a health route, the check of the settings, the one error format, and the writer of the
contract.

| Path                                    | Job                                                                      |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `src/main.ts`                           | Starts the server                                                        |
| `src/create-app.ts`                     | Builds the app. `main`, the tests and the contract writer all start here |
| `src/config.ts`                         | The one place that reads the environment, through one Zod schema         |
| `src/problem-details.ts`                | Every error as `application/problem+json`                                |
| `src/health/`                           | `GET /api/health/live`                                                   |
| `src/openapi.ts`, `scripts/openapi.mjs` | Write or check the contract                                              |
| `test/`                                 | The app through HTTP, and the settings                                   |

A module such as catalogue or order gets a folder of its own when its plan starts:
[add a part](../../docs/how-to/add-a-part.md).

## What others may use

- `./openapi.json`: the contract. The client of both fronts is generated from it. Nobody imports code from here.

## Rules for this part

- Nothing else reads the environment: a new setting goes into `src/config.ts`, `.env.example` and
  [env.md](../../docs/reference/env.md).
- Nothing else shapes an error. A new one gets a row in [problem-codes.md](../../docs/reference/problem-codes.md).
- A changed route is written into the contract in the same commit:
  [change the contract](../../docs/how-to/change-the-contract.md).
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/api run test`

## What can fail

- **It does not start and prints "Bad environment"**: a setting is wrong. The message names it.
- **The admin says "Not reachable" while the API runs**: `CORS_ORIGINS` does not name the address of the admin.
- **The contract check fails**: the route changed and the contract was not written again. The message has the command.
