/**
 * EsportsCards Phase 2 合规离线全量采集器（支持全量缓存与断点续传）
 *
 * 严格遵守 Liquipedia API Terms of Use:
 * - 仅调用官方 MediaWiki API (api.php)，绝不抓取普通 HTML 页面
 * - 自定义 User-Agent + Accept-Encoding: gzip
 * - 普通 action=query 间隔 >= 2.3s；action=parse 间隔 >= 31s
 * - 所有结果持久化缓存在 .local-artifacts/lp-cache/<wiki>/，中断后重启自动续传，不发重复请求
 *
 * 用法：node scripts/fetch_liquipedia_corpus.mjs [--only=counterstrike,leagueoflegends] [--skip-earnings]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WIKI_SOURCES } from './pipeline_config.mjs';
import { CURATED_OVERRIDES } from './pipeline_overrides.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_ROOT = path.join(ROOT, '.local-artifacts', 'lp-cache');

const USER_AGENT = 'EsportsCardsDataPipeline/1.0 (non-commercial fan collection project; contact: local-dev)';
const QUERY_DELAY_MS = 2350;
const PARSE_DELAY_MS = 31500;
const BATCH_SIZE = 50;

let lastQueryAt = 0;
let lastParseAt = 0;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function rateLimit(isParse) {
  const now = Date.now();
  if (isParse) {
    const wait = Math.max(0, lastParseAt + PARSE_DELAY_MS - now);
    if (wait > 0) await sleep(wait);
    lastParseAt = Date.now();
    lastQueryAt = Math.max(lastQueryAt, lastParseAt);
  } else {
    const wait = Math.max(0, lastQueryAt + QUERY_DELAY_MS - now);
    if (wait > 0) await sleep(wait);
    lastQueryAt = Date.now();
  }
}

async function apiRequest(wiki, params, { isParse = false, retries = 3 } = {}) {
  const qs = new URLSearchParams({ format: 'json', ...params }).toString();
  const url = `https://liquipedia.net/${wiki}/api.php?${qs}`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    await rateLimit(isParse);
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          'Accept-Encoding': 'gzip',
        },
        signal: AbortSignal.timeout(22000),
      });
      if (res.status === 429 || res.status >= 500) {
        const backoff = isParse ? 35000 : 5000 * attempt;
        console.warn(`[${wiki}] HTTP ${res.status} (attempt ${attempt}/${retries}), backing off ${backoff}ms...`);
        await sleep(backoff);
        continue;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err) {
      if (attempt === retries) throw err;
      const backoff = 3500 * attempt;
      console.warn(`[${wiki}] Request error (${attempt}/${retries}): ${err.message}, retrying in ${backoff}ms...`);
      await sleep(backoff);
    }
  }
  throw new Error(`Exhausted retries for ${wiki}`);
}

async function readJsonSafe(filePath) {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeJson(filePath, data, compact = false) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, compact ? JSON.stringify(data) : JSON.stringify(data, null, 2), 'utf8');
}

/** Step 1: 极速枚举全站指定分类（Category:Players / Category:Retired_Players）的标题与字节长度 */
async function fetchCategoryByName(src, categoryTitle, cacheFilename) {
  const cachePath = path.join(CACHE_ROOT, src.wiki, cacheFilename);
  const existing = await readJsonSafe(cachePath);
  if (existing && Array.isArray(existing.pages) && existing.complete) {
    console.log(`[${src.wiki}] 复用缓存 ${categoryTitle}：${existing.pages.length} 人`);
    return existing.pages;
  }

  const pagesMap = new Map();
  if (existing && Array.isArray(existing.pages)) {
    for (const p of existing.pages) pagesMap.set(p.title, p);
  }

  let gcmcontinue = existing?.gcmcontinue || undefined;
  let round = 0;

  while (true) {
    round += 1;
    const params = {
      action: 'query',
      generator: 'categorymembers',
      gcmtitle: categoryTitle,
      gcmnamespace: '0',
      gcmlimit: '500',
      prop: 'info',
    };
    if (gcmcontinue) params.gcmcontinue = gcmcontinue;

    const json = await apiRequest(src.wiki, params);
    const pages = Object.values(json.query?.pages || {});
    for (const p of pages) {
      if (!p || !p.title || p.title.includes('/') || p.title.includes(':')) continue;
      pagesMap.set(p.title, {
        pageid: p.pageid,
        title: p.title,
        length: p.length || 0,
      });
    }

    gcmcontinue = json.continue?.gcmcontinue;
    const list = [...pagesMap.values()];
    await writeJson(
      cachePath,
      {
        wiki: src.wiki,
        category: categoryTitle,
        complete: !gcmcontinue,
        gcmcontinue: gcmcontinue || null,
        pages: list,
      },
      true,
    );

    if (round === 1 || !gcmcontinue || round % 3 === 0) {
      console.log(`[${src.wiki}] ${categoryTitle} 第 ${round} 页：累计 ${list.length} 人${gcmcontinue ? '…' : ' (完成)'}`);
    }
    if (!gcmcontinue) break;
  }

  return [...pagesMap.values()];
}

async function fetchCategoryPages(src) {
  const activePages = await fetchCategoryByName(src, 'Category:Players', 'category_pages.json');
  const retiredPages = await fetchCategoryByName(src, 'Category:Retired_Players', 'retired_pages.json');
  const merged = new Map();
  for (const p of activePages) merged.set(p.title, p);
  for (const p of retiredPages) {
    if (!merged.has(p.title)) merged.set(p.title, p);
  }
  return [...merged.values()];
}

/** Step 2: 抓取各项目奖金与奖牌榜（每 wiki 仅 1 次 action=parse，永久缓存） */
async function fetchEarningsTop(src) {
  const cachePath = path.join(CACHE_ROOT, src.wiki, 'earnings_top.json');
  const existing = await readJsonSafe(cachePath);
  if (existing && Array.isArray(existing.rows)) {
    console.log(`[${src.wiki}] 复用缓存奖金榜：${existing.rows.length} 条`);
    return existing.rows;
  }
  if (!src.earningsPage) {
    await writeJson(cachePath, { wiki: src.wiki, rows: [] });
    return [];
  }

  console.log(`[${src.wiki}] 正在拉取奖金榜 ${src.earningsPage} (action=parse, 遵守 31s 限频)...`);
  try {
    const json = await apiRequest(
      src.wiki,
      {
        action: 'parse',
        page: src.earningsPage,
        prop: 'text',
      },
      { isParse: true },
    );
    const html = json.parse?.text?.['*'] || '';
    const trList = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    const rows = [];

    for (const tr of trList) {
      // 提取带美元奖金的行
      const moneyMatch = tr.match(/\$([0-9,]+(?:\.[0-9]+)?)/);
      if (!moneyMatch) continue;
      const earningsUsd = Math.round(Number(moneyMatch[1].replace(/,/g, '')));
      if (!Number.isFinite(earningsUsd) || earningsUsd <= 0) continue;

      // 提取选手词条 href="/<wiki>/<Slug>"
      const linkRx = new RegExp(`href="/${src.wiki}/([^"#?]+)"[^>]*>([^<]+)<`, 'gi');
      let slug = '';
      let displayName = '';
      let m;
      while ((m = linkRx.exec(tr)) !== null) {
        const candidateSlug = decodeURIComponent(m[1]);
        const text = m[2].trim();
        if (!text || candidateSlug.includes(':') || candidateSlug.startsWith('Category')) continue;
        // 跳过纯战队链接（往往带有图片或较短前导单元格），通常选手名紧随排名与国旗之后
        slug = candidateSlug;
        displayName = text;
        break;
      }
      if (!slug) continue;

      // 提取单元格中的金/银/铜牌数字（若存在）
      const tdMatches = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((x) =>
        x[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      );
      const numericCells = tdMatches.filter((t) => /^\d+$/.test(t)).map(Number);
      // 第一列通常是 rank，后面连续的 3 个纯数字列通常是 Gold / Silver / Bronze
      let gold = 0;
      let silver = 0;
      let bronze = 0;
      if (numericCells.length >= 4) {
        gold = numericCells[1] || 0;
        silver = numericCells[2] || 0;
        bronze = numericCells[3] || 0;
      } else if (numericCells.length === 3) {
        gold = numericCells[0] || 0;
        silver = numericCells[1] || 0;
        bronze = numericCells[2] || 0;
      }

      rows.push({
        rank: rows.length + 1,
        slug,
        displayName,
        earningsUsd,
        gold,
        silver,
        bronze,
      });
    }

    await writeJson(cachePath, { wiki: src.wiki, page: src.earningsPage, rows });
    console.log(`[${src.wiki}] 奖金榜解析完成：${rows.length} 位高奖金选手`);
    return rows;
  } catch (err) {
    console.warn(`[${src.wiki}] 奖金榜获取失败（跳过，不影响全量构建）: ${err.message}`);
    await writeJson(cachePath, { wiki: src.wiki, error: err.message, rows: [] });
    return [];
  }
}

/** Step 3: 50 人/批拉取精选选手的顶部 Infobox（rvsection=0）与分类标签（断点续传） */
async function fetchPlayersDetail(src, targetTitles) {
  const cachePath = path.join(CACHE_ROOT, src.wiki, 'players_raw.json');
  const existing = (await readJsonSafe(cachePath)) || { wiki: src.wiki, players: {} };
  const playersObj = existing.players || {};

  const todo = targetTitles.filter((t) => !(t in playersObj));
  if (todo.length === 0) {
    console.log(`[${src.wiki}] 复用缓存详情：已全部完成 (${Object.keys(playersObj).length} 人)`);
    return playersObj;
  }

  console.log(`[${src.wiki}] 开始批量抓取 ${todo.length} 位选手详情 (已缓存 ${Object.keys(playersObj).length} 位, 50人/批)...`);
  const totalBatches = Math.ceil(todo.length / BATCH_SIZE);

  for (let b = 0; b < totalBatches; b++) {
    const chunk = todo.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
    try {
      const json = await apiRequest(src.wiki, {
        action: 'query',
        redirects: '1',
        prop: 'revisions|categories|info',
        rvprop: 'content',
        rvslots: 'main',
        rvsection: '0',
        cllimit: 'max',
        titles: chunk.join('|'),
      });

      const q = json.query || {};
      const normMap = new Map((q.normalized || []).map((x) => [x.from, x.to]));
      const redirMap = new Map((q.redirects || []).map((x) => [x.from, x.to]));
      const byTitle = new Map();
      for (const page of Object.values(q.pages || {})) {
        if (page?.title) byTitle.set(page.title, page);
      }

      for (const reqTitle of chunk) {
        let cur = reqTitle;
        if (normMap.has(cur)) cur = normMap.get(cur);
        if (redirMap.has(cur)) cur = redirMap.get(cur);
        const page = byTitle.get(cur) || byTitle.get(cur.replace(/_/g, ' '));
        if (!page || 'missing' in page) {
          playersObj[reqTitle] = { missing: true };
          continue;
        }
        const wikitext = page.revisions?.[0]?.slots?.main?.['*'] || '';
        const categories = (page.categories || []).map((c) => c.title.replace(/^Category:/, ''));
        playersObj[reqTitle] = {
          pageid: page.pageid,
          title: page.title,
          length: page.length || 0,
          categories,
          section0: wikitext,
        };
      }

      // 每 4 批及末批增量紧凑写盘，兼顾断点续传与高吞吐磁盘 I/O
      if ((b + 1) % 4 === 0 || b === totalBatches - 1) {
        await writeJson(cachePath, { wiki: src.wiki, players: playersObj }, true);
        console.log(
          `[${src.wiki}] 进度 ${b + 1}/${totalBatches} 批 · 已缓存 ${Object.keys(playersObj).length}/${targetTitles.length}`,
        );
      }
    } catch (err) {
      console.warn(`[${src.wiki}] 第 ${b + 1} 批失败: ${err.message}（已保存进度，继续下一批）`);
    }
  }

  return playersObj;
}

async function main() {
  const args = process.argv.slice(2);
  const onlyArg = args.find((a) => a.startsWith('--only='));
  const onlySet = onlyArg ? new Set(onlyArg.slice(7).split(',').map((s) => s.trim())) : null;
  const skipEarnings = args.includes('--skip-earnings');

  await fs.mkdir(CACHE_ROOT, { recursive: true });
  const sources = onlySet ? WIKI_SOURCES.filter((s) => onlySet.has(s.wiki)) : WIKI_SOURCES;

  console.log(`=== EsportsCards Phase 2 全量合规采集启动 (${sources.length} 个 Liquipedia Wiki) ===`);

  for (const src of sources) {
    console.log(`\n>>> [${src.wiki}] (${src.game.toUpperCase()} / ${src.tier}) <<<`);
    const allCatPages = await fetchCategoryPages(src);
    const earningsRows = skipEarnings ? [] : await fetchEarningsTop(src);

    // 组合精选名单：优先并入人工校准表 + 奖金榜 Top 100 + 按词条详尽度 length 降序补齐至 fetchLimit
    const chosen = new Set();
    for (const ov of CURATED_OVERRIDES) {
      if (ov.wiki === src.wiki) chosen.add(ov.slug.replace(/_/g, ' '));
    }
    for (const row of earningsRows) {
      chosen.add(row.slug.replace(/_/g, ' '));
    }

    const sortedByLen = [...allCatPages].sort((a, b) => (b.length || 0) - (a.length || 0));
    for (const p of sortedByLen) {
      if (chosen.size >= src.fetchLimit) break;
      chosen.add(p.title);
    }

    const targetTitles = [...chosen];
    await fetchPlayersDetail(src, targetTitles);
  }

  console.log('\n=== 全量采集完毕！接下来运行 node scripts/build_full_roster.mjs 生成清洗分片与统计报告 ===');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
