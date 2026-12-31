import { Module } from '@nestjs/common'
import { BagModule } from '../bag/bag.module.js'
import { CatalogueModule } from '../catalogue/catalogue.module.js'
import { StockModule } from '../stock/stock.module.js'
import { AdminOrdersController } from './admin-orders.controller.js'
import { OrderEmailService } from './order-email.service.js'
import { OrderRepository } from './order.repository.js'
import { OrderService } from './order.service.js'
import { ShopLastOrderController } from './shop-last-order.controller.js'
import { StaffOrdersRepository } from './staff-orders.repository.js'
import { StaffOrdersService } from './staff-orders.service.js'

@Module({
  imports: [BagModule, CatalogueModule, StockModule],
  controllers: [AdminOrdersController, ShopLastOrderController],
  providers: [OrderEmailService, OrderRepository, OrderService, StaffOrdersRepository, StaffOrdersService],
  exports: [OrderEmailService, OrderService, StaffOrdersService],
})
export class OrderModule {}
