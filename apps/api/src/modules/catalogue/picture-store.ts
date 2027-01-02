import { mkdir, open, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { Readable } from 'node:stream'
import { Inject, Injectable } from '@nestjs/common'
import { CONFIG, type Config } from '../../config.js'
import { shopHere } from '../../database/shop-pool.js'
import type { Width } from './picture-sizes.js'

/** The ids that the database makes: `uuidv7()`, in small letters. Nothing else ever becomes a part of a path. */
export const PICTURE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** One of the four files, to be sent piece by piece. */
export interface PictureFile {
  stream: Readable
  length: number
}

/**
 * The files of the pictures, and the only code that touches them. Each shop has a folder with its address as the name, and in
 * it each picture is one with its id. There lie the file that was sent, which nobody gets to see, and the four that were made of
 * it.
 */
@Injectable()
export class PictureStore {
  constructor(@Inject(CONFIG) private readonly config: Config) {}

  /** Once this is done the files are on the disk for good. No file is ever written a second time. */
  async write(id: string, sent: Buffer, sizes: Map<Width, Buffer>): Promise<void> {
    const folder = this.folderOf(id)
    await mkdir(folder, { recursive: true })
    const options = { flag: 'wx', flush: true }
    await writeFile(path.join(folder, 'sent'), sent, options)
    for (const [width, bytes] of sizes) await writeFile(path.join(folder, `${width}.webp`), bytes, options)
  }

  /** Null: there is no such file. */
  async read(id: string, width: Width): Promise<PictureFile | null> {
    const name = path.join(this.folderOf(id), `${width}.webp`)
    // It is opened here, not by its name later: whoever began to read a picture gets all of it, also when it is taken away.
    const file = await open(name).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null
      throw error
    })
    return file && { stream: file.createReadStream(), length: (await file.stat()).size }
  }

  /** Afterwards no file of this picture is left. Where there was none, nothing happens. */
  async takeAway(id: string): Promise<void> {
    // On Windows a file cannot go while another program holds it, such as a virus scanner, or while two take it away at the
    // same moment. So it is tried again, for about five seconds.
    await rm(this.folderOf(id), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
  }

  /** Only ever in the shop of the moment: a file is read and taken away without asking the database whose it is. */
  private folderOf(id: string): string {
    if (!PICTURE_ID.test(id)) throw new Error('This is no id of a picture.')
    return path.join(this.config.PICTURES_DIR, shopHere().address, id)
  }
}
