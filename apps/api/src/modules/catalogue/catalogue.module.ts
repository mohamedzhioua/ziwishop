import { Module } from '@nestjs/common'
import { PricingModule } from '../pricing/pricing.module.js'
import { AdminPicturesController } from './admin-pictures.controller.js'
import { AdminProductsController } from './admin-products.controller.js'
import { AdminSizesController } from './admin-sizes.controller.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { CatalogueService } from './catalogue.service.js'
import { PictureStore } from './picture-store.js'
import { PicturesRepository } from './pictures.repository.js'
import { PicturesService } from './pictures.service.js'
import { ShopPicturesController } from './shop-pictures.controller.js'
import { ShopProductsController } from './shop-products.controller.js'

@Module({
  imports: [PricingModule],
  controllers: [
    ShopProductsController,
    ShopPicturesController,
    AdminProductsController,
    AdminSizesController,
    AdminPicturesController,
  ],
  providers: [CatalogueRepository, CatalogueService, PicturesRepository, PicturesService, PictureStore],
  exports: [CatalogueService],
})
export class CatalogueModule {}
