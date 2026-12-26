import { Global, Module, type DynamicModule } from '@nestjs/common'
import { APP_FILTER } from '@nestjs/core'
import type { Config } from './config.js'
import { Database } from './database/database.js'
import { HealthController } from './health/health.controller.js'
import { ProblemDetailsFilter } from './problem-details.js'

@Global()
@Module({})
export class AppModule {
  static with(config: Config): DynamicModule {
    return {
      module: AppModule,
      controllers: [HealthController],
      providers: [
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
        { provide: Database, useFactory: () => new Database(config.DATABASE_URL) },
      ],
      exports: [Database],
    }
  }
}
