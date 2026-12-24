// Writes (`emit`) or compares (`check`) the committed contract, `openapi.json`.
// It reads the build output, so the package scripts build first.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier' // the workspace root's Prettier
import { loadConfig } from '../dist/config.js'
import { createApp } from '../dist/create-app.js'
import { createOpenApiDocument } from '../dist/openapi.js'

const mode = process.argv[2]
if (mode !== 'emit' && mode !== 'check') {
  console.error('usage: node scripts/openapi.mjs emit|check')
  process.exit(2)
}

const file = new URL('../openapi.json', import.meta.url)
const app = await createApp(loadConfig({}))
const contract = await format(JSON.stringify(createOpenApiDocument(app)), {
  ...(await resolveConfig(fileURLToPath(file))),
  parser: 'json',
})
await app.close()

if (mode === 'emit') {
  writeFileSync(file, contract)
  console.log('openapi: wrote apps/api/openapi.json')
} else if (!existsSync(file) || readFileSync(file, 'utf8') !== contract) {
  console.error(
    'openapi: FAIL apps/api/openapi.json is missing or old. Run: pnpm --filter @ziwishop/api run openapi:emit',
  )
  process.exitCode = 1
} else {
  console.log('openapi: PASS apps/api/openapi.json matches the app')
}
