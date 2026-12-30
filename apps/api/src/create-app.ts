import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { AppModule } from './app.module.js'
import { checkWithZod, PICTURE_TYPES, PRODUCTS_FILE_TYPE } from './check-values.js'
import type { Config } from './config.js'
import { answerRefusedUrl, answerUnreadableRequest } from './problem-details.js'

/** Builds the API. `main.ts`, the tests and the OpenAPI script all start here. */
export async function createApp(config: Config): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule.with(config),
    new FastifyAdapter({
      clientErrorHandler: answerUnreadableRequest,
      frameworkErrors: answerRefusedUrl,
    }),
  )
  app.setGlobalPrefix('api')
  app.useGlobalPipes(checkWithZod)
  // The limit hangs on the type of the body: a file may have 20 MB, and every other body keeps its 1 MB.
  app.useBodyParser([...PICTURE_TYPES, PRODUCTS_FILE_TYPE], { bodyLimit: 20 * 1024 * 1024 })
  app.enableCors({
    origin: config.CORS_ORIGINS,
    // By itself this list has no PUT and no DELETE.
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'],
    credentials: false,
    // Strict mode answers an incomplete preflight with a plain-text 400.
    strictPreflight: false,
  })
  return app
}
