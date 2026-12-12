import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const ALLOWED_WIKIS = new Set([
  'counterstrike',
  'leagueoflegends',
  'dota2',
  'valorant',
  'starcraft2',
  'starcraft',
  'warcraft',
  'pubg',
  'apexlegends',
  'overwatch',
  'fighters',
]);

const LP_UA = 'EsportsCardsImageProxy/1.0 (non-commercial fan card viewer; contact: local-dev)';

/**
 * 本地开发/预览同源 Liquipedia 头像按需缓存代理：
 * GET /api/lp-img?wiki=<wiki>&file=<FileName>
 * 1) 优先命中 .local-artifacts/img-cache/ 磁盘缓存（0ms 返回，绝不重复请求 Liquipedia）
 * 2) 未命中时，串行限频查询 MediaWiki imageinfo 缩略图 URL 并拉取写入磁盘缓存
 */
function lpImageProxyPlugin(): Plugin {
  const cacheDir = path.resolve(process.cwd(), '.local-artifacts', 'img-cache');
  const inFlight = new Map<string, Promise<{ buf: Buffer; mime: string } | null>>();
  let queueTail: Promise<void> = Promise.resolve();
  let lastApiAt = 0;

  const scheduleApiWait = async () => {
    const prev = queueTail;
    let release!: () => void;
    queueTail = new Promise<void>((r) => {
      release = r;
    });
    await prev;
    const wait = Math.max(0, lastApiAt + 1400 - Date.now());
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastApiAt = Date.now();
    release();
  };

  const resolveImage = async (wiki: string, file: string): Promise<{ buf: Buffer; mime: string } | null> => {
    const hash = crypto.createHash('sha1').update(`${wiki}::${file}`).digest('hex');
    await fs.mkdir(cacheDir, { recursive: true });

    for (const [ext, mime] of [
      ['jpg', 'image/jpeg'],
      ['png', 'image/png'],
      ['webp', 'image/webp'],
    ] as const) {
      const hitPath = path.join(cacheDir, `${hash}.${ext}`);
      try {
        const buf = await fs.readFile(hitPath);
        if (buf.length > 300) return { buf, mime };
      } catch {
        // cache miss
      }
    }

    const key = `${wiki}::${file}`;
    const existing = inFlight.get(key);
    if (existing) return existing;

    const job = (async () => {
      try {
        await scheduleApiWait();
        const apiUrl =
          `https://liquipedia.net/${wiki}/api.php?action=query&format=json&redirects=1` +
          `&prop=imageinfo&iiprop=url&iiurlwidth=460&titles=${encodeURIComponent(`File:${file}`)}`;
        const infoRes = await fetch(apiUrl, {
          headers: { 'User-Agent': LP_UA, 'Accept-Encoding': 'gzip' },
          signal: AbortSignal.timeout(12000),
        });
        if (!infoRes.ok) return null;
        const json = (await infoRes.json()) as {
          query?: { pages?: Record<string, { imageinfo?: { thumburl?: string; url?: string }[] }> };
        };
        const page = Object.values(json.query?.pages || {})[0];
        const imgUrl = page?.imageinfo?.[0]?.thumburl || page?.imageinfo?.[0]?.url;
        if (!imgUrl) return null;

        const imgRes = await fetch(imgUrl, {
          headers: { 'User-Agent': LP_UA },
          signal: AbortSignal.timeout(15000),
        });
        if (!imgRes.ok) return null;
        const buf = Buffer.from(await imgRes.arrayBuffer());
        if (buf.length < 300) return null;

        const ct = (imgRes.headers.get('content-type') || '').toLowerCase();
        const ext = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpg';
        const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
        await fs.writeFile(path.join(cacheDir, `${hash}.${ext}`), buf).catch(() => {});
        return { buf, mime };
      } catch {
        return null;
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, job);
    return job;
  };

  const attachMiddleware = (middlewares: Connect.Server) => {
    middlewares.use((req, res, next) => {
      if (!req.url || !req.url.startsWith('/api/lp-img')) {
        next();
        return;
      }
      const parsed = new URL(req.url, 'http://127.0.0.1');
      const wiki = (parsed.searchParams.get('wiki') || '').trim().toLowerCase();
      const file = (parsed.searchParams.get('file') || '').trim();
      if (!ALLOWED_WIKIS.has(wiki) || !file || file.length > 240) {
        res.statusCode = 400;
        res.end('Bad Request');
        return;
      }
      resolveImage(wiki, file)
        .then((hit) => {
          if (!hit) {
            res.statusCode = 404;
            res.end('Not Found');
            return;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', hit.mime);
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          res.end(hit.buf);
        })
        .catch(() => {
          res.statusCode = 502;
          res.end('Proxy Error');
        });
    });
  };

  return {
    name: 'lp-image-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), lpImageProxyPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5180,
  },
  preview: {
    host: '127.0.0.1',
    port: 4180,
  },
});
