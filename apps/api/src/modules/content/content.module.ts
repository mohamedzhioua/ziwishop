import { Module } from '@nestjs/common'
import { CatalogueModule } from '../catalogue/catalogue.module.js'
import { AdminBarController } from './admin-bar.controller.js'
import { BarRepository } from './bar.repository.js'
import { BarService } from './bar.service.js'
import { ShopFrameController } from './shop-frame.controller.js'

@Module({
  imports: [CatalogueModule],
  controllers: [AdminBarController, ShopFrameController],
  providers: [BarRepository, BarService],
})
export class ContentModule {}
