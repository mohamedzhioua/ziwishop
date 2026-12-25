# 0006. The shop front: Next.js

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the concept page ("The shop window: Next.js 16. Pages are ready before anyone asks for them."); `research/03`, C1

## Context

About eight in ten visits to fashion sites come from a phone (`requirements.md`, "What it is"). Two online shops report
that they sold more when their pages opened faster (`research/03-architecture-and-build.md`, C1). Zalando, Gymshark and
the smaller brands of H&M make their shop pages with React (same report, part A).

## Decision

Next.js 16 with the App Router. Catalogue pages are rendered on the server and cached, so they open fast on a
phone and search engines read them. Styling is Tailwind CSS 4 with the Atelier values in one file. Interface
parts are built by hand: the look is strict and small.

## Other options, and why not

- **A single-page React app (as the old project):** no server rendering was one of its weak points.
- **Astro:** strong for content, but the bag and checkout need much client behaviour, and the evidence in fashion is with Next.js.
- **A component kit for the shop front:** it brings a look of its own, and packages nobody chose.

## What follows

The shop front decides nothing about prices or stock; it asks the API. How pages are cached is set in step 1,
when the first real data exists.

Lint: ESLint 10 with typescript-eslint, the React hooks plugin and Next's own plugin. `eslint-config-next` is not
used: on 2026-12-24 the plugins inside it (import, jsx-a11y, react) accept only ESLint 9, which is no longer
supported. The accessibility lint rules of jsx-a11y are therefore missing; add them when that plugin accepts
ESLint 10.
