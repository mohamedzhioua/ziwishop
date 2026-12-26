import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const script = fileURLToPath(new URL('../../scripts/prisma.mjs', import.meta.url))

/** Runs Prisma's command-line tool. Rejects, with all it printed, when the tool fails. */
export const prisma = (...args: string[]) => promisify(execFile)(process.execPath, [script, ...args])
