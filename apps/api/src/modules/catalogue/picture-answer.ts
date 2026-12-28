import { applyDecorators, NotFoundException, StreamableFile } from '@nestjs/common'
import { ApiOkResponse, ApiProduces } from '@nestjs/swagger'
import { z } from 'zod'
import { code } from '../../check-values.js'
import { WIDTHS, type Width } from './picture-sizes.js'
import { PICTURE_ID, type PictureFile } from './picture-store.js'

/** The id of a picture in an address. */
export const pictureId = z.string().regex(PICTURE_ID, code('not-valid'))

const names = WIDTHS.map((width) => `${width}` as const)
/** The address of one file of a picture. */
export const oneFile = z.object({
  id: pictureId,
  width: z.enum(names, code('unknown')).transform((width) => Number(width) as Width),
})

/** What the contract says about a file, in the shop and in the admin. */
export const ApiPictureFile = () =>
  applyDecorators(
    ApiProduces('image/webp'),
    ApiOkResponse({
      schema: { type: 'string', format: 'binary' },
      description: 'One of the four files of a picture. It never changes, so a browser may keep it for a year.',
    }),
  )

/** What we use of the answer of Fastify. */
export interface Reply {
  header(name: string, value: string): Reply
}

/** Sends a file. Only here an answer may be kept for a year: a "not found" may not. */
export function sendFile(file: PictureFile | null, reply: Reply, whoKeepsIt: 'public' | 'private'): StreamableFile {
  if (!file) throw new NotFoundException('No picture has this address.')
  reply
    .header('Cache-Control', `${whoKeepsIt}, max-age=31536000, immutable`)
    .header('X-Content-Type-Options', 'nosniff')
  return new StreamableFile(file.stream, { type: 'image/webp', length: file.length })
}
