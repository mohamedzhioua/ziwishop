import { randomBytes } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'

/** A place for the pictures of one test. The first picture makes the folder, and who starts the API there removes it. */
export const newPicturesFolder = () => path.join(tmpdir(), `ziwi-pictures-${randomBytes(6).toString('hex')}`)
