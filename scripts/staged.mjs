// Runs before each commit (lefthook). It checks only the staged files:
// 1. no environment file is staged (only .env.example may be);
// 2. no secret is found in them;
// 3. they are formatted.
import { spawnSync } from "node:child_process";
import { basename } from "node:path";

const git = spawnSync(
  "git",
  ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
  { encoding: "utf8" },
);
if (git.status !== 0) {
  console.error("staged: FAIL cannot read the staged files");
  process.exit(1);
}
const files = git.stdout.split("\0").filter(Boolean);
if (files.length === 0) process.exit(0);

const envFiles = files.filter((file) => {
  const name = basename(file);
  return (
    (name === ".env" || name.startsWith(".env.")) && name !== ".env.example"
  );
});
if (envFiles.length > 0) {
  console.error(`staged: FAIL environment file staged: ${envFiles.join(", ")}`);
  process.exit(1);
}

// Batches keep each command line short enough for Windows.
const batches = [];
for (let i = 0; i < files.length; i += 40) batches.push(files.slice(i, i + 40));

for (const [tool, args] of [
  ["secretlint", []],
  ["prettier", ["--check", "--ignore-unknown"]],
]) {
  for (const batch of batches) {
    // pnpm writes the lockfile in its own style; the format check does not cover it.
    const quoted = batch
      .filter((file) => tool !== "prettier" || file !== "pnpm-lock.yaml")
      .map((file) => `"${file}"`);
    if (quoted.length === 0) continue;
    const run = spawnSync("pnpm", ["exec", tool, ...args, ...quoted], {
      stdio: ["ignore", "inherit", "inherit"],
      shell: true,
    });
    if (run.status !== 0) {
      console.error(`staged: FAIL ${tool}`);
      process.exit(1);
    }
  }
}
console.log(`staged: PASS ${files.length} file(s)`);
