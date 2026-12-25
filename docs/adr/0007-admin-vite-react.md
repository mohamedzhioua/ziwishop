# 0007. The admin: its own Vite and React app

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the concept page ("The admin: React. Its own app, because screens for clothes with sizes and colours are special."); `research/03`, C6; `research/04`, the admin menu

## Context

Staff keep products, stock, orders and returns in the admin, and every step of the roadmap adds screens to it
(`requirements.md`, "What it is"; `work/ROADMAP.md`). We looked at pictures of five real admin systems, and they nearly
agree on the menu. Only those of Medusa showed a table made for sizes and colours
(`research/04-features-seen-on-real-shops.md`, part B).

## Decision

A separate single-page app: Vite, React 19, TanStack Router and TanStack Query, Tailwind CSS 4. It sits behind a
sign-in, so it needs no server rendering. Its style is plain: white on light grey, colour only for states.

shadcn/ui parts are added one at a time, when a screen needs one (a data table, a dialog, a command menu), each
with the packages it pulls shown before it is added.

## Other options, and why not

- **Inside the Next.js app:** one deploy less, but the shop front's caching and the admin's live data pull in different directions, and a mistake could expose an admin page.
- **react-admin or Refine:** fast for plain tables. The size-and-colour table, pictures per colour and the order page are special screens that fight a generic kit.

## What follows

The admin has no sign-in until step 7. Until then it must not be put on the internet.
