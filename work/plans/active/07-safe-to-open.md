# 07: Safe to open, on our own server

Approved:

Needs: A3, A6, A7, D18, D19, D21, R8

Branch:

Nothing here is built before the owner fills `Approved:`.

- **Step:** 7 of [the roadmap](../../ROADMAP.md)
- **Needs first:** plans 01 to 06, and the answers to Q1 (country), Q6 (the name) and Q10 (the two addresses)
- **Rests on:** decisions 0010 and 0019

## The request, word for word

> in this project we are going to be the devops as when everything finish we will host it on our vps using my domaine that iuse for my portfolio

## Goal

The shop can be opened to real buyers, on the owner's own server: staff are known and limited, the legal pages are there,
everyone can use it, and a failure can be recovered from.

## Done means

- [ ] **The step's test:** a backup of the running database is restored on another machine, and the orders of the day before are in it. Done for real, with the date written here.
- [ ] Staff sign in with a password and a second code. Roles limit what each can see and do: a route that is called by a role that may not use it answers "forbidden", proved for every route by a test. (D19, D21)
- [ ] A history says who changed what, and when. (D21)
- [ ] Everything on [the deployment page](../../../docs/deployment/README.md) under "What step 7 must still prove" is ticked.
- [ ] The pages for terms, privacy and returns exist in three languages. If the first country is in the EU: a "withdraw from purchase" link that works without an account. (A3)
- [ ] A person who reads Arabic and one who reads French have read every text of both fronts. Their names and the date are written here.
- [ ] Cookies can be refused on the first screen, and nothing that needs consent loads before it is given. (A7)
- [ ] A page about access for people with disabilities. (A6) Every step of buying works with the keyboard and a screen reader, in all three languages, and an automatic check of the main pages reports no serious problem. (R8)
- [ ] The main pages meet a speed target on a middle-class phone. The target is written here when the server is measured.
- [ ] Under the agreed number of buyers the shop stays up and sells no piece twice.
- [ ] An error reaches a person.
- [ ] The admin has a checklist for a new shop: products, payment, delivery, look, launch. (D18)

## Slices

1. Staff accounts, roles, the second code, the history of changes. The admin goes online only after this slice.
2. The server: free memory and disk first, then containers, nginx, the way from `main` to the server, and back again.
3. Backups, and the restore.
4. The legal pages and, for the EU, the withdrawal link.
5. Consent for cookies.
6. The pass for access, in the shop and the admin.
7. Speed and load.
8. Errors that reach a person.
9. The checklist for a new shop.

## Not in this plan

- A phone app, points or membership, a shopping assistant: the "Later" list.

## Open points

1. **Q10, the two addresses.** Suggested: two names under the domain of the owner's portfolio, one for the shop and one for the admin.
2. **Q6, the name.** Suggested: a trademark check for clothing in the first country before anything is printed or a domain is bought.
3. **Who writes the legal texts?** Suggested: a lawyer of the first country. We build the pages; we do not write law.
4. **Who types on the server?** The owner. An agent prepares each command and says what it does.

## Tests and settings that change

- Packages: the sign-in library, after the fit test of decision 0010. The tool that checks the pages for access. Each is read on the day it is added.
- New, in the API:
  - `D19-roles`: "each route answers 'forbidden' to each role that may not use it".
  - `D21-second-code-and-history`: "a password alone does not open the admin, and each change names its author".
- New, in the shop front:
  - `A3-withdraw`: "a buyer without an account withdraws from a purchase".
  - `A6-access-page`: "the page about access exists in three languages".
  - `A7-refuse-cookies`: "nothing that needs consent loads before a yes, or after a no".
  - `R8-keyboard-and-contrast`: "the main pages have no serious fault, in three languages".
- New, in the admin:
  - `D18-new-shop-checklist`: "a step is ticked when it is really done".
- New: a deploy job on GitHub for the `main` branch only, after its own security review.
- Changed: none.

## Log

- 2026-12-24: written with the foundation. The same day put into the new form, with the owner's own server in place of a rented host.
- 2026-12-25, from the review of plan 09. **Cookies:** the shop sets none today; the admin keeps the chosen language in the browser's own storage. **Speed:** the change of language brings 16.5 KB (zipped) of `next-intl` to every page of the shop, and nothing there writes a text in the browser yet. **Icon:** there is none for the browser's tab, so each first visit asks for one and gets the page "not found".

## Proof

_The command that shows it works, and the line it printed._
