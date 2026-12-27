import { Module } from '@nestjs/common'
import { PricingModule } from '../pricing/pricing.module.js'
import { AdminProductsController } from './admin-products.controller.js'
import { AdminSizesController } from './admin-sizes.controller.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { CatalogueService } from './catalogue.service.js'
import { ShopProductsController } from './shop-products.controller.js'

@Module({
  imports: [PricingModule],
  controllers: [ShopProductsController, AdminProductsController, AdminSizesController],
  providers: [CatalogueRepository, CatalogueService],
  exports: [CatalogueService],
})
export class CatalogueModule {}
