// `pnpm verify`: the one check of this repository. It runs each stage in order, cheapest first,
// stops at the first failure and exits non-zero. A stage listed here must exist in package.json.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

// `build` runs before `test`: the shop front's test starts the built app.
const stages = [
  "format:check",
  "secrets",
  "lint",
  "typecheck",
  "build",
  "test",
  "contract:check",
];

const scripts =
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))
    .scripts ?? {};
const missing = stages.filter(
  (name) => typeof scripts[name] !== "string" || scripts[name].trim() === "",
);
if (missing.length > 0) {
  console.error(`verify: FAIL script-missing ${missing.join(", ")}`);
  process.exit(1);
}

const started = Date.now();
for (const name of stages) {
  const at = Date.now();
  console.log(`\nverify: ${name} ...`);
  const run = spawnSync("pnpm", ["run", name], {
    stdio: ["ignore", "inherit", "inherit"],
    shell: true,
  });
  const seconds = ((Date.now() - at) / 1000).toFixed(1);
  if (run.status !== 0 || run.signal || run.error) {
    console.error(`\nverify: FAIL ${name} (${seconds}s)`);
    process.exit(1);
  }
  console.log(`verify: PASS ${name} (${seconds}s)`);
}
console.log(
  `\nverify: PASS all ${stages.length} stages (${((Date.now() - started) / 1000).toFixed(1)}s)`,
);
