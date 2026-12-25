# Shop front

## Purpose

Shows the shop to buyers. Built with Next.js and Tailwind CSS, in the Atelier look.

Today it is a shell: the bar on top, the header, one sample home page, the footer and a page for an unknown address. It
asks the API for nothing yet; the first product page comes with plan 01.

| Path                    | Job                                                  |
| ----------------------- | ---------------------------------------------------- |
| `src/app/`              | The pages and the frame around them                  |
| `src/app/globals.css`   | The values of the look, in one place                 |
| `src/components/`       | Header and footer                                    |
| `src/content/sample.ts` | Sample texts and menu, until the admin supplies them |
| `public/sample/`        | Sample photographs and their credits                 |
| `test/`                 | Starts the built app and checks the pages            |

## What others may use

- Nothing.

## Rules for this part

- It decides nothing about prices or stock: it asks the API, through `@ziwishop/api-client`.
- Only the names of [the look](../../docs/design/atelier.md) are used for colours, typefaces and sizes.
- What is not built yet is plain text: nothing looks clickable and does nothing.
- [AGENTS.md](AGENTS.md) says what an agent must know before it follows the makers' skills in this folder.

## Check

`pnpm --filter @ziwishop/storefront run test`, after `pnpm --filter @ziwishop/storefront run build`

## What can fail

- **The test says "No build found"**: it starts the built app, so build first.
- **The type check refuses a link**: the page it leads to does not exist (`typedRoutes`).
- **The build cannot fetch a typeface**: the first build asks Google for the two typefaces and needs the internet. The
  pages then serve them from our own address.
