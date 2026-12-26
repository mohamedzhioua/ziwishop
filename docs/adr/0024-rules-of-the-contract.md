# 0024. Rules of the contract

- **State:** Accepted ([owner decision 0007](../client-decisions/0007-what-was-recommended.md))
- **Date:** 2026-12-25
- **Rests on:** needs S6, D7 and B2; decisions 0003, 0008, 0010 and 0018; `research/03-architecture-and-build.md`, C4 and C9

## Context

The API has one route today, and plan 01 adds the first real ones. Six plans will copy their form. Nothing said yet how a
list is cut into pages, how an error names the wrong field, or how the routes of staff are told from those of buyers,
although sign-in comes last (plan 07) and has to close every one of them.

## Decision

- **Two groups of routes from plan 01 on**, `/api/shop/` and `/api/admin/`. Only the health routes stand outside both: they
  stay open, and nginx does not pass them on, so only the server itself can ask them. Plan 07 closes everything else outside
  the shop group, so a route that somebody forgot to put into a group is closed, not open.
- **The API answers under `/api` of both fronts.** It has no address of its own, so no cookie crosses an address.
- **No version number** while only our own fronts call it.
- **A list** has a page, a size and a total.
- **An error** has `type` as its code, and a list of fields, each with a code. A front turns the codes into words. `field` is
  the path to the wrong value in the body, written as a JSON Pointer (`/variants/3/price`), or the name of a parameter.
- **zod is the only checker** of what comes in.
- **The name of an operation becomes the name of a function** in both fronts, so a new name is a change of the contract.
- **A request that buys or pays carries a key.** The same key again changes nothing.

## Other options, and why not

- **An address of its own for the API:** sign-in would need cookies across addresses, and would be built twice.
- **Rights added route by route in plan 07:** one route forgotten is one door left open.
- **"Load more" with a mark in place of page numbers:** the shop and the admin both show counts (S6, D7).
- **Error texts from the API in three languages:** the words belong to the fronts (0018).

## What follows

On the server nginx sends `/api/shop/` of the shop's address and `/api/admin/` of the admin's address to the API, and
nothing else. On the laptop nothing changes: each app keeps its port, and the API names the addresses that may read its
answers. The first caller that is not ours, such as a phone app, brings a version number and a new record.
