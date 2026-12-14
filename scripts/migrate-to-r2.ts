// One-time move of every image/video referenced by the sites from Vercel Blob to Cloudflare R2,
// then rewrites the links in BOTH databases (test and live). Safe to re-run.
//   npx tsx scripts/migrate-to-r2.ts --dry-run     preview only
//   npx tsx scripts/migrate-to-r2.ts               do it
// Reads: .env (test DB), .env.live (live DB), .env.r2 (R2 settings).
// The two big site videos are replaced by compressed MP4s found in the folder named by VIDEO_DIR.
import postgres from 'postgres';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { presignPut, publicUrlFor, r2Config } from '../lib/r2';

const DRY = process.argv.includes('--dry-run');
const read = (f: string) => dotenv.parse(fs.readFileSync(f));
const testEnv = read('.env');
const liveEnv = read('.env.live');
Object.assign(process.env, read('.env.r2'));
const cfg = r2Config();
if (!cfg) {
  console.error('Missing R2 settings in .env.r2');
  process.exit(1);
}

const BLOB_HOST = 'https://uv3f7xcgcz7bgub5.public.blob.vercel-storage.com/';
const VIDEO_DIR = process.env.VIDEO_DIR || '';
// Old uncompressed videos -> compressed local files that replace them
const VIDEO_REPLACEMENTS: { match: string; file: string; key: string }[] = [
  { match: 'LANDSCAPE%20WITH%20SIDE%20LOGO%20LOOP', file: 'landscape.mp4', key: 'videos/2026-12/landscape-loop.mp4' },
  { match: 'DIOR%20VLOG%20FINAL', file: 'dior.mp4', key: 'videos/2026-12/dior-vlog.mp4' },
];

async function putObject(key: string, body: Buffer, contentType: string) {
  const res = await fetch(presignPut(cfg!, key), {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
    body: new Uint8Array(body),
  });
  if (!res.ok) throw new Error(`R2 rejected ${key}: ${res.status} ${await res.text()}`);
}

(async () => {
  const dbs = {
    test: postgres(testEnv.DATABASE_URL, { ssl: 'require', connect_timeout: 60 }),
    live: postgres(liveEnv.DATABASE_URL, { ssl: 'require', connect_timeout: 60 }),
  };

  // 1. every Blob URL referenced anywhere
  const urls = new Set<string>();
  const re = new RegExp(BLOB_HOST.replace(/[.]/g, '\\.') + '[^"\\s\\\\]+', 'g');
  for (const [name, sql] of Object.entries(dbs)) {
    const a = await sql`SELECT image_url AS u FROM products WHERE image_url LIKE ${BLOB_HOST + '%'}`;
    const b = await sql`SELECT url AS u FROM product_images WHERE url LIKE ${BLOB_HOST + '%'}`;
    const [c] = await sql`SELECT value FROM store_settings WHERE key = 'site_config'`;
    [...a, ...b].forEach((r) => urls.add(r.u));
    (c?.value.match(re) ?? []).forEach((u: string) => urls.add(u));
    console.log(`${name}: ${a.length} product photos, ${b.length} gallery photos referenced`);
  }
  console.log(`${urls.size} distinct files to move${DRY ? ' (dry run)' : ''}\n`);

  // 2. copy each file to R2 and remember old -> new
  const map = new Map<string, string>();
  const queue = [...urls];
  let done = 0;
  let failed = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const old = queue.shift()!;
        const video = VIDEO_REPLACEMENTS.find((v) => old.includes(v.match));
        try {
          if (video) {
            const file = path.join(VIDEO_DIR, video.file);
            if (!DRY) await putObject(video.key, fs.readFileSync(file), 'video/mp4');
            map.set(old, publicUrlFor(cfg, video.key));
          } else {
            const key = 'legacy/' + decodeURIComponent(old.slice(BLOB_HOST.length));
            if (!DRY) {
              const res = await fetch(old);
              if (!res.ok) throw new Error(`download ${res.status}`);
              await putObject(key, Buffer.from(await res.arrayBuffer()), res.headers.get('content-type') || 'application/octet-stream');
            }
            map.set(old, publicUrlFor(cfg, key));
          }
          done++;
        } catch (e) {
          failed++;
          console.error('FAILED', old.slice(-60), (e as Error).message);
        }
        if ((done + failed) % 50 === 0) console.log(`  ${done + failed}/${urls.size}`);
      }
    })
  );
  console.log(`\ncopied ${done}, failed ${failed}`);
  if (DRY || failed > 0) {
    if (failed) console.log('Not rewriting links because some files failed — fix and re-run.');
    for (const s of Object.values(dbs)) await s.end();
    return;
  }

  // 3. rewrite the links in both databases
  for (const [name, sql] of Object.entries(dbs)) {
    let n = 0;
    for (const [old, neu] of map) {
      n += (await sql`UPDATE products SET image_url = ${neu} WHERE image_url = ${old} RETURNING 1`).length;
      n += (await sql`UPDATE product_images SET url = ${neu} WHERE url = ${old} RETURNING 1`).length;
    }
    const [c] = await sql`SELECT value FROM store_settings WHERE key = 'site_config'`;
    if (c) {
      let value: string = c.value;
      for (const [old, neu] of map) value = value.split(old).join(neu);
      await sql`UPDATE store_settings SET value = ${value}, updated_at = now() WHERE key = 'site_config'`;
    }
    console.log(`${name}: ${n} product/gallery links + site settings updated`);
    await sql.end();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
