// Fills the shop of a test with categories, collections and many products. One product by itself comes from `api.fill()`.

/** Staff make a category, under another one or at the top. `names` has one for each language, or only the English one. */
export const addCategory = (api, names, above) => make(api, 'categories', { parentId: above?.id ?? null }, names)

/** Staff make a collection. */
export const addCollection = (api, names) => make(api, 'collections', {}, names)

async function make(api, route, body, names) {
  const texts = ['ar', 'fr', 'en'].map((language) => ({ language, name: names[language] ?? null }))
  const response = await fetch(`${api.origin}/api/admin/ziwi/${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...body, texts }),
  })
  if (!response.ok) throw new Error(`nothing was made at ${route}: ${await response.text()}`)
  return response.json()
}

/** Puts every product whose English name begins so into a category. */
export const putInto = (api, category, name) => putAll(api, 'category', category, name)

/** The same for a collection. */
export const putIntoCollection = (api, collection, name) => putAll(api, 'collection', collection, name)

const putAll = (api, kind, { id }, name) =>
  api.run(`INSERT INTO product_in_${kind} (product_id, ${kind}_id)
    SELECT product_id, '${id}' FROM product_text WHERE language = 'en' AND name LIKE '${name}%'`)

/**
 * Many products in the shop with one statement, each in one colour and one size: `<name> 1` was first shown last, so it comes
 * first. Without a price in the currency of a country they are not in its shop. The address begins with `name`, in small letters.
 */
export const addProducts = (api, name, count, currencies = ['TND', 'EUR', 'GBP']) =>
  api.run(`WITH c AS MATERIALIZED (SELECT n, uuidv7() AS product_id, uuidv7() AS id, uuidv7() AS variant_id,
        '${name} ' || n AS name, lower('${name}-' || n) AS address FROM generate_series(1, ${count}) n),
      size AS (INSERT INTO size (name, place) VALUES ('${name}', 9) RETURNING id),
      ip AS (INSERT INTO product (id, is_shown, first_shown_at)
        SELECT product_id, true, now() - n * interval '1 minute' FROM c),
      ipt AS (INSERT INTO product_text (product_id, language, name) SELECT product_id, 'en', name FROM c),
      ic AS (INSERT INTO colour (id, product_id, place, address) SELECT id, product_id, 1, address FROM c),
      ict AS (INSERT INTO colour_text (colour_id, language, name) SELECT id, 'en', 'Navy' FROM c),
      icp AS (INSERT INTO picture (colour_id, place, width, height) SELECT id, 1, 800, 1000 FROM c),
      iv AS (INSERT INTO variant (id, colour_id, size_id, code)
        SELECT c.variant_id, c.id, size.id, upper(c.address) FROM c, size)
    INSERT INTO price (variant_id, currency, amount, holds_from)
      SELECT variant_id, currency, 5900, now() - interval '1 day'
      FROM c, unnest(ARRAY[${currencies.map((currency) => `'${currency}'`)}]) currency`)
