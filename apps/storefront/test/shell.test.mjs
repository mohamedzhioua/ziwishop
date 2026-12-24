import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import path from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

const app = path.resolve(import.meta.dirname, "..");

if (!existsSync(path.join(app, ".next", "BUILD_ID"))) {
  console.error(
    "No build found. Run this first: pnpm --filter @ziwishop/storefront run build",
  );
  process.exit(1);
}

let server;
let origin;
let output = "";

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function stopServer() {
  if (!server || server.exitCode !== null || server.signalCode !== null) return;
  if (process.platform === "win32") {
    execFileSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    // The server leads its own process group, so this reaches its children too.
    process.kill(-server.pid, "SIGKILL");
  }
}

before(async () => {
  const port = await freePort();
  origin = `http://127.0.0.1:${port}`;
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  server = spawn(
    process.execPath,
    [next, "start", "--port", String(port), "--hostname", "127.0.0.1"],
    {
      cwd: app,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  server.stdout.on("data", (chunk) => (output += chunk));
  server.stderr.on("data", (chunk) => (output += chunk));

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline && server.exitCode === null) {
    try {
      await fetch(origin, { signal: AbortSignal.timeout(5_000) });
      return;
    } catch {
      await sleep(200);
    }
  }
  throw new Error(`The shop front did not start.\n${output}`);
});

after(stopServer);

test("the home page answers with the shell and the hero photograph", async () => {
  const response = await fetch(origin);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /<html[^>]* lang="en"/);
  assert.match(html, /<a[^>]* href="\/"[^>]*>ZIWI<\/a>/);
  assert.match(html, /<a[^>]* href="#content"[^>]*>Skip to content<\/a>/);
  assert.match(html, /<main[^>]* id="content"/);

  const hero = html
    .match(/<img[^>]*>/g)
    ?.find((tag) => tag.includes('alt="A woman in a long grey wool coat'));
  assert.ok(hero, "the hero photograph with its alt text is missing");

  const source = hero.match(/ src="([^"]+)"/)[1].replaceAll("&amp;", "&");
  const photo = await fetch(new URL(source, origin));
  assert.equal(photo.status, 200);
  assert.match(photo.headers.get("content-type"), /^image\//);
});

test("an unknown address answers 404 with the not-found page", async () => {
  const response = await fetch(`${origin}/no-such-page`);
  const html = await response.text();

  assert.equal(response.status, 404);
  assert.match(html, /<h1[^>]*>We cannot find this page<\/h1>/);
  assert.match(html, /<a[^>]* href="\/"[^>]*>Go to the home page<\/a>/);
});
