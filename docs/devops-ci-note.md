# Deployment

Nothing is hosted yet. This page is the plan for the owner's own server
([decision 0019](adr/0019-our-own-server.md)). Plan 07 carries it out, when everything else is built. The commands
for the server get a page of their own then, once they were tried.

## The one job

On every pull request, on `main` and on the branch `release`, GitHub runs
[one workflow](../.github/workflows/verify.yml) on the exact Node and pnpm of this repository:

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm run unused
pnpm run audit:prod
```

- Beside the job runs PostgreSQL 18, the same image as in `compose.yaml` and at the same address. Raise both together.
- Some tests open a real browser: the Chrome that GitHub's machine has. The first one passed there on 2026-12-27, so no
  step of the workflow fetches one.
- It passes or fails. What did not pass is not deployed.
- It needs the whole git history: the work check compares with `main`.
- It holds no secret, and it can only read the repository.
- `audit:prod` prints `CLEAN`, `ADVISORIES` (exit 3) or `UNVERIFIED` (exit 2: it got no answer). Both others fail the job.
- When it says `stale`, a merge left a generated page old: run `pnpm run map` and commit.

### When a package has a hole

`audit:prod` asks whether a package that we ship has a known hole. The hook before a push asks it as well. So a new hole also
stops an urgent repair of our own:

1. **There is a repaired version:** update the package.
2. **Another package brings the bad one along:** `pnpm audit --fix` forces the repaired version, by a line in
   `pnpm-workspace.yaml`. Both of these are ask first, like every change of a package.
3. **There is no repaired version yet:** nothing gets past the check, neither the push from the laptop nor GitHub.
   `pnpm audit --ignore` does not help, because the check counts every hole (tried). The way out is for the owner to decide:
   open point 3 of plan 11. Suggested: it stays so until the shop is open, and plan 07 decides.

## What will run

| Part       | Start                                                               | Port | Needs                                                                                                                                               |
| ---------- | ------------------------------------------------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| API        | `pnpm --filter @ziwishop/api run start`                             | 3001 | The build. Its settings: [env.md](reference/env.md), with the address of PostgreSQL 18, the folder of the pictures and `SHOP_URL`                   |
| Shop front | `pnpm --filter @ziwishop/storefront run start --hostname localhost` | 3000 | The build, `API_URL`, the address of the API, `SHOP_URL`, the address of the shop as a buyer types it, and `FIRST_SHOP`, the shop that `/` leads to |
| Admin      | Plain files from `apps/admin/dist`                                  | none | `VITE_API_URL`, set when it is built                                                                                                                |

On the server these are three programs more: the API, the shop front and PostgreSQL. The admin is only files, and the work
in the background runs inside the API. [The picture](architecture/c4-model.md) shows who talks to whom. Each copy of the API
takes up to 33 connections of PostgreSQL: ten for questions, 20 for saves (ten at most for one shop), two that do the jobs and
one that writes them. PostgreSQL allows 100 unless it is told otherwise, and keeps three of them for itself: so two copies
fit, and a third does not. Two copies may do the same job at once: nothing is done twice. Before a
new version starts, `database:migrate` brings the tables up to date, ours and those of the list of work: the API never does.
When it is stopped (`SIGTERM`), it ends the job that has begun, for at most two minutes, because an e-mail in the middle
would otherwise go out twice. Mostly that takes no second, and it answers its visitors meanwhile. PostgreSQL is started with
`log_error_verbosity=terse`, as in `compose.yaml`: otherwise its log holds the address of a refused order.

## Rules

- The admin has no sign-in until plan 07. It is not put online before that.
- Secrets come from the server's environment. No `.env` file is ever committed.
- The API listens on `127.0.0.1` unless `HOST` says otherwise. nginx stands in front and speaks HTTPS.
- The shop front starts with `--hostname localhost`, and nginx asks it at that name too; in a container of its own it starts
  with `0.0.0.0`. Never with `127.0.0.1`: Next.js would ask itself in a circle, and every page of a country would answer 500
  ([why](architecture/storefront-design.md)).
- nginx writes `Host`, `X-Forwarded-Host` and `X-Forwarded-Proto` itself, over whatever a visitor sent: the shop front
  builds the addresses in its list for search engines from them. Those in the page of a product begin with `SHOP_URL`, so both
  must name the same address.
- nginx sends `/api/shop/` of the shop's address and `/api/admin/` of the admin's address to the API, and nothing else. Of
  these, only the addresses are not passed on, `/api/shop/<shop>/addresses`: the shop front alone asks for them, on the
  server. The API has no address of its own, so no cookie has to cross from one address to another ([decision
  0024](adr/0024-rules-of-the-contract.md)).
- nginx lets 20 MB through under `/api/admin/` of the admin's address, because a picture comes in there. By itself it stops
  at 1 MB.
- The pictures of products lie in a folder outside the folder of a version, so that a new version finds them all.
  `PICTURES_DIR` names it ([decision 0028](adr/0028-where-pictures-live.md)). Each shop has a folder in it, named by its
  address.
- The server never runs code from a pull request. It runs only a version with a `v` tag, from its first day on
  ([owner decision 0006](client-decisions/0006-one-structure.md)). The first tag there already holds the sign-in of staff
  ([decision 0026](adr/0026-releases-and-tags.md)). The way back is the tag before:
  [make a release](how-to/release.md).
- An agent prepares each command for the server. The owner runs it.

## What step 7 must still prove

- [ ] The server has the free memory and disk for three more programs, and disk for the pictures: about 4 MB for each
      photograph. It already carries live sites.
- [ ] The container recipes build, and the containers start with nothing but their settings.
- [ ] nginx sends each address to its part and the two groups of routes to the API, with HTTPS, and the certificates renew
      by themselves.
- [ ] The cookie of the bag says `Secure` and is named `__Host-bag-ziwi`. When it does not, `SHOP_URL` was forgotten at the
      API, and only the link in an e-mail shows it too: it leads to `localhost`.
- [ ] `MAIL_URL` and `MAIL_FROM` are set, and the start of the API does not say that no e-mail is sent. Our domain proves
      that it may send (SPF, DKIM, DMARC), and one e-mail reaches a real address in each country ([decision
      0036](adr/0036-e-mails-over-smtp.md)).
- [ ] nginx limits how often one visitor may ask ([decision 0027](adr/0027-how-long-a-shop-page-is-kept.md)). The limit also
      covers addresses that no page has: each of those asks the API for the frame.
- [ ] Cash orders that nobody means have a brake that counts orders, not requests
      ([ticket 012](../work/tickets/backlog/012-before-buyers-come.md)). 100 of them hold 3,000 pieces.
- [ ] In PostgreSQL, `SHOW log_error_verbosity` says `terse` and `SHOW log_destination` says `stderr`. A log as `csvlog` or
      `jsonlog` has a field for the detail of an error, and `terse` does not empty it (tried with 18.7 on 2026-12-30): there the
      refused address stands again. The fields:
      [19.8, Error Reporting and Logging](https://www.postgresql.org/docs/18/runtime-config-logging.html).
- [ ] A new `v` tag reaches the server, and one step starts the tag before when it is bad.
- [ ] Migrations run as their own step, before the new API starts, and never at its start.
- [ ] Nobody else on the server can read the words of a running command: `database:migrate` gets the address of the database
      there, with its password, and hands it on to Prisma's tool in the same way.
- [ ] The API gets `SIGTERM`, ends by itself, and `pgboss.instance` says so (`stopped_on`). The server waits 150 seconds
      for it: Docker waits 10 by itself (`stop_grace_period`), systemd 90 (`TimeoutStopSec`).
- [ ] A backup of the database and of the folder with the pictures is made every night, leaves the server, and **was really
      restored** on another machine.
- [ ] Somebody brings the updates of the server itself, at set times, and the shop comes back by itself after a restart.
- [ ] After each new version somebody opens the nine home pages of each shop once, a minute after its start, so that the next visitor
      finds the menu and the bar ([decision 0030](adr/0030-lists-menu-and-bar.md)).
- [ ] Someone is told when the shop is down.
- [ ] A security review of the workflow and of the server's set-up. The repository is public.
- [ ] The two addresses are chosen (question Q10 of [the open questions](open-questions.md)).
