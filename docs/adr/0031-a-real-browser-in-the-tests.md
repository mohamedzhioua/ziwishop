# 0031. A real browser in the tests

- **State:** Accepted, with plan 02 (its line `Approved:`)
- **Date:** 2026-12-27
- **Rests on:** the test that ends step 2 ([the roadmap](../../work/ROADMAP.md)); the log of plan 01; trials with Chrome
  and Edge

## Context

Step 2 ends when somebody adds a product in the admin and sees it in the shop. A test has to do the same. So far no test
opens a browser: what only a script draws, such as the words of "not found", was read by a person.

## Decision

- **The package `playwright-core` drives the browser that the machine has,** Chrome or Edge, inside Node's own test
  runner.
- **One such test for each step, not one for each need.** It goes the whole way: the built admin, the built API on a
  database of its own, the built shop.
- **Without a browser it fails** and says what to install. It never passes silently.

## Other options, and why not

- **The package `@playwright/test`:** a second test runner. The scripts that count our tests would have to learn it.
- **A browser that Playwright brings along:** about 280 MB on each machine. It is the way out when the one of GitHub does
  not do.
- **Chrome's own protocol, without a package:** then we write the waiting and the clicking ourselves.
- **A person before each release:** the step's test asks for both.

## What follows

Whoever runs the whole check needs Chrome or Edge. A browser renews itself, so a new version can break the test without a
change of ours. The test does not show that the API lets a page change data, because the driver answers that question of
the browser itself (tried): a test of the API shows it.
