# 07: Safe to open, on our own server

Approved:

Needs: A3, A6, A7, A8, D18, D19, D21, R8

Branch:

Nothing here is built before the owner's yes stands in `Approved:`.

- **Step:** 7 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plans 01 to 06, and three facts from the owner: that the name is free (Q6), the two addresses (Q10), and how many visitors to test with (Q11). Q1 is answered (owner decision 0008, decision 0032)
- **Rests on:** decisions 0010 and 0019, and 0024, 0026, 0027 and 0032

## The request, word for word

> in this project we are going to be the devops as when everything finish we will host it on our vps using my domaine that iuse for my portfolio

## Goal

The shop can be opened to real buyers, on the owner's own server: staff are known and limited, the legal pages are there,
everyone can use it, and a failure can be recovered from.

## Done means

- [ ] **The step's test:** a backup of the running database is restored on another machine, and the orders of the day before are in it. Done for real, with the date written here.
- [ ] The agent that leads the work has gone through the whole app as a real user would, as a buyer in each country and as staff, in a real browser and only through the pages. What stopped it stands here, with the date. (owner decision 0009)
- [ ] Staff sign in with a password and a second code. Roles limit what each can see and do: a route that is called by a role that may not use it answers "forbidden", proved for every route by a test. (D19, D21)
- [ ] A history says who changed what, and when. (D21)
- [ ] Everything on [the deployment page](../../../docs/devops-ci-note.md) under "What step 7 must still prove" is ticked.
- [ ] The pages for terms, privacy and returns exist for each country, written by a lawyer of that country, in its three languages; the version in the country's own language is the binding one. The privacy page says how long an order is kept (plan 03).
- [ ] In every country: a "withdraw from purchase" link that works without an account. As we read it, France asks for it, and one rule is simpler. (A3)
- [ ] In France, the product page names who makes the garment, with a postal and an e-mail address. When that maker is outside the EU, it also names a responsible person in the EU (as we read the GPSR, Regulation (EU) 2023/988, article 19). For ZIWI's own garments, the maker is the business itself.
- [ ] A contact page says who runs the shop and how to reach them. (A8)
- [ ] A person who reads Arabic and one who reads French have read every text of both fronts. Their names and the date are written here.
- [ ] Cookies can be refused on the first screen, and nothing that needs consent loads before it is given. The shop sets two cookies: the chosen country (plan 02) and the bag (plan 03). Both serve what the buyer asked for. The lawyer confirms that they need no consent. (A7)
- [ ] A page about access for people with disabilities. (A6) Every step of buying works with the keyboard and a screen reader, in all three languages, and an automatic check of the main pages reports no serious problem. (R8)
- [ ] The main pages meet a speed target on a middle-class phone. The target is written here when the server is measured.
- [ ] Under the agreed number of buyers (question Q11) the shop stays up and sells no piece twice.
- [ ] An error reaches a person.
- [ ] The number of the version is visible in the shop and in the admin.
- [ ] The admin has a checklist for a new shop: products, look and launch, and for each country prices, tax rate, way to pay, delivery, return rule and legal pages. (D18)

## Slices

1. Staff accounts, roles, the second code, the history of changes. The admin goes online only after this slice.
2. The server: free memory and disk first, then containers, nginx, the way from a `v` tag to the server, and back to the tag before. Who brings the updates of the server itself, and when. The first tag there already holds slice 1. Home of the admin gets another way to ask whether the API runs, because nginx does not pass the health routes on. nginx limits how often one visitor may ask, because the shop keeps a page for each unknown address too (decision 0027). The route that follows an order gets a limit of its own ([ticket 012](../../tickets/backlog/012-before-buyers-come.md)). After each release, the nine home pages are opened once (decision 0030).
3. Backups, and the restore.
4. The legal pages of each country, the withdrawal link, the contact page (A8), and who makes a garment. The file with the facts of the business gets the responsible person in the EU.
5. Consent for cookies.
6. The pass for access, in the shop and the admin.
7. Speed and load.
8. Errors that reach a person.
9. The checklist for a new shop.

## Not in this plan

- A phone app, points or membership, a shopping assistant: the "Later" list.

## Open points

1. **Q10, the two addresses.** Planned as recommended (owner decision 0007), the names are still to come: two names under the domain of the owner's portfolio, one for the shop and one for the admin.
2. **Q6, the name.** ZIWI stays (owner decision 0007), with a trademark check for clothing in Tunisia, in France or the EU, and in the United Kingdom, before anything is printed or a domain is bought.
3. **Who writes the legal texts?** Suggested: a lawyer of each country. We build the pages; we do not write law.
4. **Who types on the server?** The owner. An agent prepares each command and says what it does.
5. **Q11, how many people at once?** It gives the number for the test of slice 7. Planned for steady visits, with no launches at a set hour (owner decision 0007).
6. **Q13, who works in the admin, and what may each of them do?** Built as three fixed roles, each a list of modules (owner decision 0007): the owner with everything, one for orders, one for products.
7. **What do we do when a package has a hole and nobody has repaired it yet?** The check then stops every push, also an urgent repair of our own (open point 3 of plan 11). It does the same when the registry gives no answer. It stays so until the shop is open (owner decision 0007), and the way out is decided here, before that day.

## Docs that change

- `docs/devops-ci-note.md`: each line to prove is ticked. The commands for the server get a page of their own, and `docs/README.md` leads to it.
- `docs/architecture/c4-model.md`, `docs/architecture/backend-design.md` and `docs/architecture/data-model.md`: what stands there as step 7 becomes today.
- `docs/adr/0010-sign-in.md`: which library, and what its test showed. `docs/reference/agent-skills.md`: the skills of its makers.
- `README.md`, `AGENTS.md`, `apps/api/AGENTS.md`, `apps/admin/README.md`, `apps/admin/AGENTS.md` and `docs/conventions/security.md`: each says today that there is no sign-in.
- `docs/conventions/languages.md` and `docs/conventions/accessibility.md`: people have read the texts, and a check looks at the pages.
- `docs/how-to/release.md`: how the tag before is started again.
- `docs/reference/env.md`, `docs/reference/problem-codes.md` and `docs/reference/docs-sources.md`: the new settings, errors and packages.
- `docs/design/screens.md`: each new screen, with its picture.

## Risks

- **The server already carries live sites.** Three programs more can take the memory away from them. It is measured first. When there is too little, nothing is added and the owner decides.
- **One route for staff stays open.** Everything outside the group of the shop is closed at once, except the health routes, which nginx does not pass on (decision 0024), and the test of D19 asks every one of them with each role and without a sign-in.
- **A day of orders gets lost.** A backup every night does not hold what came after it. The owner hears that before the shop opens.
- **The real messages of the payment company come for the first time here.** They are tried with the company's test cards before the shop opens (open point 3 of plan 04).

## Tests and settings that change

- Packages: the sign-in library, after the fit test of decision 0010. The tool that checks the pages for access. Each is read on the day it is added.
- New, in the API:
  - `D19-roles`: "each route answers 'forbidden' to each role that may not use it".
  - `D21-second-code-and-history`: "a password alone does not open the admin, and each change names its author".
- New, in the shop front:
  - `A3-withdraw`: "a buyer without an account withdraws from a purchase".
  - `A6-access-page`: "the page about access exists in three languages".
  - `A7-refuse-cookies`: "nothing that needs consent loads before a yes, or after a no".
  - `A8-contact-page`: "the contact page says who runs the shop and how to reach them, in each country".
  - `R8-keyboard-and-contrast`: "the main pages have no serious fault, in three languages".
- New, in the admin:
  - `D18-new-shop-checklist`: "a step is ticked when it is really done".
- New: a deploy job on GitHub that starts on a `v` tag only, after its own security review.
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with the owner's own server in place of a rented host.
- 2026-12-25, from the review of plan 09. **Cookies:** the shop sets none today; the admin keeps the chosen language in the browser's own storage. **Speed:** the change of language brings 16.5 KB (zipped) of `next-intl` to every page of the shop, and nothing there writes a text in the browser yet. **Icon:** there is none for the browser's tab, so each first visit asks for one and gets the page "not found".
- 2026-12-26, from the review in plan 11: the server runs only a tag; the number of the version is visible; the updates of the server; it waits for Q11 and Q13 too; the library for sign-in is chosen here; the first tag on the server holds the sign-in; the health routes; a registry that gives no answer; and the risks.
- 2026-12-26, owner decision 0007: the roles (Q13) are built as suggested; the trademark check, the two addresses and the number of visitors are still to come.
- 2026-12-27, owner decision 0008, three countries: the legal pages, the checklist and the trademark check are for each country, the withdrawal link is in every country, and France also names who makes a garment. New are the contact page (A8), what the shop's two cookies are for, and the nine home pages after a release. nginx limits how often one visitor may ask, as decision 0027 promised.
- 2026-12-28, from the readers of slices 6 to 14 of plan 02. The sign-in is asked before the body is read (a hook `onRequest` of Fastify), or a stranger can make the API hold 20 MB for each request. A command takes away the folders of pictures that have no row and are older than a day. nginx gives the list for search engines a limit of its own, and does not pass `/api/shop/addresses` on to visitors: only the shop front asks it, once for each list, on the server. A limit for each visitor believes the header `X-Forwarded-For` only when nginx wrote it itself.

## Proof

_The command that shows it works, and the line it printed._
