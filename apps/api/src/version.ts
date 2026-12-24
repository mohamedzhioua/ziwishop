import { readFileSync } from "node:fs";

// The path is the same from `src/` and from `dist/`.
const packageJson = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
) as { version: string };

export const version = packageJson.version;
