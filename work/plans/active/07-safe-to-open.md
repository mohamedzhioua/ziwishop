# 07. Safe to open

- **Step:** 7 of the roadmap
- **Approved:** <!-- the owner writes his name and the date here. An agent never fills this line. -->
- **Needs first:** plans 01 to 06 done; answers to Q1 (country), Q6 (the name check), Q8 (hosting)
- **Covers:** A3, A6, A7; D18, D19, D21; rule R8; decisions 0010, 0017

## Goal

The shop can be opened to real buyers: staff are known and limited, the legal pages are there, everyone can use
it, and a failure can be recovered from.

## Done means

- [ ] **The step's test:** a backup of the production database is restored on another machine, and yesterday's orders are in it. Done for real, with the date written here.
- [ ] Staff sign in with a password and a second code. Roles limit what each can see and do; a route called by a role that may not use it answers "forbidden", proven per route by a test.
- [ ] A history of what staff changed: who, what, when.
- [ ] Legal pages: terms, privacy, returns. If the first country is in the EU: a "withdraw from purchase" link that works without an account, and the lowest-price line (plan 06).
- [ ] Cookies can be refused on the first screen; nothing that needs consent loads before it is given.
- [ ] A page about access for people with disabilities. Every buying step works with the keyboard and a screen reader; an automatic check of the main pages reports no serious problem.
- [ ] The main pages meet a speed target on a mid-range phone, written here when the host is known.
- [ ] A load test: the shop stays up and sells no piece twice at an agreed number of buyers.
- [ ] Errors reach a person: an error report service or log alerts, chosen with the host.
- [ ] The admin's checklist for a new shop: products, payment, delivery, look, launch.
- [ ] The server runs `pnpm verify` on every push (`docs/devops-note.md`).

## Slices

1. Staff accounts, roles, the second code, the change history.
2. Legal pages and, for the EU, the withdrawal link.
3. Cookie consent.
4. Accessibility pass on the shop and the admin.
5. Hosting, backups, the restore test.
6. Speed and load tests.
7. Error reporting.
8. The new-shop checklist.

## Not in this plan

A phone app, points or membership, a shopping assistant (Later list).

## Open points

1. **Q8, the host.** Suggested: one server with Coolify, or Railway, with a CDN in front (decision 0017).
2. **Q6, the name.** Suggested: a trademark check for clothing in the first country before the domain is bought.
3. **Who writes the legal texts?** Suggested: a lawyer of the first country. We build the pages; we do not write law.
