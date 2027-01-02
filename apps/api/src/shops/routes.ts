import { applyDecorators, Controller } from '@nestjs/common'
import { ApiParam } from '@nestjs/swagger'

const routesUnder =
  (place: 'shop' | 'admin') =>
  (path = '') =>
    applyDecorators(
      Controller([place, ':shop', path].filter(Boolean).join('/')),
      ApiParam({
        name: 'shop',
        type: String,
        example: 'my-shop',
        description: 'The address of the shop. Without such a shop: 404 with `/problems/no-shop`.',
      }),
    )

/**
 * The one way to write a controller about a shop: `/api/shop/<shop>/...` for its buyers. `ShopOfRequest` reads the shop there, and
 * a route without one works for no shop, so it finds nothing. A test looks that no route of the contract is written without.
 */
export const ShopRoutes = routesUnder('shop')

/** The same for staff: `/api/admin/<shop>/...`. */
export const AdminRoutes = routesUnder('admin')
