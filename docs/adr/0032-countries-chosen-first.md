# 0032. Countries: chosen first, each with its own prices

- **State:** Accepted ([owner decision 0008](../client-decisions/0008-three-countries.md)). Since 0037 an address no longer begins
  with the country: the shop stands first, `/ziwi/tn/ar`, and `/ziwi` asks for the country
- **Date:** 2026-12-27
- **Rests on:** the owner's two answers to Q1; needs S21, S22, S23 and D1; decisions 0018, 0022, 0023, 0027 and 0030

## Context

On 2026-12-27 the owner answered Q1: ZIWI sells in Tunisia, France and the United Kingdom, the countries of its three
languages, and the buyer chooses the country first, "like zara". The project is open source, so where a business is
registered and where its parcels leave belong to whoever runs the shop. Until then the shop had one currency, a setting.

## Decision

- **The countries are a list in the code of the API,** `src/countries.ts`: `tn`, `fr` and `gb`, each with its currency.
  Plan 03 adds a tax rate and the ways to pay. The shop front lists the languages of each, the country's own first.
- **Each address begins with the country, then the language:** `/tn/ar/products/<address>`. A colour keeps one address.
- **`/` asks for the country and the language** on a page of its own, in the three languages, and guesses nothing. One
  cookie keeps a choice. A link opens as it was sent, and the footer leads to the same page in another country.
- **A price for each currency,** typed by staff, never converted. A variant has one in each currency of the list, and a
  country shows only what has a price in its currency. The shop names its country in each question.
- **The list for search engines** names each page in each country and language, with `hreflang` such as `fr-TN`, and
  `x-default` for `/`.

## Other options, and why not

- **One price, converted:** a rate each day, odd coins, the wrong tax inside, and a history of prices that nobody typed.
- **A price for each country:** the same for these three. A country that shares a currency adds a column then.
- **A table with a page in the admin:** the addresses are fixed at the build, and a country also needs prices, a tax
  rate, ways to pay and legal pages. A click alone could not open one.
- **The language in the address, the country in a cookie:** one link would show other prices to each person.
- **A window over the page, or the country guessed from the visitor:** rule 5 of the look refuses the window, and a guess
  needs a database with an account and is wrong for travellers.

## What follows

Each page is kept once for each country and language: nine instead of three, and nine home pages to open after a
release. Staff type a price in each currency; a size that is ticked starts with those of the nearest size. A bag belongs
to one country (plan 03). A new country is a commit and a release. A second country in one currency changes this record.
