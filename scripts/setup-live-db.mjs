// One-time go-live helper: builds the empty production schema in a NEW Neon database and
// copies over only what the live site starts with — admin + staff accounts, brands, item types,
// payment methods, site settings and the product catalog. No customers, orders, appointments,
// notifications or test data.
//
//   1. Create a new Neon project/database for live and put its connection string in
//      .env.live as:   DATABASE_URL=postgres://...
//   2. node scripts/setup-live-db.mjs            (add --dry-run to only preview)
//
// The source database is read from DATABASE_URL in .env (the current test database). It is never modified.
import postgres from 'postgres';
import dotenv from 'dotenv';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const dryRun = process.argv.includes('--dry-run');
const src = dotenv.parse(fs.readFileSync('.env'));
if (!fs.existsSync('.env.live')) { console.error('Missing .env.live with the new database URL (DATABASE_URL=...)'); process.exit(1); }
const dst = dotenv.parse(fs.readFileSync('.env.live'));
const SOURCE_URL = src.DATABASE_URL;
const TARGET_URL = dst.DATABASE_URL;
if (!SOURCE_URL || !TARGET_URL) { console.error('DATABASE_URL missing in .env or .env.live'); process.exit(1); }
if (SOURCE_URL === TARGET_URL) { console.error('Refusing: the live database URL is the same as the test database.'); process.exit(1); }

const ssl = (u) => (u.includes('localhost') ? false : 'require');
const from = postgres(SOURCE_URL, { ssl: ssl(SOURCE_URL), connect_timeout: 60 });
const to = postgres(TARGET_URL, { ssl: ssl(TARGET_URL), connect_timeout: 60, max: 1 });

// table, WHERE clause on the source, extra column overrides
const COPY = [
  ['users', "role IN ('ADMIN', 'SHIPPER')"],
  ['categories'],
  ['item_types'],
  ['payment_methods'],
  ['store_settings', "key = 'site_config'"],
  ['products'],
  ['product_images'],
];

try {
  console.log(`Source: ${new URL(SOURCE_URL).host}\nTarget: ${new URL(TARGET_URL).host}${dryRun ? '\n(dry run — nothing will be written)' : ''}\n`);

  if (!dryRun) {
    console.log('Creating tables in the live database…');
    const push = spawnSync('npx', ['drizzle-kit', 'push', '--force'], { env: { ...process.env, DATABASE_URL: TARGET_URL }, stdio: 'inherit' });
    if (push.status !== 0) throw new Error('drizzle-kit push failed');
    const [{ users }] = await to`SELECT count(*)::int AS users FROM users`;
    if (users > 0) throw new Error(`The live database already has ${users} users — refusing to copy into a non-empty database.`);
  }

  for (const [table, where] of COPY) {
    const rows = await from.unsafe(`SELECT * FROM ${table}${where ? ` WHERE ${where}` : ''}`);
    console.log(`${table}: ${rows.length} rows`);
    if (dryRun || rows.length === 0) continue;
    for (let i = 0; i < rows.length; i += 200) await to`INSERT INTO ${to(table)} ${to(rows.slice(i, i + 200))}`;
  }

  if (!dryRun) {
    await to`CREATE SEQUENCE IF NOT EXISTS product_sku_seq START 1`;
    const [{ n }] = await to`SELECT coalesce(max(substring(sku from 4)::int), 0) AS n FROM products WHERE sku ~ '^HG-[0-9]+$'`;
    await to`SELECT setval('product_sku_seq', ${Math.max(n, 1)}, ${n > 0})`;
    console.log(`\nDone. Next product SKU will be HG-${String(n + 1).padStart(6, '0')}.`);
  }
} catch (e) {
  console.error('\nFAILED:', e.message);
  process.exitCode = 1;
} finally {
  await from.end();
  await to.end();
}
