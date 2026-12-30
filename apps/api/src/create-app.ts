import 'reflect-metadata'
import { UnsupportedMediaTypeException } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify'
import { AppModule } from './app.module.js'
import { checkWithZod, PICTURE_TYPES, PRODUCTS_FILE_TYPE } from './check-values.js'
import type { Config } from './config.js'
import { answerRefusedUrl, answerUnreadableRequest } from './problem-details.js'

/** What a form of a web page can send, beside a file: that one no route takes. */
const FORM_TYPES = ['application/x-www-form-urlencoded', 'text/plain']

/** Builds the API. `main.ts`, the tests and the OpenAPI script all start here. */
export async function createApp(config: Config): Promise<NestFastifyApplication> {
  // Node keeps ten places of an error. In one of the database all ten are Prisma's, and ours come after them.
  Error.stackTraceLimit = Math.max(Error.stackTraceLimit, 30)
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
  // Nest and Fastify read these two by themselves. A page of another site can send them without asking first, so nobody may.
  app.useBodyParser(FORM_TYPES, {}, (_question, _body, done) => done(new UnsupportedMediaTypeException()))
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
