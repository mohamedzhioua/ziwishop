// Serves the built admin on a free port, for the browser test in this folder.
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'

const built = path.resolve(import.meta.dirname, '../../admin/dist')
const types = { '.css': 'text/css', '.html': 'text/html', '.js': 'text/javascript' }

/** The address of the admin, and the function that stops it. */
export async function startAdmin() {
  if (!existsSync(path.join(built, 'index.html'))) {
    throw new Error('No build found. Run this first: pnpm --filter @ziwishop/admin run build')
  }
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://127.0.0.1')
    // The address of a page is no file: `index.html` opens, and its script draws the page.
    const file = path.extname(pathname) ? pathname : '/index.html'
    const content = await readFile(path.join(built, file)).catch(() => null)
    if (content) response.setHeader('content-type', types[path.extname(file)] ?? 'application/octet-stream')
    else response.statusCode = 404
    response.end(content)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  server.unref() // alone it keeps no program running, so a test that is left out ends
  return { origin: `http://127.0.0.1:${server.address().port}`, stop: () => server.close() }
}
