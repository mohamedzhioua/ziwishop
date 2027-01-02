# Shop front: what an agent must know

The guide of the whole repository, `AGENTS.md` at its root, holds here too. [README.md](README.md) says what this app does
and where things are.

## The makers' material in this folder

The two blocks at the end of this page are written by Next.js itself, at each `next dev`. The skills are copied unchanged
from their makers ([the list](../../docs/reference/agent-skills.md)). They write for every project; **where they differ
from the lines below, the lines below win.**

| Skill                         | From                          | Open it when you                           |
| ----------------------------- | ----------------------------- | ------------------------------------------ |
| `vercel-react-best-practices` | Vercel, the makers of Next.js | Write or change a component or a page      |
| `web-design-guidelines`       | Vercel                        | Look over a screen before you call it done |

In Claude Code they load by themselves. In Codex, start in this folder, or open `.agents/skills/<name>/SKILL.md`.
Next's own docs are in `node_modules/next/dist/docs/`, in the version that is installed.

## Here

- Here: pnpm only, no `npx`. No SWR, `better-all`, `lru-cache`, `nuqs`, `virtua`, Redis or visitor counting, although a rule names them.
- Here: data comes from the API through `@ziwishop/api-client`: on the server through `src/lib/api.ts`, and the bag in the browser through `src/lib/bag.ts`. No Server Action, no route handler and no database in this app. The one exception is the lists of pages: `src/app/[shop]/[locale]/sitemap.ts`, Next's own file for them, and `src/app/[shop]/sitemap.xml/route.ts`, which only names them.
- Here: only `src/proxy.ts` reads and writes the cookie with the chosen country. A page that read one could not be kept for everybody.
- Here: a page that asks the API is kept 60 seconds: `export const revalidate = 60` with an empty `generateStaticParams`. No `loading.tsx` and no `<Suspense>` above it, and no error is caught inside it: it could not answer 404 or 500 any more ([decision 0027](../../docs/adr/0027-how-long-a-shop-page-is-kept.md)).
- Here: only the frame, `src/components/site-frame.tsx`, may catch an error of the API. It then leaves out the menu and the bar ([decision 0030](../../docs/adr/0030-lists-menu-and-bar.md)).
- Here: we run on the owner's server, not on Vercel. Pass over what holds only there.
- Here: `next.config.ts` and the tools change only after asking.
- Here: an upgrade reminder of Next.js is reported to the owner, not followed: updating a package is ask first.
- Here: only the names of the Atelier look (`src/app/globals.css`). The colours, sizes and shadows that Tailwind brings are switched off.
- Here: every text is in `messages/`, in three languages in the same commit, and comes through `useTranslations`. [Three languages](../../docs/conventions/languages.md) has the rules, [add a text](../../docs/how-to/add-a-text.md) the steps.
- Here: links come from `src/i18n/navigation.ts`, never from `next/link` and never by hand: they keep shop, country and language. The shop of a page is `getShop()` on the server and `useHere()` in the browser. A new page gets its address in `src/i18n/routing.ts`.
- Here: `src/app/global-not-found.tsx` is only for an address that no page has. A page that calls `notFound()`, such as a product that is gone, shows `src/app/[shop]/[locale]/not-found.tsx`.
- Here: a locale is a language in a country, such as `ar-TN`; `placeOf()` takes it apart. It comes from the address, through `next/root-params` in `src/i18n/request.ts`. No page asks for `params.locale`, and `setRequestLocale` is the old way.
- Here: start and end, never left and right. Arabic turns the page around.
- Here: sentence case in titles and buttons, "and" written out, and the punctuation of the language. The guidelines ask for Title Case and "&": not here.
- Here: a list of products stays in the page that the server sends, so that search engines and slow phones have it. Its page number is an optional part of the address, `[[...page]]`, read by `pageIn` in `src/lib/list-pages.ts`.
- Here: the first large picture uses `preload` or `loading="eager"` with `fetchPriority="high"`. `priority` is the old word for it.
- Here: Next.js makes no sizes of a picture. `next.config.ts` names our four widths, and `src/lib/picture-address.ts` adds one to the `src`. So an `Image` needs true `sizes`, and a folder of four files behind its `src`.
- Here: a whole address in a kept page comes from `src/lib/shop-address.ts`, never from `headers()`: the page would keep the address that its first visitor asked for.
- Here: money arrives as whole coins with a currency. It is turned into text for display only, never calculated with.
- Here: the browser test drives the Chrome or Edge of the machine with `playwright-core`, inside Node's own test runner ([decision 0031](../../docs/adr/0031-a-real-browser-in-the-tests.md)). No `@playwright/test`, and no `playwright install`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
