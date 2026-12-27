# Shop front

## Purpose

Shows the shop to buyers. Built with Next.js and Tailwind CSS, in the Atelier look.

Today it shows one product on its own page, with facts from the API, in Arabic, French and English. Around it stand the bar on
top, the header, one sample home page and the footer. [How it is built](../../docs/architecture/storefront-design.md).

| Path                           | Job                                                                                                                                    |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/[locale]/`            | The pages, "not found" for a product, and the page when the API is down. The first word of an address is its language                  |
| `src/app/sitemap.ts`           | The list of all pages for search engines                                                                                               |
| `src/lib/`                     | The questions to the API, and the one place that writes a price                                                                        |
| `src/app/global-not-found.tsx` | The page for an address that no page has                                                                                               |
| `src/app/globals.css`          | The values of the look, in one place                                                                                                   |
| `src/components/`              | The frame around every page: the bar on top, header, footer, change of language                                                        |
| `src/i18n/`                    | The three languages, the list of addresses, and the links that keep the language                                                       |
| `src/proxy.ts`                 | Leads an address without a language to the reader's own one                                                                            |
| `messages/`                    | The texts, one file per language                                                                                                       |
| `src/content/sample.ts`        | The sample menu and photograph, until the admin supplies them                                                                          |
| `public/sample/`               | Sample photographs and their credits                                                                                                   |
| `test/`                        | Starts the built app, and the API on a database of its own, and checks the pages. One test uses them, and the admin, in a real browser |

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

`pnpm --filter @ziwishop/storefront run test`, after the build of all three apps: `pnpm run build`. One test needs Chrome or
Edge ([decision 0031](../../docs/adr/0031-a-real-browser-in-the-tests.md)).

## What can fail

- **The test says "No build found"**: it needs the built app, the built API and the built admin, so build all three first.
- **The test says "No browser opens"**: install Google Chrome or Microsoft Edge. The lines below it say what was tried.
- **A page says that it does not open now**: the API does not answer at `API_URL`, or needs more than 3 seconds. The log has the
  cause.
- **A new price or product is not there yet**: the page was kept. Wait a minute and open it: that visit makes the new page,
  and a later one shows it.
- **The type check refuses a link**: its address is not in the list `pathnames` of `src/i18n/routing.ts`.
- **A page shows braces such as `{count}`**: the text got no value for that argument.
- **An address without a language, with a dot in it, is not led to a language**: it counts as a file. If it is also cut
  off in the middle of a letter, Next.js answers 500. Every other cut-off address leads to the page "not found".
- **The build cannot fetch a typeface**: the first build asks Google for the four typefaces and needs the internet. The
  pages then serve them from our own address.
