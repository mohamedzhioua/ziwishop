# 0008. One contract between API and fronts

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** two fronts and one API in one repository (0002); `research/03`, "what would overturn this" (the fronts survive a change of core if they talk to a clean API)

## Context

Two fronts, the shop and the admin, ask the same API. On the first day three builders worked on the three parts side by
side ([plan 00](../../work/plans/done/00-foundation.md)). The core may also be replaced: if ours cannot pass its test of
stock and money, a ready engine takes its place, and both fronts have to live on (0001).

## Decision

The API writes its own OpenAPI document to `apps/api/openapi.json`, and that file is committed.
`packages/api-client` is generated from it with `@hey-api/openapi-ts`. The fronts call the API only through that
package. `pnpm verify` fails when the document or the generated client is out of step with the code.

## Other options, and why not

- **Hand-written types in each front:** they drift without anyone noticing.
- **tRPC:** ties the fronts to this exact server; a phone app or another core could not reuse it.
- **`openapi-typescript`:** on 2026-12-24 its newest release accepts only TypeScript 5.

## What follows

A change of a route is visible in a diff of one file. `@hey-api/openapi-ts` is a 0.x package: its output may
change between releases, so an update is reviewed like a code change.
