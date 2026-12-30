import { ApiProperty } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'
import { MenuCategory } from '../catalogue/shop-category.js'

export class Menu {
  @ApiProperty({ type: Boolean, description: 'True: something is new in the country, so the menu leads to New.' })
  hasNew!: boolean

  @ApiProperty({
    type: [MenuCategory],
    description: 'The categories at the top, in the order of staff. One without a product to show is not here.',
  })
  categories!: MenuCategory[]
}

/** What stands around every page of a country, and is not the same on each day. */
export class ShopFrame {
  @ApiProperty({ type: Menu })
  menu!: Menu

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Delivery in 2 to 4 working days.',
    description: 'The bar on top. Null: this country has none in this language.',
  })
  bar!: string | null

  @ApiProperty({
    enum: LANGUAGES,
    enumName: 'Language',
    description: 'The language whose text must always be there.',
  })
  mainLanguage!: Language

  @ApiProperty({
    type: [String],
    example: ['/menu/categories/0/name'],
    description: 'The paths of the texts that are missing in the language asked for. They came from the main language.',
  })
  inMainLanguage!: string[]
}
