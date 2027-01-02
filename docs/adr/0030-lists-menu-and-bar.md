# 0030. Lists, menu and bar of the shop

- **State:** Accepted, with plan 02 (its line `Approved:`). It adds to 0027, which stays as it is. 0032 changes these lines. The menu and the bar belong to the page's country, and an entry leads to a product sold there. A category and a collection have one address in every country and language. The list of addresses names the countries of each. Whoever releases opens the nine home pages.
- **Date:** 2026-12-27
- **Rests on:** needs S1, S3, S7, S22 and D4; decisions 0023 to 0025 and 0027; trials with a built copy of the shop front

## Context

From plan 02 on the menu and the bar around every page come from the API. The build has no API, and "not found" must open
without one. Decision 0027 found that a page which catches an error is kept as if it were good. And no page says which
address a category, a list or its next page has.

## Decision

- **The frame may catch an error, a page never does.** Without an API the frame leaves out the menu and the bar.
- **The home page is kept for 60 seconds, like every other one.** It asks for the menu itself as well and catches nothing,
  except at the build. So a kept menu is never replaced by none.
- **One question brings menu and bar.** The module `content` answers it.
- **The menu is made from the categories:** New, then the first two levels of their tree. An entry stands there only when
  it leads to a product.
- **A category and a collection have one address in all languages,** made once, as a colour has (0023).
- **Each next page of a list has an address of its own,** `/categories/women-dresses/2`. Page 1 has only the short one.
- **The list for search engines asks one question,** `/api/shop/addresses` (since 0037 the shop stands in it): every address,
  and nothing else. It is the one list that 0024 does not cut into pages: then it missed or doubled an address.
- **A browser may keep a page for the five minutes that Next.js gives it.** The setting that shortens them is
  experimental, and the bag asks the API itself.

## Other options, and why not

- **The frame catches nothing:** then "we cannot show this page right now" is lost too: it stands inside the frame.
- **Only the frame asks:** one minute without an API then takes the menu off the home page.
- **A menu made by hand:** that is need D15, in plan 06.
- **`?page=2`:** Next.js makes such a page at every visit, so it is gone whenever the API is.
- **The list for search engines goes through all list pages,** as today: 20 questions for 2,000 products (tried).

## What follows

The first visitor after a release gets a home page without a menu, so whoever releases opens the three home pages once.
When only the menu fails, a page can be kept for a minute without it. The build must not make a list: a list without a
word of its own in the address, such as `/new`, needs an optional part for its page number (tried).
