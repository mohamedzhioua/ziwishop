import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse, ApiProperty } from '@nestjs/swagger'
import { Database } from '../database/database.js'
import { idHere, shopHere } from '../database/shop-pool.js'
import { ShopRoutes } from './routes.js'

export class Shop {
  @ApiProperty({
    type: String,
    example: 'my-shop',
    description: 'Its address: the first part of each address of its pages, and the word behind `/api/shop/`.',
  })
  address!: string
}

export class ShopList {
  @ApiProperty({ type: [Shop] })
  shops!: Shop[]
}

@ShopRoutes()
export class ShopController {
  @Get()
  @ApiOkResponse({ type: Shop, description: 'This shop is there. When it is not: 404 with `/problems/no-shop`.' })
  async one(): Promise<Shop> {
    // Without a database nobody knows whether it is there, and this must not say yes then.
    await idHere()
    return { address: shopHere().address }
  }
}

/** The one question of staff that is about no shop. */
@Controller('admin/shops')
export class AdminShopsController {
  constructor(private readonly database: Database) {}

  @Get()
  @ApiOkResponse({ type: ShopList, description: 'All shops, the oldest first.' })
  async list(): Promise<ShopList> {
    return { shops: (await this.database.allShops()).map(({ address }) => ({ address })) }
  }
}
