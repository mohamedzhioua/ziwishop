# 09: Arabic, French and English in both fronts

Approved: the owner, 2026-12-24, in the chat: "go ahead write the starters repo and the plans that going to be excuted"

Needs: S21, D22

Branch: main

- **Step:** 0 of the roadmap
- **Needs first:** plan 08

## The request, word for word

> (for translations : arabe , french ,english )

## Goal

A buyer reads the shop, and staff read the admin, in Arabic, French or English. It is wired in before the first product
page, so no screen has to be touched twice.

## Done means

- [ ] The built shop front answers at `/ar`, `/fr` and `/en`, each in its language, and names all three to search engines. (S21)
- [ ] The Arabic pages read from right to left, and the shell looks right at 1440 px and 390 px in all three. Looked at. (S21)
- [ ] An address without a language leads to the reader's own one, and to English when the browser asks for none of the three. (S21)
- [ ] A text that is missing in one language fails a test, in both fronts. (S21, D22)
- [ ] The admin changes its language from the top bar, remembers it, and its tests pass in all three. (D22)

## Slices

1. Shop front: addresses, texts, direction, tests.
2. Admin: texts, the switch in the top bar, tests.
3. The pages `languages`, `add-a-text` and `screens` in `docs/`, with the pictures.

## Not in this plan

- Names of products in three languages (D23): plans 01 and 02, with their tables.
- The Arabic typeface: it is chosen by the owner from pictures of real Arabic shops (question Q9). Until then the pages use the typeface of the reader's device.

## Open points

1. **Who checks the Arabic and the French?** The agents draft them. A person who reads Arabic should read them before the shop opens.

## Tests and settings that change

- New: `S21-three-languages` in the shop front: "each address answers in its language and direction". `D22-three-languages` in the admin: "the top bar changes the language and the admin remembers it".
- Changed: none.

## Log

- 2026-12-24: planned. The packages were read again that evening: `next-intl` 4.17.5, `use-intl` 4.16.2.

## Proof

_The command that shows it works, and the line it printed._
