import {
  CACHE_BAD,
  CACHE_ERROR,
  CACHE_MISS,
  CACHE_OK,
  fetchLpImage,
  validateLpRequest,
} from '../shared/lp-proxy-core.js';

function sendText(res, status, text, cacheControl) {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', cacheControl);
  res.status(status).send(text);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    sendText(res, 405, 'Method Not Allowed', 'no-store');
    return;
  }

  const params = validateLpRequest(req.query?.wiki, req.query?.file);
  if (!params) {
    sendText(res, 400, 'Bad Request', CACHE_BAD);
    return;
  }

  try {
    const result = await fetchLpImage(params.wiki, params.file);
    if (result.status !== 200 || !result.body) {
      sendText(
        res,
        result.status,
        result.status === 404 ? 'Not Found' : 'Upstream Error',
        result.status === 404 ? CACHE_MISS : CACHE_ERROR,
      );
      return;
    }
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', CACHE_OK);
    res.status(200).send(Buffer.from(result.body));
  } catch {
    sendText(res, 502, 'Proxy Error', CACHE_ERROR);
  }
}
