# 0018. Three languages, right to left for Arabic

- **State:** Accepted. 0032 changes two lines. The country is the first word of each address and the language the second (`/tn/ar`). `/` asks for both and guesses nothing from the browser.
- **Date:** 2026-12-24
- **Rests on:** [owner decision 0003](../client-decisions/0003-three-languages.md); needs S21, D22 and D23; the architecture page he approved, part 4

## Context

Both fronts had just been started in English only (commit `32aafd7`), and whether Arabic would come was an open question
(Q5 of [the open questions](../open-questions.md)). The owner answered it the same day with three languages, Arabic
among them ([owner decision 0003](../client-decisions/0003-three-languages.md)). Arabic is read from right to left, so
it changes how a page is laid out and not only its words (`research/03-architecture-and-build.md`, C11).

## Decision

The shop front and the admin speak Arabic, French and English from the first day.

- **Shop front:** `next-intl`. The language is the first word of each address (`/ar`, `/fr`, `/en`), so a page can be shared and found in its language. Arabic pages read from right to left.
- **Admin:** `use-intl`, the core of `next-intl`, so both fronts write their texts in the same way. The language is changed from the top bar and remembered in that browser. The address does not change: only staff open it.
- **When a browser asks for none of the three:** English. One setting, until the first country is known (question Q1).
- **API:** no language package. An error carries its status and type, and the front says it in the reader's language.
- A text that is missing in one language fails a test.

## Other options, and why not

- **i18next with react-i18next for the admin:** good, and used in other projects of the owner. Two ways to write texts in one repository is one too many.
- **English first, the others later:** every screen would be touched a second time, and right to left is the costly part.
- **One domain per language:** three sites to host and to keep in step, for no gain at the start.
- **Texts in the database from the start:** the interface texts belong to the code that shows them. Product texts do come from the database (D23).

## What follows

Every interface text exists three times, and a person who reads Arabic must check the Arabic before the shop opens:
the agents only draft it. The Atelier typefaces have no Arabic letters, so an Arabic one is still to be chosen
(question Q9). Product names in three languages shape the first tables in plan 01.
