import type { Pool, PoolClient } from 'pg'
import { describe, expect, it } from 'vitest'
import { useDatabase } from '../support/database.js'

/** The rule of every table, in the words in which PostgreSQL gives it back: only the rows of the shop of this moment. */
const RULE = `(shop_id = ( SELECT (NULLIF(current_setting('app.shop'::text, true), ''::text))::uuid AS "nullif"))`

/** `ours`: every table but the list of shops itself, as PostgreSQL names them. So a later one is in it by itself. */
const OURS = `WITH ours AS (SELECT oid, relname AS name, relrowsecurity, relforcerowsecurity FROM pg_class
    WHERE relnamespace = 'public'::regnamespace AND relkind IN ('r', 'p') AND relname <> 'shop'),
  shop_id AS (SELECT attrelid, attnum, attnotnull, atttypid FROM pg_attribute WHERE attname = 'shop_id' AND NOT attisdropped)`

/** Each finds what is wrong in one way, and says it in a sentence. Where all is right it finds nothing. */
const QUESTIONS = [
  `SELECT name || ' has no shop_id, or one that can be empty' FROM ours
   WHERE NOT EXISTS (SELECT FROM shop_id WHERE attrelid = ours.oid AND attnotnull AND atttypid = 'uuid'::regtype)`,

  `SELECT name || ' has a shop_id that need not be a shop' FROM ours WHERE NOT EXISTS (
     SELECT FROM pg_constraint JOIN shop_id ON attrelid = conrelid AND conkey = ARRAY[attnum]
     WHERE conrelid = ours.oid AND contype = 'f' AND confrelid = 'shop'::regclass AND convalidated)`,

  `SELECT name || ' has its rule switched off' FROM ours WHERE NOT relrowsecurity`,

  `SELECT name || ' has a rule that does not hold for its owner (FORCE)' FROM ours WHERE NOT relforcerowsecurity`,

  `SELECT name || ' has ' || count(polrelid) || ' rules and not one' FROM ours LEFT JOIN pg_policy ON polrelid = ours.oid
   GROUP BY name HAVING count(polrelid) <> 1`,

  `SELECT tablename || ' has another rule for reading: ' || coalesce(qual, 'none') FROM pg_policies
   WHERE schemaname = 'public' AND qual IS DISTINCT FROM $1`,

  `SELECT tablename || ' has another rule for writing: ' || coalesce(with_check, 'none') FROM pg_policies
   WHERE schemaname = 'public' AND with_check IS DISTINCT FROM $1`,

  `SELECT tablename || ' has a rule that does not hold for everybody, or not for everything' FROM pg_policies
   WHERE schemaname = 'public' AND (cmd <> 'ALL' OR roles <> '{public}')`,

  `SELECT name || ' has a link that can lead to another shop: ' || conname FROM ours JOIN pg_constraint ON conrelid = ours.oid
   WHERE contype = 'f' AND confrelid <> 'shop'::regclass AND NOT EXISTS (
     SELECT FROM unnest(conkey, confkey) AS pair (here, there)
     JOIN shop_id AS own ON own.attrelid = conrelid AND own.attnum = here
     JOIN shop_id AS other ON other.attrelid = confrelid AND other.attnum = there)`,

  `SELECT name || ' has a unique rule that counts over all shops: ' || indexrelid::regclass FROM ours
   JOIN pg_index ON indrelid = ours.oid
   WHERE indisunique AND NOT (indnkeyatts = 1 AND pg_get_indexdef(indexrelid, 1, true) = 'id') AND NOT EXISTS (
     SELECT FROM shop_id WHERE attrelid = indrelid AND attnum = ANY ((indkey::int2[])[0:indnkeyatts - 1]))`,

  `SELECT relname || ' is no table, and looks past the rules of those behind it' FROM pg_class
   WHERE relnamespace = 'public'::regnamespace AND relkind IN ('v', 'm', 'f')`,

  `SELECT name || ' has an exclusion rule that counts over all shops: ' || conname FROM ours JOIN pg_constraint ON conrelid = ours.oid
   WHERE contype = 'x' AND NOT EXISTS (
     SELECT FROM unnest(conkey, conexclop) AS part (here, operator) JOIN shop_id ON attrelid = conrelid AND attnum = here
     WHERE operator = '=(uuid,uuid)'::regoperator)`,

  `SELECT proname || ' is a function with the rights of its owner, and can look past the rules' FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace AND prosecdef`,

  `SELECT nspname || ' is a schema that nobody looks at here' FROM pg_namespace
   WHERE nspname NOT IN ('public', 'pgboss', 'prisma', 'information_schema') AND nspname !~ '^pg_'`,
]

/** All that is wrong with the tables. */
async function wrongIn(database: Pool | PoolClient): Promise<string[]> {
  const wrong: string[] = []
  for (const question of QUESTIONS) {
    const values = question.includes('$1') ? [RULE] : []
    const { rows } = await database.query<[string]>({ text: `${OURS} ${question}`, values, rowMode: 'array' })
    wrong.push(...rows.flat())
  }
  return wrong
}

/** Changes the rule of the table `bag`, whose name Prisma made up. */
const changeRule = (change: string) => `DO $$ BEGIN
  EXECUTE (SELECT format('ALTER POLICY %I ON bag ', policyname) FROM pg_policies WHERE tablename = 'bag') || '${change}';
END $$`

describe('every table keeps the shops apart', { tags: ['database'] }, () => {
  const { pool } = useDatabase()

  it('each belongs to a shop, has the one rule, also for its owner, and its links and unique rules stay in the shop', async () => {
    const { rows } = await pool.query<{ tables: number }>(`${OURS} SELECT count(*)::int AS tables FROM ours`)
    expect(rows[0]!.tables).toBeGreaterThanOrEqual(38)
    expect(await wrongIn(pool)).toEqual([])
  })

  // So that the one above is worth something. Nothing of this stays.
  it.each([
    [
      'a new table that has nothing of it',
      'CREATE TABLE coupon (id uuid PRIMARY KEY, code text UNIQUE)',
      [
        'coupon has no shop_id, or one that can be empty',
        'coupon has a shop_id that need not be a shop',
        'coupon has its rule switched off',
        'coupon has a rule that does not hold for its owner (FORCE)',
        'coupon has 0 rules and not one',
        'coupon has a unique rule that counts over all shops: coupon_code_key',
      ],
    ],
    [
      'a shop that can be empty',
      'ALTER TABLE bag ALTER shop_id DROP NOT NULL',
      ['bag has no shop_id, or one that can be empty'],
    ],
    [
      'a shop that need not be there',
      'ALTER TABLE bag DROP CONSTRAINT bag_shop_id_fkey',
      ['bag has a shop_id that need not be a shop'],
    ],
    ['a rule that is switched off', 'ALTER TABLE bag DISABLE ROW LEVEL SECURITY', ['bag has its rule switched off']],
    [
      'a rule without FORCE',
      'ALTER TABLE bag NO FORCE ROW LEVEL SECURITY',
      ['bag has a rule that does not hold for its owner (FORCE)'],
    ],
    [
      'a second rule, which could open what the first one closes',
      `CREATE POLICY other ON bag USING (${RULE}) WITH CHECK (${RULE})`,
      ['bag has 2 rules and not one'],
    ],
    ['another rule for reading', changeRule('USING (true)'), ['bag has another rule for reading: true']],
    ['another rule for writing', changeRule('WITH CHECK (true)'), ['bag has another rule for writing: true']],
    [
      'a rule for one user alone',
      changeRule('TO ziwi'),
      ['bag has a rule that does not hold for everybody, or not for everything'],
    ],
    [
      'a link without the shop',
      'ALTER TABLE payment ADD CONSTRAINT lost FOREIGN KEY (order_id) REFERENCES "order" (id)',
      ['payment has a link that can lead to another shop: lost'],
    ],
    [
      'a unique rule without the shop',
      'CREATE UNIQUE INDEX one_code ON variant (code)',
      ['variant has a unique rule that counts over all shops: one_code'],
    ],
    [
      'a view',
      'CREATE VIEW all_bags AS SELECT * FROM bag',
      ['all_bags is no table, and looks past the rules of those behind it'],
    ],
    [
      'an exclusion rule without the shop',
      'ALTER TABLE payment ADD CONSTRAINT one_each EXCLUDE USING btree (order_id WITH =)',
      ['payment has an exclusion rule that counts over all shops: one_each'],
    ],
    [
      'a function with the rights of its owner',
      "CREATE FUNCTION bags() RETURNS bigint LANGUAGE sql SECURITY DEFINER AS 'SELECT count(*) FROM public.bag'",
      ['bags is a function with the rights of its owner, and can look past the rules'],
    ],
    [
      'a table in another schema',
      'CREATE SCHEMA more; CREATE TABLE more.coupon (id uuid PRIMARY KEY)',
      ['more is a schema that nobody looks at here'],
    ],
  ])('says it of %s', async (_, statement, wrong) => {
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(statement)
      expect(await wrongIn(client)).toEqual(wrong)
    } finally {
      await client.query('ROLLBACK')
      client.release()
    }
  })
})
