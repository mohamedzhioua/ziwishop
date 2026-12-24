// Generates `src/generated/` from the API's contract. With `--check` it generates into a
// temporary folder instead, and fails when the committed files differ.
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { createClient } from "@hey-api/openapi-ts";

const root = join(import.meta.dirname, "..");
const committed = join(root, "src", "generated");

async function generate(path) {
  await createClient({
    input: join(root, "..", "..", "apps", "api", "openapi.json"),
    output: { path, postProcess: ["prettier"] },
    plugins: ["@hey-api/client-fetch", "@hey-api/typescript", "@hey-api/sdk"],
    logs: { file: false, level: "warn" },
  });
}

/** Every file under a folder: its relative path and its text. */
function read(folder) {
  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  return new Map(
    files.map((file) => [
      file.slice(folder.length),
      readFileSync(file, "utf8"),
    ]),
  );
}

if (process.argv[2] !== "--check") {
  await generate(committed);
} else {
  // Inside the package, so that the generator and Prettier see the same settings.
  mkdirSync(join(root, ".tmp"), { recursive: true });
  const temporary = mkdtempSync(join(root, ".tmp", "generate-"));
  try {
    await generate(temporary);
    const expected = read(temporary);
    const actual = read(committed);
    const names = new Set([...expected.keys(), ...actual.keys()]);
    const different = [...names].filter(
      (name) => expected.get(name) !== actual.get(name),
    );
    if (expected.size === 0 || different.length > 0) {
      console.error(
        `api-client: FAIL src/generated is old: ${different.join(", ")}. Run: pnpm --filter @ziwishop/api-client run generate`,
      );
      process.exitCode = 1;
    } else {
      console.log(`api-client: PASS ${expected.size} generated files match`);
    }
  } finally {
    rmSync(join(root, ".tmp"), { recursive: true, force: true });
  }
}
