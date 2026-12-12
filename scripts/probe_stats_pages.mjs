/**
 * 探测各项目选手页面 prop=categories 以及 Liquipedia 奖金/赛事汇总页名称
 */
const UA = 'EsportsCardsPipelineProbe/0.2 (non-commercial fan card collector; contact: local-dev)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiGet(wiki, params) {
  const qs = new URLSearchParams({ format: 'json', ...params }).toString();
  const res = await fetch(`https://liquipedia.net/${wiki}/api.php?${qs}`, {
    headers: { 'User-Agent': UA, 'Accept-Encoding': 'gzip' },
    signal: AbortSignal.timeout(15000),
  });
  return res.json();
}

async function main() {
  const samples = [
    ['counterstrike', 'ZywOo|NiKo|Jee'],
    ['leagueoflegends', 'Faker|Chovy|Breathe'],
    ['dota2', 'Yatoro|Ame|Lou'],
    ['valorant', 'Aspas|ZmjjKK|Life'],
    ['starcraft2', 'Serral|Maru'],
  ];

  for (const [wiki, titles] of samples) {
    const q = await apiGet(wiki, {
      action: 'query',
      redirects: '1',
      prop: 'categories|info',
      cllimit: 'max',
      titles,
    });
    console.log(`\n=== [${wiki}] categories & length ===`);
    for (const p of Object.values(q.query?.pages || {})) {
      const cats = (p.categories || []).map((c) => c.title.replace(/^Category:/, ''));
      console.log(`  ${p.title} (len=${p.length}):`, cats.slice(0, 14));
    }
    await sleep(2200);

    // 搜索该 wiki 上奖金榜 / 顶级赛事统计页
    const s = await apiGet(wiki, {
      action: 'opensearch',
      search: 'Portal:Statistics',
      limit: '6',
    });
    const s2 = await apiGet(wiki, {
      action: 'opensearch',
      search: 'S-Tier Tournaments',
      limit: '5',
    });
    console.log(`  Portal:Statistics =>`, s[1]);
    console.log(`  S-Tier =>`, s2[1]);
    await sleep(2200);
  }
}

main().catch(console.error);
