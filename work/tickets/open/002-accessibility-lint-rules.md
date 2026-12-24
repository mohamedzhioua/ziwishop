# 002. Accessibility lint rules are missing in the shop front

- **Found:** 2026-12-24, by the agent, at the first install
- **Kind:** follow-up
- **State:** Open

## What

`eslint-config-next` 16.5.3 brings `eslint-plugin-jsx-a11y`, `eslint-plugin-import` and `eslint-plugin-react`.
On 2026-12-24 all three accept only ESLint 9 or older, and ESLint 9.39.5 is marked "no longer supported" by its
makers. The shop front therefore lints with ESLint 10, typescript-eslint, the React hooks plugin and Next's own
plugin, without `eslint-config-next` (decision 0006). The accessibility rules of jsx-a11y do not run.

## Suggested fix

When `eslint-plugin-jsx-a11y` accepts ESLint 10, add it to `apps/storefront` and `apps/admin`. Until then,
accessibility is checked by hand and by the automatic page check of plan 07.

## Closed with
