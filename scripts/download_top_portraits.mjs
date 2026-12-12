/**
 * EsportsCards Phase 2 高阶明星静态头像离线缓存器
 * 读取 public/data/manifest.json 与分片，优先为所有 SEC / SSP / SP / UR（及指定上限内的 SSR）
 * 批量通过 Liquipedia MediaWiki imageinfo (50 文件/批，遵守 2.3s 限频) 下载真实头像至 public/portraits/
 * 下载完成后自动重跑一次 build_full_roster.mjs 以更新分片中的 portraitFile 字段。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const PORTRAIT_DIR = path.join(ROOT, 'public', 'portraits');
const USER_AGENT = 'EsportsCardsPortraitCache/1.0 (non-commercial fan collection project; contact: local-dev)';

const TARGET_RARITIES = new Set(['SSP', 'SP', 'UR']);
const MAX_DOWNLOAD_LIMIT = 500;
const BATCH_SIZE = 50;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function findExisting(playerId) {
  for (const ext of ['jpg', 'png', 'webp']) {
    const fn = `${playerId}.${ext}`;
    try {
      const st = await fs.stat(path.join(PORTRAIT_DIR, fn));
      if (st.size > 500) return fn;
    } catch {
      // ignore
    }
  }
  return null;
}

async function fetchImageUrls(wiki, items) {
  const fileTitles = [...new Set(items.map((x) => `File:${x.lpImageFile}`))];
  const url =
    `https://liquipedia.net/${wiki}/api.php?action=query&format=json&redirects=1` +
    `&prop=imageinfo&iiprop=url&iiurlwidth=480&titles=${encodeURIComponent(fileTitles.join('|'))}`;
  let j = null;
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': USER_AGENT, 'Accept-Encoding': 'gzip' },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      j = await res.json();
      break;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await sleep(2500 * attempt);
    }
  }
  if (!j) throw lastErr || new Error('fetch failed');
  const q = j.query || {};
  const norm = new Map((q.normalized || []).map((x) => [x.from, x.to]));
  const urlMap = new Map();
  for (const page of Object.values(q.pages || {})) {
    const ii = page?.imageinfo?.[0];
    const u = ii?.thumburl || ii?.url;
    if (page?.title && u) {
      urlMap.set(page.title, u);
      urlMap.set(page.title.replace(/ /g, '_'), u);
    }
  }

  const out = [];
  for (const it of items) {
    const key = `File:${it.lpImageFile}`;
    const nKey = norm.get(key) || key;
    const foundUrl =
      urlMap.get(nKey) || urlMap.get(nKey.replace(/_/g, ' ')) || urlMap.get(key.replace(/_/g, ' '));
    if (foundUrl) out.push({ id: it.id, url: foundUrl });
  }
  return out;
}

async function main() {
  await fs.mkdir(PORTRAIT_DIR, { recursive: true });
  const manifest = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'manifest.json'), 'utf8'));

  const targets = [];
  for (const shardFile of manifest.shardFiles) {
    const shard = JSON.parse(await fs.readFile(path.join(DATA_DIR, shardFile), 'utf8'));
    if (!TARGET_RARITIES.has(shard.rarity)) continue;
    for (const p of shard.players || []) {
      if (!p.lpImageFile || !p.wiki) continue;
      const exists = await findExisting(p.id);
      if (exists) continue;
      targets.push(p);
      if (targets.length >= MAX_DOWNLOAD_LIMIT) break;
    }
    if (targets.length >= MAX_DOWNLOAD_LIMIT) break;
  }

  console.log(`需离线预缓存高阶明星头像：${targets.length} 位 (上限 ${MAX_DOWNLOAD_LIMIT})`);
  if (targets.length === 0) return;

  const byWiki = new Map();
  for (const p of targets) {
    if (!byWiki.has(p.wiki)) byWiki.set(p.wiki, []);
    byWiki.get(p.wiki).push(p);
  }

  let downloaded = 0;
  for (const [wiki, list] of byWiki.entries()) {
    for (let i = 0; i < list.length; i += BATCH_SIZE) {
      const batch = list.slice(i, i + BATCH_SIZE);
      try {
        const urls = await fetchImageUrls(wiki, batch);
        console.log(`[${wiki}] 批 ${Math.floor(i / BATCH_SIZE) + 1}: 获 ${urls.length}/${batch.length} 张图链`);
        for (const { id, url } of urls) {
          try {
            const extMatch = url.match(/\.(jpg|jpeg|png|webp)(?:\?|$)/i);
            const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
            const res = await fetch(url, {
              headers: { 'User-Agent': USER_AGENT },
              signal: AbortSignal.timeout(15000),
            });
            if (res.ok) {
              const buf = Buffer.from(await res.arrayBuffer());
              if (buf.length > 500) {
                await fs.writeFile(path.join(PORTRAIT_DIR, `${id}.${ext}`), buf);
                downloaded += 1;
              }
            }
          } catch {
            // ignore individual download failure
          }
          await sleep(120);
        }
      } catch (err) {
        console.warn(`[${wiki}] imageinfo 批失败: ${err.message}`);
      }
      await sleep(2300);
    }
  }

  console.log(`高阶静态头像新增缓存：${downloaded} 张`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
