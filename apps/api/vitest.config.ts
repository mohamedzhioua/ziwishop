import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'
import type { Reporter } from 'vitest/node'
import { onServer, SERVER } from './test/support/server.js'

const there = await onServer('SELECT 1').then(
  () => true,
  () => false,
)
// On GitHub the database is always there, so its tests are never left out in silence.
if (!there && process.env.CI) throw new Error(`database tests: no PostgreSQL answers at ${SERVER}`)

// The last line of a run says how many tests used the database, or that none did.
const databaseLine: Reporter = {
  onTestRunEnd(files) {
    const tests = files.flatMap((file) => [...file.children.allTests()]).filter(({ tags }) => tags.includes('database'))
    if (tests.length === 0) return
    const passed = tests.filter((test) => test.result().state === 'passed').length
    console.log(
      there
        ? `database tests: ${passed} of ${tests.length} passed, on the PostgreSQL at ${SERVER}`
        : `database tests: NOT RUN, all ${tests.length}. Nothing answers at ${SERVER}: docker compose up --detach --wait`,
    )
  },
}

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: there ? ['test/support/built-database.ts'] : [],
    tags: [{ name: 'database', description: 'Needs the PostgreSQL of compose.yaml.', skip: !there, timeout: 20_000 }],
    reporters: ['default', databaseLine],
  },
  // Nest injects by type, so the tests need the decorator metadata that SWC emits.
  plugins: [swc.vite({ module: { type: 'es6' } })],
})
