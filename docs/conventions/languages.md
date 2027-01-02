# Three languages

Both fronts speak Arabic, French and English ([decision 0018](../adr/0018-three-languages.md)). This page says how
their texts are written. The steps for one text are in [add a text](../how-to/add-a-text.md).

## Where things are

|                                  | Shop front                                                        | Admin                                                         |
| -------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------- |
| The texts, one file per language | `apps/storefront/messages/`                                       | `apps/admin/src/messages/`                                    |
| The languages and their reading  | `apps/storefront/src/i18n/routing.ts`                             | `apps/admin/src/app/languages.ts`                             |
| Which language a person gets     | The one in the address, behind the country. `/ziwi` asks for both | The one chosen in this browser before, else the browser's own |
| When a browser asks for no known | No browser is asked                                               | English                                                       |

## Rules

- No text that a person sees is written in a component. It comes from the files above, through `useTranslations`.
- A text comes in all three languages in the same commit. `scripts/test/texts.test.mjs` fails when one is missing
  or empty, cannot be read, has another argument, or breaks the signs of Arabic or French below.
- A key is English and says where the text stands and what it is: `NotFound.heading`.
- A whole sentence is one text. Never join pieces of a sentence: each language has its own order of words. What changes
  inside it is an argument, such as `{count}`.
- A word that follows a number uses the plural form of the message format: `{count, plural, one {# piece} other {# pieces}}`.
  French has three such forms and Arabic six: [the list](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html).
- Dates, numbers and money are written by `useFormatter` of the same package, never put together by hand. All three
  languages show the digits 0 to 9. The shop front writes them as the country does: `199,000 DT` in `fr-TN`, `59,90 €` in
  `fr-FR`.
- An error of the API is said in our own words, chosen by its `status` and `type`
  ([problem codes](../reference/problem-codes.md)).
- The names and texts of products are not in these files. They come from the database, once per language (D23).
- The names of the fibres and of the countries that a piece can come from are not there either. The API sends them:
  `fibres.ts` and `origins.ts` in its module `catalogue`. Browsers do not all have the same names of countries. The three
  countries that the shop sells in have their names in the admin's file, `Country`.
- A share is written as Zara writes it in Arabic (Tunisia and the Emirates, seen on 2026-12-28): `80% صوف`, the digits 0 to
  9, the sign `%` behind them, then the fibre.
- The e-mail of an order, and the frame around a note of staff, are the only texts for buyers that the API writes. Their
  words stand in [`apps/api/src/mail/`](../../apps/api/src/mail/README.md), in one file for each language, and
  `email-words.test.ts` looks at their signs. A name in it is closed off, so that an Arabic one turns no French line around,
  and the other way round.

## The signs of each language

| Language | Its signs                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------- |
| French   | A non-breaking space before `:` `;` `?` `!` and inside `«` `»`                                        |
| Arabic   | `،` `؛` `؟`. No space between letters, no italics, more room between lines: the look sets it once     |
| All      | The apostrophe is `’`. The straight one means something in the message format and can swallow a brace |

## Words we chose

| English | French     | Arabic    | Why                                                                                                      |
| ------- | ---------- | --------- | -------------------------------------------------------------------------------------------------------- |
| Bag     | Panier     | الحقيبة   | Ounass and Mango say it in Arabic (seen on 2026-12-25)                                                   |
| Sale    | Promotions | التخفيضات | Level Shoes says it in Arabic. In France "Soldes" is kept by law for set weeks (Code de commerce L310-3) |
| New     | Nouveautés | وصل حديثًا | Close to what Etoile La Boutique says. On the card of one product: `Nouveauté`, `جديد`                   |

The person in the pictures is `العارض/ة`, for a man and for a woman, as Zara writes it (seen on 2026-12-28). The sentence
beside it has no verb, because an Arabic verb would say which of the two it is.

## Direction

- Arabic turns the page around. Only `start` and `end` turn with it: [styling](styling.md).
- Words on a photograph stand where the photograph has room, on the same side in all three languages. Only there does a
  page say left or right.
- The name of a language is written in that language and carries its `lang`. So is the name of a country in the list of
  countries. It comes from the same data as the prices (`Intl.DisplayNames`), not from the files above.

## Who checks

The agents write drafts. Before the shop opens, a person who reads Arabic and one who reads French read every text
([plan 07](../../work/plans/active/07-safe-to-open.md)).
