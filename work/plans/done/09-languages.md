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

- [x] The built shop front answers at `/ar`, `/fr` and `/en`, each in its language, and names all three to search engines. (S21)
- [x] The Arabic pages read from right to left, and the shell looks right at 1440 px and 390 px in all three. Looked at. (S21)
- [x] An address without a language leads to the reader's own one, and to English when the browser asks for none of the three. (S21)
- [x] A text that is missing in one language fails a test, in both fronts. (S21, D22)
- [x] The admin changes its language from the top bar, remembers it, and its tests pass in all three. (D22)

## Slices

1. Shop front: addresses, texts, direction, tests.
2. Admin: texts, the switch in the top bar, tests.
3. The pages `languages`, `add-a-text` and `screens` in `docs/`, with the pictures.

## Not in this plan

- Names of products in three languages (D23): plans 01 and 02, with their tables.
- The Arabic typeface: it is chosen by the owner from pictures of real Arabic shops (question Q9). Until then the pages use the typeface of the reader's device.

## Open points

1. **Who checks the Arabic and the French?** The agents draft them. A person who reads each of them must do so before the shop opens: that is now a line in [plan 07](../active/07-safe-to-open.md).

## Tests and settings that change

- New: `S21-three-languages` in the shop front: "each address answers in its language and direction". `D22-three-languages` in the admin: "the top bar changes the language and the admin remembers it".
- Changed: none.

## Log

- 2026-12-24: planned. The packages were read again that evening: `next-intl` 4.17.5, `use-intl` 4.16.2.
- 2026-12-25: around a `not-found` page that stands outside the languages, Next.js puts a page frame of its own, so ours had two. `global-not-found` gives one. It is an experimental setting that Next's docs name for this case.
- 2026-12-25: in Arabic the words of the large photograph stood on the hand of the woman in it. They now stand on the side where it has room, the same in all three languages.
- 2026-12-25: 36 shops with an Arabic address were opened and 8 showed an Arabic page. Ounass and Level Shoes send Noto Kufi Arabic, Hindamme sends DIN Next Arabic, and Mango, Lacoste, Modanisa, The Giving Movement and Etoile La Boutique leave the letters to the reader's device. Three open typefaces are proposed to the owner (question Q9).
- 2026-12-25: a fresh reader went through the work of plan 08 and found twelve points. Corrected here: the work check now sees a changed script of an app, the settings of Vite, and a test that is switched off on a line of its own or from inside; the research folder is searched for secrets too; the README says to copy the API's settings; the error page has 413; plans 02 and 03 name the questions they wait for.
- 2026-12-25, after the review: "Changed: none" above was wrong. [Plan 10](../active/10-devops-base.md) names what changed, and holds the corrections.

## Proof

On 2026-12-25, `pnpm verify` printed `verify: PASS all 10 stages (114.9s)`.

- `S21-three-languages`: 8 tests, on the built shop front. `D22-three-languages`: 2 tests; the other tests of the admin run once per language.
- `scripts/test/texts.test.mjs`: 13 tests. It reads the texts of both fronts, and breaks each rule once on purpose.
- The screens were opened in a browser in all three languages, at 1440 px and 390 px: [the pictures](../../../docs/design/screens.md).
- A trial file with a wrong link, a wrong language and a wrong text name failed the type check, and was removed.
