# What the makers offer to AI agents

Looked up on the makers' own pages on **2026-12-24**. Nothing here was installed by that look-up. A maker's
skill is read before it is added, like a package, and is added when the step that uses the tool starts.

## In use today

| Tool            | What the maker offers                                                       | How to reach it                                                                                                    | State here                                                               |
| --------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Next.js 16.5    | Its docs inside the package; skills; a DevTools MCP server; llms.txt        | `apps/storefront/node_modules/next/dist/docs/`; <https://nextjs.org/docs/app/guides/ai-agents>                     | Docs in the package: named in `AGENTS.md`. Skills and MCP: not installed |
| NestJS 12       | Six official skills written for Nest 12; llms.txt                           | `npx @nestjs/skills add --agent all`; <https://docs.nestjs.com/llms.txt>; <https://github.com/nestjs/agent-skills> | Not installed. Suggested with plan 01                                    |
| TanStack Router | Skills inside `@tanstack/react-router`; llms.txt                            | `apps/admin/node_modules/@tanstack/react-router/skills/`; <https://tanstack.com/router/latest/llms.txt>            | In the package already                                                   |
| TanStack Query  | llms.txt                                                                    | <https://tanstack.com/query/latest/llms.txt>                                                                       | Pointer only                                                             |
| Vite 8          | llms.txt; browser errors are sent to the terminal when an agent runs it     | <https://vite.dev/llms.txt>                                                                                        | Pointer only                                                             |
| React 19        | llms.txt; an experimental DevTools library for agents                       | <https://react.dev/llms.txt>                                                                                       | Pointer only                                                             |
| Fastify 5       | llms.txt                                                                    | <https://fastify.dev/llms.txt>                                                                                     | Pointer only                                                             |
| Zod 4           | llms.txt; a docs-search MCP server                                          | <https://zod.dev/llms.txt>                                                                                         | Pointer only                                                             |
| Vitest 5        | A short reporter that turns on by itself inside an agent; llms.txt          | <https://vitest.dev/llms.txt>                                                                                      | Works with no set-up                                                     |
| hey-api         | llms.txt                                                                    | <https://heyapi.dev/llms.txt>                                                                                      | Pointer only                                                             |
| pnpm 12         | Links skills shipped by approved direct dependencies into the agent folders | <https://pnpm.io/agent-skills>                                                                                     | Not set up                                                               |
| Tailwind CSS 4  | Nothing found                                                               | <https://tailwindcss.com/docs>                                                                                     | Docs only                                                                |

## For later steps

| Tool          | What the maker offers                                                                     | How to reach it                                                                 | Needed from                                     |
| ------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------- |
| Prisma 8 or 7 | Skills (8: inside its packages; 7: a registry); a hosted MCP server; llms.txt             | 7: `npx skills add prisma/skills`; <https://www.prisma.io/docs/ai/tools/skills> | Plan 01                                         |
| PostgreSQL    | Nothing from the PostgreSQL project itself. Vendors publish skills (Supabase, Tiger Data) | <https://github.com/supabase/agent-skills>                                      | Plan 01, if wanted                              |
| shadcn/ui     | A skill, an MCP server, llms.txt                                                          | <https://ui.shadcn.com/docs/skills>                                             | The first admin screen that takes a shadcn part |
| Better Auth   | llms.txt, a docs MCP server, skills                                                       | <https://www.better-auth.com/docs/ai-resources>                                 | Plan 03 or 07                                   |
| pg-boss       | Nothing found                                                                             | <https://github.com/timgit/pg-boss>                                             | Plan 03                                         |

## Not verified

The NestJS first-steps docs page answered with an error that day; its text was read in the docs repository. The
lists of the Better Auth skills and the Zod MCP instructions were not opened. No install command was run.
