import { Module } from '@nestjs/common'
import { OrderModule } from '../order/order.module.js'
import { AdminPaymentsController } from './admin-payments.controller.js'
import { PaymentRepository } from './payment.repository.js'
import { PaymentService } from './payment.service.js'
import { ShopOrdersController } from './shop-orders.controller.js'

@Module({
  imports: [OrderModule],
  controllers: [AdminPaymentsController, ShopOrdersController],
  providers: [PaymentRepository, PaymentService],
})
export class PaymentModule {}
