import { Module } from '@nestjs/common'
import { PricingModule } from '../pricing/pricing.module.js'
import { StockModule } from '../stock/stock.module.js'
import { AdminCategoriesController } from './admin-categories.controller.js'
import { AdminCollectionsController } from './admin-collections.controller.js'
import { AdminFactsController } from './admin-facts.controller.js'
import { AdminLowStockController } from './admin-low-stock.controller.js'
import { AdminPicturesController } from './admin-pictures.controller.js'
import { AdminProductsFileController } from './admin-products-file.controller.js'
import { AdminProductsController } from './admin-products.controller.js'
import { AdminSizeGuidesController } from './admin-size-guides.controller.js'
import { AdminSizesController } from './admin-sizes.controller.js'
import { CatalogueRepository } from './catalogue.repository.js'
import { CatalogueService } from './catalogue.service.js'
import { CategoriesRepository } from './categories.repository.js'
import { CategoriesService } from './categories.service.js'
import { CollectionsRepository } from './collections.repository.js'
import { CollectionsService } from './collections.service.js'
import { FactsRepository } from './facts.repository.js'
import { LowStockService } from './low-stock.service.js'
import { PictureStore } from './picture-store.js'
import { PicturesRepository } from './pictures.repository.js'
import { PicturesService } from './pictures.service.js'
import { ProductsFileRepository } from './products-file.repository.js'
import { ProductsFileService } from './products-file.service.js'
import { ProductsImportService } from './products-import.service.js'
import { ShopAddressesController } from './shop-addresses.controller.js'
import { ShopCategoriesController } from './shop-categories.controller.js'
import { ShopCategoriesService } from './shop-categories.service.js'
import { ShopCollectionsController } from './shop-collections.controller.js'
import { ShopCollectionsService } from './shop-collections.service.js'
import { ShopNewController } from './shop-new.controller.js'
import { ShopPicturesController } from './shop-pictures.controller.js'
import { ShopProductsController } from './shop-products.controller.js'
import { SizeGuidesRepository } from './size-guides.repository.js'
import { SizeGuidesService } from './size-guides.service.js'

@Module({
  imports: [PricingModule, StockModule],
  controllers: [
    ShopProductsController,
    ShopNewController,
    ShopPicturesController,
    ShopAddressesController,
    ShopCategoriesController,
    ShopCollectionsController,
    AdminProductsController,
    AdminProductsFileController,
    AdminSizesController,
    AdminCategoriesController,
    AdminCollectionsController,
    AdminSizeGuidesController,
    AdminPicturesController,
    AdminFactsController,
    AdminLowStockController,
  ],
  providers: [
    CatalogueRepository,
    CatalogueService,
    CategoriesRepository,
    CategoriesService,
    CollectionsRepository,
    CollectionsService,
    FactsRepository,
    LowStockService,
    ShopCategoriesService,
    ShopCollectionsService,
    PicturesRepository,
    PicturesService,
    PictureStore,
    ProductsFileRepository,
    ProductsFileService,
    ProductsImportService,
    SizeGuidesRepository,
    SizeGuidesService,
  ],
  exports: [CatalogueService, LowStockService, ShopCategoriesService],
})
export class CatalogueModule {}
