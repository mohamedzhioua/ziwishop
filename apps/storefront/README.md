# Shop front

## Purpose

Shows the shop to buyers. Built with Next.js and Tailwind CSS, in the Atelier look.

Today it is a shell in Arabic, French and English: the bar on top, the header, one sample home page, the footer and a page
for an unknown address. It asks the API for nothing yet; the first product page comes with plan 01.

| Path                           | Job                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `src/app/[locale]/`            | The pages. The first word of an address is its language                          |
| `src/app/global-not-found.tsx` | The page for an address that no page has                                         |
| `src/app/globals.css`          | The values of the look, in one place                                             |
| `src/components/`              | The frame around every page: the bar on top, header, footer, change of language  |
| `src/i18n/`                    | The three languages, the list of addresses, and the links that keep the language |
| `src/proxy.ts`                 | Leads an address without a language to the reader's own one                      |
| `messages/`                    | The texts, one file per language                                                 |
| `src/content/sample.ts`        | The sample menu and photograph, until the admin supplies them                    |
| `public/sample/`               | Sample photographs and their credits                                             |
| `test/`                        | Starts the built app and checks the pages                                        |

## What others may use

- Nothing.

## Rules for this part

- It decides nothing about prices or stock: it asks the API, through `@ziwishop/api-client`.
- Only the names of [the look](../../docs/design/README.md) are used for colours, typefaces and sizes.
- Every text is in `messages/` in three languages, and every link comes from `src/i18n/navigation.ts`:
  [the rules](../../docs/conventions/languages.md).
- What is not built yet is plain text: nothing looks clickable and does nothing.
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/storefront run test`, after `pnpm --filter @ziwishop/storefront run build`

## What can fail

- **The test says "No build found"**: it starts the built app, so build first.
- **The type check refuses a link**: its address is not in the list `pathnames` of `src/i18n/routing.ts`.
- **A page shows braces such as `{count}`**: the text got no value for that argument.
- **An address without a language, with a dot in it, is not led to a language**: it counts as a file. If it is also cut
  off in the middle of a letter, Next.js answers 500. Every other cut-off address leads to the page "not found".
- **The build cannot fetch a typeface**: the first build asks Google for the four typefaces and needs the internet. The
  pages then serve them from our own address.
