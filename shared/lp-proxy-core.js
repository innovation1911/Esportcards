/**
 * Liquipedia 头像代理公共逻辑（Vercel /api/lp-img 与 Cloudflare functions/api/lp-img 共用）
 *
 * 防滥用措施：
 * 1) wiki 必须在白名单内，文件名必须是卡库中真实存在的头像（LP_ALLOWLIST）
 * 2) 回源图片地址必须是 https://liquipedia.net 域名
 * 3) 返回内容必须是 image/*，且不超过 MAX_IMAGE_BYTES
 * 4) 失败结果也在 CDN 边缘缓存，避免同一错误请求反复回源
 * 5) User-Agent 按 Liquipedia API 条款附带项目联系方式
 */
import { LP_ALLOWLIST } from './lp-allowlist.js';

export const ALLOWED_WIKIS = new Set([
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

export const LP_UA =
  'EsportsCardsImageProxy/1.1 (non-commercial fan project; +https://github.com/innovation1911/Esportcards)';

export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export const CACHE_OK = 'public, max-age=2592000, s-maxage=2592000, stale-while-revalidate=86400';
export const CACHE_MISS = 'public, max-age=3600, s-maxage=86400';
export const CACHE_BAD = 'public, max-age=86400, s-maxage=604800';
export const CACHE_ERROR = 'public, max-age=60, s-maxage=300';

/** 必须与 scripts/build_lp_allowlist.mjs 中的实现保持一致 */
export function normalizeLpKey(wiki, file) {
  return `${String(wiki).trim().toLowerCase()}|${String(file).replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()}`;
}

/** 校验请求参数；不通过时返回 null（直接 400，不回源） */
export function validateLpRequest(rawWiki, rawFile) {
  const wiki = String(rawWiki || '').trim().toLowerCase();
  const file = String(rawFile || '').trim();
  if (!ALLOWED_WIKIS.has(wiki) || !file || file.length > 240) return null;
  if (!LP_ALLOWLIST.has(normalizeLpKey(wiki, file))) return null;
  return { wiki, file };
}

function isLiquipediaUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && u.hostname === 'liquipedia.net';
  } catch {
    return false;
  }
}

/**
 * 回源 Liquipedia 获取头像。
 * 成功返回 { status: 200, body: ArrayBuffer, contentType }，否则返回 { status, body: null }
 */
export async function fetchLpImage(wiki, file) {
  const apiUrl =
    `https://liquipedia.net/${wiki}/api.php?action=query&format=json&redirects=1` +
    `&prop=imageinfo&iiprop=url&iiurlwidth=460&titles=${encodeURIComponent(`File:${file}`)}`;

  const infoRes = await fetch(apiUrl, {
    headers: { 'User-Agent': LP_UA, 'Accept-Encoding': 'gzip' },
    signal: AbortSignal.timeout(12000),
  });
  if (infoRes.status === 429 || infoRes.status >= 500) return { status: 502, body: null };
  if (!infoRes.ok) return { status: 404, body: null };

  const json = await infoRes.json();
  const page = Object.values(json?.query?.pages || {})[0];
  const imgUrl = page?.imageinfo?.[0]?.thumburl || page?.imageinfo?.[0]?.url;
  if (!imgUrl || !isLiquipediaUrl(imgUrl)) return { status: 404, body: null };

  const imgRes = await fetch(imgUrl, {
    headers: { 'User-Agent': LP_UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!imgRes.ok) return { status: imgRes.status >= 500 ? 502 : 404, body: null };

  const contentType = (imgRes.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
  if (!/^image\/(jpeg|png|webp|gif)$/.test(contentType)) return { status: 404, body: null };

  const declared = Number(imgRes.headers.get('content-length') || 0);
  if (declared > MAX_IMAGE_BYTES) return { status: 404, body: null };

  const body = await imgRes.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > MAX_IMAGE_BYTES) return { status: 404, body: null };

  return { status: 200, body, contentType };
}
