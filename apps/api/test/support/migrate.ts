import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'

// Not by `new URL`: in the tests of the admin that gives an address of the web.
const script = path.resolve(import.meta.dirname, '../../scripts/migrate.mjs')

/** The user of the API in every database of the tests. Of this address only the name and the password count. */
const APP = 'postgresql://ziwi_app:ziwi_app@127.0.0.1/any'

/** Does what `database:migrate` does, to the database at this address. Rejects, with all it printed, when a tool fails. */
export const migrate = (address: string, app = APP) =>
  promisify(execFile)(process.execPath, [script, '--db', address, '--app', app])
