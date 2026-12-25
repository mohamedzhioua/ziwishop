# Deployment

Nothing is hosted yet. This page is the plan for the owner's own server
([decision 0019](../decisions/0019-our-own-server.md)). Plan 07 carries it out, when everything else is built. The commands
for the server get a page of their own then, once they were tried.

## The one job

On every pull request and on `main`, GitHub runs [one workflow](../../.github/workflows/verify.yml) on the exact Node and
pnpm of this repository:

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm run unused
pnpm run audit:prod
```

- It passes or fails. What did not pass is not deployed.
- It needs the whole git history: the work check compares with `main`.
- It holds no secret, and it can only read the repository.
- `audit:prod` prints `CLEAN`, `ADVISORIES` (exit 3) or `UNVERIFIED` (exit 2: it got no answer). Both others fail the job.
- When it says `stale`, a merge left a generated page old: run `pnpm run map` and commit.

## What will run

| Part       | Start                                          | Port | Needs                                                                                  |
| ---------- | ---------------------------------------------- | ---- | -------------------------------------------------------------------------------------- |
| API        | `pnpm --filter @ziwishop/api run start`        | 3001 | The build. Its settings: [env.md](../reference/env.md). From plan 01 on, PostgreSQL 18 |
| Shop front | `pnpm --filter @ziwishop/storefront run start` | 3000 | The build                                                                              |
| Admin      | Plain files from `apps/admin/dist`             | none | `VITE_API_URL`, set when it is built                                                   |

## Rules

- The admin has no sign-in until plan 07. It is not put online before that.
- Secrets come from the server's environment. No `.env` file is ever committed.
- The API listens on `127.0.0.1` unless `HOST` says otherwise. nginx stands in front and speaks HTTPS.
- nginx writes `Host`, `X-Forwarded-Host` and `X-Forwarded-Proto` itself, over whatever a visitor sent: the shop front
  builds the addresses that it names to search engines from them.
- The server never runs code from a pull request. It takes the `main` branch, after the check is green.
- An agent prepares each command for the server. The owner runs it.

## What step 7 must still prove

- [ ] The server has the free memory and disk for four more programs. It already carries live sites.
- [ ] The container recipes build, and the containers start with nothing but their settings.
- [ ] nginx sends each address to its part, with HTTPS, and the certificates renew by themselves.
- [ ] A change on `main` reaches the server, and one step takes it back when it is bad.
- [ ] Migrations run as their own step, before the new API starts, and never at its start.
- [ ] A backup is made every night, leaves the server, and **was really restored** on another machine.
- [ ] Someone is told when the shop is down.
- [ ] A security review of the workflow and of the server's set-up. The repository is public.
- [ ] The two addresses are chosen (question Q10 of [the open questions](../open-questions.md)).
