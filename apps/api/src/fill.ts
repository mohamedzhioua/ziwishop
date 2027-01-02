// The command that fills a product into a shop: `node dist/fill.js <address of the shop> first`, or `second`. With a word behind it
// the product gets this word in its names, codes and addresses, and so it can be filled in more than once. Ten pieces of each size
// come with it.
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module.js'
import { loadConfig } from './config.js'
import { Database } from './database/database.js'
import { inShop } from './database/shop-pool.js'
import { fillIn, firstProduct, secondProduct, withWord } from './fill-in.js'

const products = { first: firstProduct, second: secondProduct }
const [shop, asked = 'first', word] = process.argv.slice(2)
const known = asked === 'first' || asked === 'second' ? products[asked] : null
const product = known && word ? withWord(known, word) : known

if (!shop || !product) {
  console.error('usage: node dist/fill.js <address of the shop> [first|second] [word]')
  process.exitCode = 2
} else {
  const app = await NestFactory.createApplicationContext(AppModule.with(loadConfig(process.env)), {
    logger: ['error', 'warn'],
  })
  try {
    await inShop(await app.get(Database).shopAt(shop), () => fillIn(app, product, 10))
    console.log(`filled in: ${product.texts.en?.name}`)
  } catch (error) {
    console.error('not filled in, or only in part:', error instanceof Error ? error.message : error)
    process.exitCode = 1
  } finally {
    await app.close()
  }
}
