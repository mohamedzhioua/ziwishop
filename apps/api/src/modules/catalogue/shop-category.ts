import { ApiProperty } from '@nestjs/swagger'
import { ShopProductList } from './answers.js'

export class CategoryLink {
  @ApiProperty({ type: String, example: 'women-dresses' })
  address!: string

  @ApiProperty({ type: String, example: 'Dresses' })
  name!: string
}

/** An entry of the menu, with those that open below it. */
export class MenuCategory extends CategoryLink {
  @ApiProperty({
    type: [CategoryLink],
    description: 'The categories right below it, in the order of staff. One without a product to show is not here.',
  })
  below!: CategoryLink[]
}

/** A category as its page in the shop shows it, with one page of its products. */
export class ShopCategory extends ShopProductList {
  @ApiProperty({ type: String, example: 'women-dresses' })
  address!: string

  @ApiProperty({ type: String, example: 'Dresses' })
  name!: string

  @ApiProperty({ type: [CategoryLink], description: 'The way to it: those above it, from the top down.' })
  above!: CategoryLink[]

  @ApiProperty({
    type: [CategoryLink],
    description:
      'The smaller groups right below it, in the order of the menu. One without a product to show is not here.',
  })
  below!: CategoryLink[]
}
