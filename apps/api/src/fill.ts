// The command that fills a product into the database: `node dist/fill.js first` or `second`.
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'
import { loadConfig } from './config.js'
import { fillIn, firstProduct, secondProduct } from './fill-in.js'

const products = { first: firstProduct, second: secondProduct }
const asked = process.argv[2] ?? 'first'
const product = asked === 'first' || asked === 'second' ? products[asked] : null

if (!product) {
  console.error('usage: node dist/fill.js [first|second]')
  process.exitCode = 2
} else {
  const app = await NestFactory.createApplicationContext(AppModule.with(loadConfig(process.env)), {
    logger: ['error', 'warn'],
  })
  try {
    await fillIn(app, product)
    console.log(`filled in: ${product.texts.en?.name}`)
  } catch (error) {
    console.error('nothing was filled in:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  } finally {
    await app.close()
  }
}
