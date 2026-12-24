# Note for whoever sets up the server

Nothing is hosted yet and no CI file is in this repository (decision 0017). When that changes, this is what the
project needs.

## The one job

On every push, on Node 24 and pnpm 12:

```sh
pnpm install --frozen-lockfile
pnpm verify
```

`pnpm verify` passes or fails. A push with a failed `verify` is not deployed.

## What runs

| Part       | Start                                          | Port | Needs                                    |
| ---------- | ---------------------------------------------- | ---- | ---------------------------------------- |
| API        | `pnpm --filter @ziwishop/api run start`        | 3001 | Its environment: `docs/reference/env.md` |
| Shop front | `pnpm --filter @ziwishop/storefront run start` | 3000 | The build (`pnpm build`)                 |
| Admin      | Static files from `apps/admin/dist`            | any  | `VITE_API_URL` set at build time         |

From plan 01 on, the API also needs PostgreSQL 18.

## Rules

- The admin has no sign-in until plan 07. Do not put it on the internet before that.
- Secrets come from the host's environment. No `.env` file is ever committed.
- The API listens on `127.0.0.1` unless `HOST` says otherwise. Put it behind a proxy that speaks HTTPS.
- Backups of the database, and a restore that was really tried, are part of plan 07.
