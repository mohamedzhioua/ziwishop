import { Module } from '@nestjs/common'
import { BagModule } from '../bag/bag.module.js'
import { CatalogueModule } from '../catalogue/catalogue.module.js'
import { StockModule } from '../stock/stock.module.js'
import { AdminCustomersController } from './admin-customers.controller.js'
import { AdminNotesController } from './admin-notes.controller.js'
import { AdminOrdersController } from './admin-orders.controller.js'
import { CustomersRepository } from './customers.repository.js'
import { CustomersService } from './customers.service.js'
import { FollowOrderService } from './follow-order.service.js'
import { NotesRepository } from './notes.repository.js'
import { NotesService } from './notes.service.js'
import { OrderEmailService } from './order-email.service.js'
import { OrderRepository } from './order.repository.js'
import { OrderService } from './order.service.js'
import { SalesRepository } from './sales.repository.js'
import { SalesService } from './sales.service.js'
import { ShopFollowedOrderController } from './shop-followed-order.controller.js'
import { ShopLastOrderController } from './shop-last-order.controller.js'
import { StaffOrdersRepository } from './staff-orders.repository.js'
import { StaffOrdersService } from './staff-orders.service.js'
import { WrongTries } from './wrong-tries.js'

@Module({
  imports: [BagModule, CatalogueModule, StockModule],
  controllers: [
    AdminCustomersController,
    AdminNotesController,
    AdminOrdersController,
    ShopFollowedOrderController,
    ShopLastOrderController,
  ],
  providers: [
    CustomersRepository,
    CustomersService,
    FollowOrderService,
    NotesRepository,
    NotesService,
    OrderEmailService,
    OrderRepository,
    OrderService,
    SalesRepository,
    SalesService,
    StaffOrdersRepository,
    StaffOrdersService,
    WrongTries,
  ],
  exports: [OrderEmailService, OrderService, SalesService, StaffOrdersService],
})
export class OrderModule {}
