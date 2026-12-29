import sharp from 'sharp'

/** A picture of one colour, as staff could send it. The API takes none that is less than 800 pixels wide. */
export const plainPicture = (width = 800, height = 1000): Promise<Buffer> =>
  sharp({ create: { width, height, channels: 3, background: '#4a6b8a' } })
    .png()
    .toBuffer()
