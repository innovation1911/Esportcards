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

const LP_UA = 'EsportsCardsImageProxy/1.0 (non-commercial fan card viewer; contact: cf-pages)';

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const wiki = (url.searchParams.get('wiki') || '').trim().toLowerCase();
  const file = (url.searchParams.get('file') || '').trim();
  if (!ALLOWED_WIKIS.has(wiki) || !file || file.length > 240) {
    return new Response('Bad Request', { status: 400 });
  }

  // 优先命中 Cloudflare 边缘缓存，避免重复回源 Liquipedia
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  try {
    const apiUrl =
      `https://liquipedia.net/${wiki}/api.php?action=query&format=json&redirects=1` +
      `&prop=imageinfo&iiprop=url&iiurlwidth=460&titles=${encodeURIComponent(`File:${file}`)}`;
    const infoRes = await fetch(apiUrl, {
      headers: { 'User-Agent': LP_UA, 'Accept-Encoding': 'gzip' },
      signal: AbortSignal.timeout(12000),
    });
    if (!infoRes.ok) return new Response('Not Found', { status: 404 });
    const json = await infoRes.json();
    const page = Object.values(json.query?.pages || {})[0];
    const imgUrl = page?.imageinfo?.[0]?.thumburl || page?.imageinfo?.[0]?.url;
    if (!imgUrl) return new Response('Not Found', { status: 404 });

    const imgRes = await fetch(imgUrl, {
      headers: { 'User-Agent': LP_UA },
      signal: AbortSignal.timeout(15000),
    });
    if (!imgRes.ok) return new Response('Not Found', { status: 404 });
    const response = new Response(imgRes.body, {
      status: 200,
      headers: {
        'Content-Type': imgRes.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, s-maxage=2592000, max-age=2592000, immutable',
      },
    });
    if (cache) {
      context.waitUntil(cache.put(cacheKey, response.clone()));
    }
    return response;
  } catch {
    return new Response('Proxy Error', { status: 502 });
  }
}
