import {
  CACHE_BAD,
  CACHE_ERROR,
  CACHE_MISS,
  CACHE_OK,
  fetchLpImage,
  validateLpRequest,
} from '../../shared/lp-proxy-core.js';

function textResponse(status, text, cacheControl) {
  return new Response(text, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': cacheControl,
    },
  });
}

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const params = validateLpRequest(url.searchParams.get('wiki'), url.searchParams.get('file'));
  if (!params) return textResponse(400, 'Bad Request', CACHE_BAD);

  // 优先命中 Cloudflare 边缘缓存，避免重复回源 Liquipedia
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const cacheKey = new Request(url.toString(), { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  let response;
  try {
    const result = await fetchLpImage(params.wiki, params.file);
    if (result.status !== 200 || !result.body) {
      response = textResponse(
        result.status,
        result.status === 404 ? 'Not Found' : 'Upstream Error',
        result.status === 404 ? CACHE_MISS : CACHE_ERROR,
      );
    } else {
      response = new Response(result.body, {
        status: 200,
        headers: {
          'Content-Type': result.contentType,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': CACHE_OK,
        },
      });
    }
  } catch {
    response = textResponse(502, 'Proxy Error', CACHE_ERROR);
  }

  // 成功与 404 都写入边缘缓存（404 缓存 1 天），上游临时错误不缓存
  if (cache && (response.status === 200 || response.status === 404)) {
    context.waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}
