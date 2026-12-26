import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'

// Not by `new URL`: in the tests of the admin that gives an address of the web.
const script = path.resolve(import.meta.dirname, '../../scripts/prisma.mjs')

/** Runs Prisma's command-line tool. Rejects, with all it printed, when the tool fails. */
export const prisma = (...args: string[]) => promisify(execFile)(process.execPath, [script, ...args])
