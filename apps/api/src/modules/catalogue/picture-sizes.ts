import { Logger } from '@nestjs/common'
import sharp, { type Sharp } from 'sharp'
import { shopHere } from '../../database/shop-pool.js'
import { WrongValueException, type FieldCode } from '../../problem-details.js'

/** The widths of the four files, in pixels (decision 0028). */
export const WIDTHS = [400, 800, 1200, 1600] as const
export type Width = (typeof WIDTHS)[number]

const NARROWEST = 800
const MOST_PIXELS = 50_000_000

// A picture comes from outside. So every reader of `sharp` is shut, and only these three are open again.
sharp.block({ operation: ['VipsForeignLoad'] })
sharp.unblock({ operation: ['VipsForeignLoadJpegBuffer', 'VipsForeignLoadPngBuffer', 'VipsForeignLoadWebpBuffer'] })

const logger = new Logger('Pictures')
const refused = (code: FieldCode) => new WrongValueException([{ field: '', code }])

const noWiderThan = (width: Width, picture: Sharp) => picture.resize({ width, withoutEnlargement: true })

/** What `sharp` cannot read is no picture, whatever the request calls it. The log keeps the reason. */
async function read<Result>(work: () => Promise<Result>): Promise<Result> {
  try {
    return await work()
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error)
    logger.warn(`A picture was refused in the shop ${shopHere().address}: ${why}`)
    throw refused('not-a-picture')
  }
}

/**
 * Makes the four files of a picture, or refuses it. Never larger than it is, the right way up, in the colours that every
 * screen knows (sRGB) and without the notes of the camera: `sharp` leaves them out by itself.
 */
export async function makeSizes(sent: Buffer) {
  // This reads only what the file says about itself. So a small file that is huge when it is opened stays shut.
  const { autoOrient: size, pages = 1 } = await read(() => sharp(sent).metadata())
  if (pages > 1) throw refused('not-a-picture')
  if (size.width * size.height > MOST_PIXELS) throw refused('too-large')
  if (size.width < NARROWEST) throw refused('too-small')

  // To open a photograph takes the most time, so it is done once. The widest file and the others come from what is left then.
  // Not 'warning': some phones write a small fault that every program forgives. Half a file, or a cut end, is an error.
  const photograph = sharp(sent, { failOn: 'error', limitInputPixels: MOST_PIXELS, autoOrient: true })
  const { data, info } = await read(() => noWiderThan(1600, photograph).raw().toBuffer({ resolveWithObject: true }))
  // Not all of `info`: with its `premultiplied` a picture that one can see through gets other colours.
  const { width, height, channels } = info
  const files = new Map<Width, Buffer>()
  for (const wide of WIDTHS) {
    const picture = sharp(data, { raw: { width, height, channels } })
    // A WebP has at most 16,383 pixels on a side: what is taller is refused here.
    files.set(wide, await read(() => noWiderThan(wide, picture).webp().toBuffer()))
  }
  return { ...size, files }
}
