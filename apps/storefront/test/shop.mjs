// Starts the built shop front on a free port, for the tests in this folder.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { once } from 'node:events'
import { createServer as createHttpServer } from 'node:http'
import { createServer } from 'node:net'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const app = path.resolve(import.meta.dirname, '..')
// Only this machine reaches it. Not 127.0.0.1: started with that one, Next.js takes its own pages for those of another
// server (docs/architecture/storefront-design.md, part 3).
const HOST = 'localhost'

export function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, HOST, () => {
      const { port } = probe.address()
      probe.close(() => resolve(port))
    })
  })
}

function stop(server) {
  if (server.exitCode !== null || server.signalCode !== null) return
  if (process.platform === 'win32') {
    execFileSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    // The server leads its own process group, so this reaches its children too.
    process.kill(-server.pid, 'SIGKILL')
  }
}

/**
 * Has a page of the shop made anew, as if its minute were over. All shops of the tests keep their pages in one folder, so a
 * page without a word of this run in its address, such as `/ziwi/fr/en/new`, can be the one of another test. Next.js itself asks
 * for a new page in this way: at the address inside the app, with the word that the build made.
 */
async function renew(origin, address) {
  const manifest = JSON.parse(readFileSync(path.join(app, '.next', 'prerender-manifest.json'), 'utf8'))
  const [, name, country, language, ...rest] = address.split('/')
  const inside = [name, `${language}-${country.toUpperCase()}`, ...rest].join('/')
  const response = await fetch(`${origin}/${inside}`, {
    headers: { 'x-prerender-revalidate': manifest.preview.previewModeId },
  })
  if (response.headers.get('x-nextjs-cache') !== 'REVALIDATED') throw new Error(`${address} was not made anew`)
}

/** The nine home pages. */
const HOMES = ['tn', 'fr', 'gb'].flatMap((country) =>
  ['ar', 'fr', 'en'].map((language) => `/ziwi/${country}/${language}`),
)

/** Stands in for the API in a test that needs none: it knows the shop `ziwi`, and no menu, no bar and no product of it. */
async function emptyApi() {
  const answers = {
    '/api/shop/ziwi': { address: 'ziwi' },
    '/api/shop/ziwi/frame': {
      bar: null,
      menu: { hasNew: false, categories: [] },
      mainLanguage: 'en',
      inMainLanguage: [],
    },
  }
  const server = createHttpServer(({ url }, response) => {
    const answer = answers[url.split('?')[0]]
    response.writeHead(answer ? 200 : 404, { 'content-type': 'application/json' }).end(JSON.stringify(answer ?? {}))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  server.unref() // it never keeps a test running
  return `http://127.0.0.1:${server.address().port}`
}

/**
 * The address of the running shop front, the function that stops it, `renew`, and `log`, which gives what it has written so
 * far. `settings` are added to its environment. Without `API_URL` an empty API answers. Once it runs, each home page is made
 * once, as whoever releases does it (docs/adr/0030): the build knows no shop, so it makes none. Between the search for a free port and the start another test can take it, and
 * then its shop would answer here (seen on GitHub on 2026-12-30). So the program itself has to say that it is ready, and one that
 * finds its port taken is started again on another.
 */
export async function startShop(settings = {}, findPort = freePort) {
  if (!existsSync(path.join(app, '.next', 'BUILD_ID'))) {
    throw new Error('No build found. Run this first: pnpm --filter @ziwishop/storefront run build')
  }
  const port = await findPort()
  const origin = `http://${HOST}:${port}`
  const API_URL = settings.API_URL ?? (await emptyApi())
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
  const server = spawn(process.execPath, [next, 'start', '--port', String(port), '--hostname', HOST], {
    cwd: app,
    env: { ...process.env, SHOP_URL: origin, FIRST_SHOP: 'ziwi', ...settings, API_URL },
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  server.stdout.on('data', (chunk) => (output += chunk))
  server.stderr.on('data', (chunk) => (output += chunk))
  // A page that answers 500 says why only here. Without this, nobody can tell a fault from a busy computer afterwards.
  process.once('exit', (code) => {
    if (code !== 0) console.error(`The shop front at ${origin} wrote at last:\n${output.slice(-4_000)}`)
  })

  const deadline = Date.now() + 90_000 // a busy laptop needs half a minute only to read the files
  while (Date.now() < deadline && server.exitCode === null) {
    try {
      if (!output.includes('Ready in')) throw new Error('not ready')
      await fetch(origin, { signal: AbortSignal.timeout(5_000) })
      // A test without an answer from its API has none of them.
      await Promise.allSettled(HOMES.map((home) => renew(origin, home)))
      return { origin, stop: () => stop(server), renew: (address) => renew(origin, address), log: () => output }
    } catch {
      await sleep(200)
    }
  }
  stop(server)
  if (output.includes('EADDRINUSE')) return startShop(settings, findPort)
  throw new Error(`The shop front did not start.\n${output}`)
}
