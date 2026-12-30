import { ApiProperty } from '@nestjs/swagger'
import { ShopProductList } from './answers.js'

/** A collection as its page in the shop shows it, with one page of its products. */
export class ShopCollection extends ShopProductList {
  @ApiProperty({ type: String, example: 'summer-linen' })
  address!: string

  @ApiProperty({ type: String, example: 'Summer linen' })
  name!: string
}
