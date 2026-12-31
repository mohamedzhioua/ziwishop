import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'

// Not by `new URL`: in the tests of the admin that gives an address of the web.
const script = path.resolve(import.meta.dirname, '../../scripts/migrate.mjs')

/** Does what `database:migrate` does, to the database at this address. Rejects, with all it printed, when a tool fails. */
export const migrate = (address: string) => promisify(execFile)(process.execPath, [script, '--db', address])
