import { ApiProperty } from '@nestjs/swagger'
import { shopHere } from '../../database/shop-pool.js'
import type { Language } from '../../languages.js'

/** A picture of the colour that a buyer looks at. */
export class ShopPicture {
  @ApiProperty({
    type: String,
    example: '/api/shop/my-shop/pictures/019b5f0c-7d3e-7c11-9a55-2f6d1b0c8e42',
    description:
      'Where its four files begin. Behind it comes the width: `/400.webp`, `/800.webp`, `/1200.webp`, `/1600.webp`.',
  })
  path!: string

  @ApiProperty({ type: 'integer', example: 4000, description: 'Of the picture as it was sent, the right way up.' })
  width!: number

  @ApiProperty({ type: 'integer', example: 6000 })
  height!: number

  @ApiProperty({
    type: String,
    example: 'Merino crew-neck – Navy',
    description:
      'What it shows. Where staff wrote nothing in the language asked for: the names of the product and the colour.',
  })
  text!: string
}

export interface StoredPicture {
  id: string
  width: number
  height: number
  texts: { language: string; text: string | null }[]
}

/** The pictures of a colour in one language. `names` stands in for a text that is missing there. */
export const picturesIn = (language: Language, pictures: StoredPicture[], names: string): ShopPicture[] =>
  pictures.map(({ id, width, height, texts }) => ({
    path: `/api/shop/${shopHere().address}/pictures/${id}`,
    width,
    height,
    text: texts.find((row) => row.language === language)?.text || names,
  }))
