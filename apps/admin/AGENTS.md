# Admin: what an agent must know

The guide of the whole repository, `AGENTS.md` at its root, holds here too. [README.md](README.md) says what this app does
and where things are.

## The makers' skills in this folder

They are copied unchanged from the installed packages of TanStack ([the list](../../docs/reference/agent-skills.md)).
They write for every project; **where they differ from the lines below, the lines below win.**

| Skill           | Open it when you                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------------------- |
| `react-router`  | Add a page, a link, or read the address                                                                     |
| `router-core`   | Need more on one subject: it leads to its own pages on data loading, search in the address, errors and more |
| `router-query`  | Load data for a page                                                                                        |
| `router-plugin` | Change how the route tree is written or cut into files                                                      |

In Claude Code they load by themselves. In Codex, start in this folder, or open `.agents/skills/<name>/SKILL.md`.

## Here

- Here: pnpm only. Nothing that a skill installs is installed without asking: no devtools, no `@tanstack/zod-adapter`, no `react-router-ssr-query`.
- Here: the Vite plugin writes `src/routeTree.gen.ts`. No `tsr` command, and nobody edits that file.
- Here: the app runs in the browser only. No server rendering, no TanStack Start. Pass over `router-core/ssr`.
- Here: there is no sign-in before plan 07. Pass over `router-core/auth-and-guards` until then. A guard in the browser never protects data: the API does.
- Here: the router is made by `createAppRouter()` in `src/app/router.tsx`, and the tests use the same function.
- Here: a page works for one shop, the first word of its address. Routes and links do not name it. A question takes it from `shopHere()` in `src/lib/shop.ts`.
- Here: data comes through `@ziwishop/api-client` with `client: api` from `src/lib/api.ts`. No `fetch('/api/...')`.
- Here: a loader only begins to ask (`void prefetchQuery`), and the page itself says that it waits or that it failed: `src/routes/products.tsx`. Query alone decides how fresh data is.
- Here: the API judges what stands in the address, no checker in `validateSearch`. The router keeps a value that is left out there.
- Here: a new list takes the form in [How the admin is built](../../docs/architecture/admin-design.md), part 4.
- Here: a new form takes the one in part 5 of that page: `src/app/FormPage.tsx` around `src/app/Form.tsx`. `src/app/SizesPage.tsx` is the smallest one.
- Here: every text is in `src/messages/`, in three languages in the same commit, and comes through `useTranslations` of `use-intl`. [Three languages](../../docs/conventions/languages.md) has the rules, [add a text](../../docs/how-to/add-a-text.md) the steps.
- Here: start and end, never left and right. Arabic turns the page around.
- Here: colours are the names in `src/styles.css`, and only for states.
- Here: a component and a function that is not one stay in separate files: a lint rule asks for it.
- Here: the forms take no ready part of shadcn/ui: field, choice, table and `<dialog>` are in the browser. shadcn/ui is not added. Its maker's skill runs a program of the day as soon as it loads, so it waits for a screen that needs one of its parts, and that line is dealt with first.
