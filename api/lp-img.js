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

const LP_UA = 'EsportsCardsImageProxy/1.0 (non-commercial fan card viewer; contact: vercel-edge)';

export default async function handler(req, res) {
  const wiki = String(req.query?.wiki || '').trim().toLowerCase();
  const file = String(req.query?.file || '').trim();
  if (!ALLOWED_WIKIS.has(wiki) || !file || file.length > 240) {
    res.status(400).send('Bad Request');
    return;
  }

  try {
    const apiUrl =
      `https://liquipedia.net/${wiki}/api.php?action=query&format=json&redirects=1` +
      `&prop=imageinfo&iiprop=url&iiurlwidth=460&titles=${encodeURIComponent(`File:${file}`)}`;
    const infoRes = await fetch(apiUrl, {
      headers: { 'User-Agent': LP_UA, 'Accept-Encoding': 'gzip' },
      signal: AbortSignal.timeout(12000),
    });
    if (!infoRes.ok) {
      res.status(404).send('Not Found');
      return;
    }
    const json = await infoRes.json();
    const page = Object.values(json.query?.pages || {})[0];
    const imgUrl = page?.imageinfo?.[0]?.thumburl || page?.imageinfo?.[0]?.url;
    if (!imgUrl) {
      res.status(404).send('Not Found');
      return;
    }

    const imgRes = await fetch(imgUrl, {
      headers: { 'User-Agent': LP_UA },
      signal: AbortSignal.timeout(15000),
    });
    if (!imgRes.ok) {
      res.status(404).send('Not Found');
      return;
    }
    const buf = Buffer.from(await imgRes.arrayBuffer());
    res.setHeader('Content-Type', imgRes.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, s-maxage=2592000, max-age=2592000, stale-while-revalidate=86400');
    res.status(200).send(buf);
  } catch {
    res.status(502).send('Proxy Error');
  }
}
