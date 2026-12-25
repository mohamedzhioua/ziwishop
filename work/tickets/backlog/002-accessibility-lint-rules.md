# 002: Accessibility lint rules are missing in both fronts

Asked: found by the agent, 2026-12-24, at the first install

Needs: none

Branch:

## The request, word for word

Nobody asked. `eslint-config-next` 16.5.3 brings `eslint-plugin-jsx-a11y`, `eslint-plugin-import` and
`eslint-plugin-react`. On 2026-12-24 all three accept only ESLint 9 or older, and ESLint 9.39.5 is marked "no longer
supported" by its makers. The shop front therefore lints with ESLint 10, typescript-eslint, the React hooks plugin and
Next's own plugin, without `eslint-config-next` (decision 0006). The accessibility rules of jsx-a11y do not run.

## Done when

- `eslint-plugin-jsx-a11y` accepts ESLint 10, is added to `apps/storefront` and `apps/admin` (ask first: a package and two lint files), and `pnpm run lint` passes.

## Where it stands

Waits for the plugin's makers. Until then accessibility is looked at by hand, and plan 07 adds an automatic check of the
pages.

## Proof

_The command that shows it works, and the line it printed._
