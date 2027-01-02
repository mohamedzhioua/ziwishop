import { Global, Module, type DynamicModule } from '@nestjs/common'
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core'
import { CONFIG, type Config } from './config.js'
import { Database } from './database/database.js'
import { HealthController } from './health/health.controller.js'
import { HomeModule } from './home/home.module.js'
import { Mailer } from './mail/mailer.js'
import { BagModule } from './modules/bag/bag.module.js'
import { CatalogueModule } from './modules/catalogue/catalogue.module.js'
import { ContentModule } from './modules/content/content.module.js'
import { PaymentModule } from './modules/payment/payment.module.js'
import { ProblemDetailsFilter } from './problem-details.js'
import { JOBS } from './known-jobs.js'
import { ShopOfRequest } from './shops/shop-of-request.js'
import { AdminShopsController, ShopController } from './shops/shops.controller.js'
import { WorkList } from './work-list.js'

/** Every module can ask for the settings, the database, the list of work and the sender of e-mails without importing this one. */
@Global()
@Module({})
export class AppModule {
  static with(config: Config): DynamicModule {
    return {
      module: AppModule,
      imports: [BagModule, CatalogueModule, ContentModule, HomeModule, PaymentModule],
      controllers: [HealthController, ShopController, AdminShopsController],
      providers: [
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        { provide: APP_INTERCEPTOR, useClass: ShopOfRequest },
        { provide: CONFIG, useValue: config },
        { provide: Database, useFactory: () => new Database(config.DATABASE_URL) },
        { provide: WorkList, useFactory: () => new WorkList(config.DATABASE_URL, JOBS) },
        { provide: Mailer, useFactory: () => new Mailer(config) },
      ],
      exports: [CONFIG, Database, Mailer, WorkList],
    }
  }
}
