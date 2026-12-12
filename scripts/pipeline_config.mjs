/**
 * EsportsCards Phase 2 全量数据管线配置：
 * - 10 大 PC 电竞项目（11 个 Liquipedia 子站）收录目标与配额
 * - 国家/地区名 -> ISO 2 位代码 & 中文名完整映射表
 * - 跨项目赛场职责归一化映射（sniper 狙击 / carry 突破主攻 / support 辅助指挥 / solo 单人对抗）
 * - 顶级豪门俱乐部标准名、缩写与主色映射表
 */

export const WIKI_SOURCES = [
  // T0 核心四大件（方案 A 扩容：目标净收录 ~11,500 ~ 12,400 人，含二三线/青训/半职业与退役名宿）
  {
    wiki: 'counterstrike',
    game: 'cs2',
    tier: 'T0',
    fetchLimit: 4000,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  {
    wiki: 'leagueoflegends',
    game: 'lol',
    tier: 'T0',
    fetchLimit: 4200,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  {
    wiki: 'dota2',
    game: 'dota2',
    tier: 'T0',
    fetchLimit: 3000,
    earningsPage: 'Portal:Statistics',
  },
  {
    wiki: 'valorant',
    game: 'valorant',
    tier: 'T0',
    fetchLimit: 3500,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  // T1 生态与经典拓展（方案 A 扩容：目标净收录 ~5,200 ~ 5,950 人）
  {
    wiki: 'starcraft2',
    game: 'sc',
    tier: 'T1',
    fetchLimit: 1200,
    earningsPage: 'Portal:Statistics',
  },
  {
    wiki: 'starcraft',
    game: 'sc',
    tier: 'T1',
    fetchLimit: 650,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  {
    wiki: 'warcraft',
    game: 'wc3',
    tier: 'T1',
    fetchLimit: 950,
    earningsPage: 'Portal:Statistics',
  },
  {
    wiki: 'pubg',
    game: 'pubg',
    tier: 'T1',
    fetchLimit: 1050,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  {
    wiki: 'apexlegends',
    game: 'apex',
    tier: 'T1',
    fetchLimit: 1300,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  {
    wiki: 'overwatch',
    game: 'ow',
    tier: 'T1',
    fetchLimit: 1600,
    earningsPage: 'Portal:Statistics/Player_earnings',
  },
  {
    wiki: 'fighters',
    game: 'fgc',
    tier: 'T1',
    fetchLimit: 1400,
    earningsPage: null,
  },
];

/** 英文国家名/常见别名 -> [ISO-2, 中文名] */
export const COUNTRY_LOOKUP = {
  china: ['CN', '中国'],
  'people\'s republic of china': ['CN', '中国'],
  cn: ['CN', '中国'],
  'hong kong': ['HK', '中国香港'],
  hk: ['HK', '中国香港'],
  macau: ['MO', '中国澳门'],
  macao: ['MO', '中国澳门'],
  mo: ['MO', '中国澳门'],
  taiwan: ['TW', '中国台湾'],
  'chinese taipei': ['TW', '中国台湾'],
  tw: ['TW', '中国台湾'],
  'south korea': ['KR', '韩国'],
  korea: ['KR', '韩国'],
  kr: ['KR', '韩国'],
  russia: ['RU', '俄罗斯'],
  'russian federation': ['RU', '俄罗斯'],
  ru: ['RU', '俄罗斯'],
  ukraine: ['UA', '乌克兰'],
  ua: ['UA', '乌克兰'],
  'united states': ['US', '美国'],
  usa: ['US', '美国'],
  us: ['US', '美国'],
  canada: ['CA', '加拿大'],
  ca: ['CA', '加拿大'],
  brazil: ['BR', '巴西'],
  br: ['BR', '巴西'],
  denmark: ['DK', '丹麦'],
  dk: ['DK', '丹麦'],
  sweden: ['SE', '瑞典'],
  se: ['SE', '瑞典'],
  france: ['FR', '法国'],
  fr: ['FR', '法国'],
  germany: ['DE', '德国'],
  de: ['DE', '德国'],
  poland: ['PL', '波兰'],
  pl: ['PL', '波兰'],
  finland: ['FI', '芬兰'],
  fi: ['FI', '芬兰'],
  norway: ['NO', '挪威'],
  no: ['NO', '挪威'],
  'united kingdom': ['GB', '英国'],
  uk: ['GB', '英国'],
  england: ['GB', '英国'],
  scotland: ['GB', '英国'],
  wales: ['GB', '英国'],
  gb: ['GB', '英国'],
  japan: ['JP', '日本'],
  jp: ['JP', '日本'],
  australia: ['AU', '澳大利亚'],
  au: ['AU', '澳大利亚'],
  'new zealand': ['NZ', '新西兰'],
  nz: ['NZ', '新西兰'],
  netherlands: ['NL', '荷兰'],
  nl: ['NL', '荷兰'],
  belgium: ['BE', '比利时'],
  be: ['BE', '比利时'],
  spain: ['ES', '西班牙'],
  es: ['ES', '西班牙'],
  portugal: ['PT', '葡萄牙'],
  pt: ['PT', '葡萄牙'],
  italy: ['IT', '意大利'],
  it: ['IT', '意大利'],
  turkey: ['TR', '土耳其'],
  türkiye: ['TR', '土耳其'],
  tr: ['TR', '土耳其'],
  czechia: ['CZ', '捷克'],
  'czech republic': ['CZ', '捷克'],
  cz: ['CZ', '捷克'],
  slovakia: ['SK', '斯洛伐克'],
  sk: ['SK', '斯洛伐克'],
  serbia: ['RS', '塞尔维亚'],
  rs: ['RS', '塞尔维亚'],
  'bosnia and herzegovina': ['BA', '波黑'],
  bosnia: ['BA', '波黑'],
  ba: ['BA', '波黑'],
  croatia: ['HR', '克罗地亚'],
  hr: ['HR', '克罗地亚'],
  slovenia: ['SI', '斯洛文尼亚'],
  si: ['SI', '斯洛文尼亚'],
  bulgaria: ['BG', '保加利亚'],
  bg: ['BG', '保加利亚'],
  romania: ['RO', '罗马尼亚'],
  ro: ['RO', '罗马尼亚'],
  hungary: ['HU', '匈牙利'],
  hu: ['HU', '匈牙利'],
  greece: ['GR', '希腊'],
  gr: ['GR', '希腊'],
  estonia: ['EE', '爱沙尼亚'],
  ee: ['EE', '爱沙尼亚'],
  latvia: ['LV', '拉脱维亚'],
  lv: ['LV', '拉脱维亚'],
  lithuania: ['LT', '立陶宛'],
  lt: ['LT', '立陶宛'],
  belarus: ['BY', '白俄罗斯'],
  by: ['BY', '白俄罗斯'],
  kazakhstan: ['KZ', '哈萨克斯坦'],
  kz: ['KZ', '哈萨克斯坦'],
  mongolia: ['MN', '蒙古'],
  mn: ['MN', '蒙古'],
  israel: ['IL', '以色列'],
  il: ['IL', '以色列'],
  jordan: ['JO', '约旦'],
  jo: ['JO', '约旦'],
  lebanon: ['LB', '黎巴嫩'],
  'saudi arabia': ['SA', '沙特'],
  sa: ['SA', '沙特'],
  pakistan: ['PK', '巴基斯坦'],
  pk: ['PK', '巴基斯坦'],
  india: ['IN', '印度'],
  in: ['IN', '印度'],
  thailand: ['TH', '泰国'],
  th: ['TH', '泰国'],
  vietnam: ['VN', '越南'],
  vn: ['VN', '越南'],
  philippines: ['PH', '菲律宾'],
  ph: ['PH', '菲律宾'],
  malaysia: ['MY', '马来西亚'],
  my: ['MY', '马来西亚'],
  singapore: ['SG', '新加坡'],
  sg: ['SG', '新加坡'],
  indonesia: ['ID', '印度尼西亚'],
  id: ['ID', '印度尼西亚'],
  argentina: ['AR', '阿根廷'],
  ar: ['AR', '阿根廷'],
  chile: ['CL', '智利'],
  cl: ['CL', '智利'],
  peru: ['PE', '秘鲁'],
  pe: ['PE', '秘鲁'],
  mexico: ['MX', '墨西哥'],
  mx: ['MX', '墨西哥'],
  colombia: ['CO', '哥伦比亚'],
  co: ['CO', '哥伦比亚'],
  bolivia: ['BO', '玻利维亚'],
  uruguay: ['UY', '乌拉圭'],
  'south africa': ['ZA', '南非'],
  za: ['ZA', '南非'],
  switzerland: ['CH', '瑞士'],
  ch: ['CH', '瑞士'],
  austria: ['AT', '奥地利'],
  at: ['AT', '奥地利'],
  ireland: ['IE', '爱尔兰'],
  ie: ['IE', '爱尔兰'],
  iceland: ['IS', '冰岛'],
  is: ['IS', '冰岛'],
  montenegro: ['ME', '黑山'],
  'north macedonia': ['MK', '北马其顿'],
  macedonia: ['MK', '北马其顿'],
  albania: ['AL', '阿尔巴尼亚'],
  kosovo: ['XK', '科索沃'],
  uzbekistan: ['UZ', '乌兹别克斯坦'],
  kyrgyzstan: ['KG', '吉尔吉斯斯坦'],
  moldova: ['MD', '摩尔多瓦'],
  georgia: ['GE', '格鲁吉亚'],
  armenia: ['AM', '亚美尼亚'],
  azerbaijan: ['AZ', '阿塞拜疆'],
  'dominican republic': ['DO', '多米尼加'],
  'puerto rico': ['PR', '波多黎各'],
  'united arab emirates': ['AE', '阿联酋'],
  egypt: ['EG', '埃及'],
  morocco: ['MA', '摩洛哥'],
  tunisia: ['TN', '突尼斯'],
};

/** 豪门俱乐部标准化名称 / 别名归一化 -> { name, short, color } */
export const CLUB_BRANDS = [
  { canonical: 'T1', short: 'T1', color: '#e4002b', aliases: ['t1', 'sk telecom t1', 'skt t1', 'skt', 'sk telecom t1 k', 'sk telecom t1 s'] },
  { canonical: 'Team Falcons', short: 'FLCN', color: '#22c55e', aliases: ['team falcons', 'falcons', 'falcons esports'] },
  { canonical: 'Team Vitality', short: 'VIT', color: '#f5c84c', aliases: ['team vitality', 'vitality'] },
  { canonical: 'Team Liquid', short: 'TL', color: '#38bdf8', aliases: ['team liquid', 'liquid', 'team liquid honda'] },
  { canonical: 'G2 Esports', short: 'G2', color: '#ef4444', aliases: ['g2 esports', 'g2', 'gamers2'] },
  { canonical: 'Natus Vincere', short: 'NAVI', color: '#facc15', aliases: ['natus vincere', 'navi', "na'vi"] },
  { canonical: 'Fnatic', short: 'FNC', color: '#f97316', aliases: ['fnatic'] },
  { canonical: 'Team Spirit', short: 'TS', color: '#e2e8f0', aliases: ['team spirit', 'spirit'] },
  { canonical: 'FaZe Clan', short: 'FaZe', color: '#ef4444', aliases: ['faze clan', 'faze'] },
  { canonical: 'EDward Gaming', short: 'EDG', color: '#e2e8f0', aliases: ['edward gaming', 'edg'] },
  { canonical: 'Gen.G', short: 'GEN', color: '#d4a024', aliases: ['gen.g', 'gen.g esports', 'geng', 'samsung galaxy', 'ssg'] },
  { canonical: 'Astralis', short: 'AST', color: '#ef4444', aliases: ['astralis'] },
  { canonical: 'Cloud9', short: 'C9', color: '#38bdf8', aliases: ['cloud9', 'c9'] },
  { canonical: 'MOUZ', short: 'MOUZ', color: '#ef4444', aliases: ['mouz', 'mousesports'] },
  { canonical: 'OG', short: 'OG', color: '#2563eb', aliases: ['og', 'og esports'] },
  { canonical: 'LGD Gaming', short: 'LGD', color: '#ef4444', aliases: ['lgd gaming', 'psg.lgd', 'lgd'] },
  { canonical: 'Invictus Gaming', short: 'IG', color: '#e2e8f0', aliases: ['invictus gaming', 'ig'] },
  { canonical: 'Royal Never Give Up', short: 'RNG', color: '#d4a024', aliases: ['royal never give up', 'rng', 'star horn royal club'] },
  { canonical: 'Bilibili Gaming', short: 'BLG', color: '#38bdf8', aliases: ['bilibili gaming', 'blg'] },
  { canonical: 'JD Gaming', short: 'JDG', color: '#dc2626', aliases: ['jd gaming', 'jdg'] },
  { canonical: 'Top Esports', short: 'TES', color: '#ef4444', aliases: ['top esports', 'tes'] },
  { canonical: 'Weibo Gaming', short: 'WBG', color: '#f97316', aliases: ['weibo gaming', 'wbg'] },
  { canonical: 'FunPlus Phoenix', short: 'FPX', color: '#ef4444', aliases: ['funplus phoenix', 'fpx'] },
  { canonical: 'KT Rolster', short: 'KT', color: '#dc2626', aliases: ['kt rolster', 'kt'] },
  { canonical: 'Hanwha Life Esports', short: 'HLE', color: '#f97316', aliases: ['hanwha life esports', 'hle', 'rox tigers'] },
  { canonical: 'Dplus KIA', short: 'DK', color: '#2dd4bf', aliases: ['dplus kia', 'dwg kia', 'damwon gaming', 'dk'] },
  { canonical: 'DRX', short: 'DRX', color: '#38bdf8', aliases: ['drx', 'kingzone dragonx'] },
  { canonical: 'Sentinels', short: 'SEN', color: '#ef4444', aliases: ['sentinels', 'sen'] },
  { canonical: 'LOUD', short: 'LOUD', color: '#22c55e', aliases: ['loud'] },
  { canonical: 'Paper Rex', short: 'PRX', color: '#ec4899', aliases: ['paper rex', 'prx'] },
  { canonical: 'NRG', short: 'NRG', color: '#e2e8f0', aliases: ['nrg', 'nrg esports'] },
  { canonical: 'Evil Geniuses', short: 'EG', color: '#60a5fa', aliases: ['evil geniuses', 'eg'] },
  { canonical: 'Virtus.pro', short: 'VP', color: '#f97316', aliases: ['virtus.pro', 'vp'] },
  { canonical: 'Ninjas in Pyjamas', short: 'NIP', color: '#eab308', aliases: ['ninjas in pyjamas', 'nip'] },
  { canonical: 'Team Secret', short: 'SEC', color: '#e2e8f0', aliases: ['team secret'] },
  { canonical: 'Tundra Esports', short: 'TUN', color: '#38bdf8', aliases: ['tundra esports', 'tundra'] },
  { canonical: 'Xtreme Gaming', short: 'XG', color: '#ef4444', aliases: ['xtreme gaming', 'xg'] },
  { canonical: 'Gaimin Gladiators', short: 'GG', color: '#d4a024', aliases: ['gaimin gladiators'] },
  { canonical: 'FURIA', short: 'FUR', color: '#e2e8f0', aliases: ['furia', 'furia esports'] },
  { canonical: 'HEROIC', short: 'HER', color: '#ef4444', aliases: ['heroic'] },
  { canonical: 'Complexity', short: 'COL', color: '#38bdf8', aliases: ['complexity', 'complexity gaming'] },
  { canonical: '100 Thieves', short: '100T', color: '#ef4444', aliases: ['100 thieves', '100t'] },
  { canonical: 'TSM', short: 'TSM', color: '#cbd5e1', aliases: ['tsm', 'team solomid'] },
  { canonical: 'TYLOO', short: 'TYLOO', color: '#ef4444', aliases: ['tyloo'] },
  { canonical: 'Team WE', short: 'WE', color: '#ef4444', aliases: ['team we', 'world elite'] },
  { canonical: 'Four Angry Men', short: '4AM', color: '#eab308', aliases: ['four angry men', '4am'] },
  { canonical: 'Petrichor Road', short: 'PeRo', color: '#a855f7', aliases: ['petrichor road', 'pero'] },
  { canonical: 'Team Heretics', short: 'TH', color: '#f5c84c', aliases: ['team heretics', 'heretics'] },
  { canonical: 'Karmine Corp', short: 'KC', color: '#38bdf8', aliases: ['karmine corp', 'kc'] },
  { canonical: 'BetBoom Team', short: 'BB', color: '#ef4444', aliases: ['betboom team', 'betboom'] },
  { canonical: 'PARIVISION', short: 'PV', color: '#a855f7', aliases: ['parivision'] },
  { canonical: 'The MongolZ', short: 'MGLZ', color: '#f59e0b', aliases: ['the mongolz', 'mongolz'] },
  { canonical: 'BIG', short: 'BIG', color: '#38bdf8', aliases: ['big', 'berlin international gaming'] },
  { canonical: 'ENCE', short: 'ENCE', color: '#f59e0b', aliases: ['ence'] },
  { canonical: 'Team BDS', short: 'BDS', color: '#ec4899', aliases: ['team bds', 'bds'] },
  { canonical: 'REJECT', short: 'RC', color: '#ef4444', aliases: ['reject'] },
  { canonical: 'Vici Gaming', short: 'VG', color: '#38bdf8', aliases: ['vici gaming', 'vg'] },
  { canonical: 'Aurora Gaming', short: 'AUR', color: '#2dd4bf', aliases: ['aurora gaming', 'aurora'] },
];

const CLUB_ALIAS_MAP = new Map();
for (const b of CLUB_BRANDS) {
  for (const a of b.aliases) CLUB_ALIAS_MAP.set(a.toLowerCase(), b);
}

export function normalizeClub(rawTeam) {
  const clean = (rawTeam || '')
    .replace(/\[\[([^\]|]+)\|?([^\]]*)\]\]/g, (_, a, b) => (b || a).trim())
    .replace(/\{\{[^}]+\}\}/g, '')
    .replace(/<[^>]+>/g, '')
    .trim();
  if (!clean || /^none$|^free agent$|^inactive$|^retired$/i.test(clean)) {
    return { team: 'Free Agent', teamShort: 'FA', teamColor: '#64748b' };
  }
  const hit = CLUB_ALIAS_MAP.get(clean.toLowerCase());
  if (hit) {
    return { team: hit.canonical, teamShort: hit.short, teamColor: hit.color };
  }
  // 自动生成合理缩写
  const words = clean.split(/[\s._-]+/).filter(Boolean);
  let short =
    words.length >= 2
      ? words
          .slice(0, 4)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
      : clean.slice(0, 4).toUpperCase();
  if (short.length < 2) short = clean.slice(0, 3).toUpperCase();
  return { team: clean, teamShort: short.slice(0, 5), teamColor: '#94a3b8' };
}

/**
 * 将跨 10 个游戏的五花八门原始位置归类为标准的「职责包」分类：
 * - 'sniper'  : 狙击（AWPer / Sniper / 狙击位）
 * - 'entry'   : 突破 / 主攻（Entry / Duelist / Rifler / Fragger / Carry / ADC / Mid / Top / DPS / Offlane）
 * - 'support' : 辅助 / 指挥（Support / IGL / Sentinel / Controller / Initiator / Tank / Captain）
 * - 'solo'    : 单人竞技（Terran / Zerg / Protoss / Human / Orc / Night Elf / Undead / Fighter）
 */
export function classifyRoleArchetype(game, rawRole, categories = []) {
  const hay = `${rawRole || ''} ${categories.join(' ')}`.toLowerCase();
  if (game === 'sc' || game === 'wc3' || game === 'fgc') return 'solo';
  if (/\bawp|sniper|operator\b/.test(hay)) return 'sniper';
  if (/\bsupport|igl|in-game leader|captain|controller|sentinel|initiator|tank|hard support|soft support\b/.test(hay)) {
    return 'support';
  }
  if (/\bentry|duelist|fragger|carry|adc|bot|mid|middle|top|dps|rifle|lurk|offlane|jungle|flex\b/.test(hay)) {
    return 'entry';
  }
  return 'entry';
}

export function formatRoleDisplay(game, rawRole, categories = []) {
  const raw = (rawRole || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\{\{[^}]+\}\}/g, '')
    .split(/[,/|;]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const raceMap = {
    t: 'Terran', terran: 'Terran',
    z: 'Zerg', zerg: 'Zerg',
    p: 'Protoss', protoss: 'Protoss',
    r: 'Random', random: 'Random',
    h: 'Human', human: 'Human',
    o: 'Orc', orc: 'Orc',
    n: 'Night Elf', 'night elf': 'Night Elf', ne: 'Night Elf',
    u: 'Undead', undead: 'Undead', ud: 'Undead',
  };

  if (game === 'sc' || game === 'wc3') {
    for (const token of raw) {
      const m = raceMap[token.toLowerCase()];
      if (m) return m;
    }
    const catStr = categories.join(' ').toLowerCase();
    for (const [k, v] of Object.entries(raceMap)) {
      if (k.length > 2 && catStr.includes(k)) return v;
    }
    return game === 'sc' ? 'RTS Pro' : 'WC3 Pro';
  }

  if (game === 'fgc') return 'Fighter';

  const roleNorm = {
    awp: 'AWPer', awper: 'AWPer', sniper: 'AWPer',
    rifle: 'Rifler', rifler: 'Rifler',
    entry: 'Entry', 'entry fragger': 'Entry',
    igl: 'IGL', 'in-game leader': 'IGL',
    lurk: 'Lurker', lurker: 'Lurker',
    support: 'Support', 'hard support': 'Support', 'soft support': 'Support',
    top: 'Top', 'top lane': 'Top',
    jungle: 'Jungle', jg: 'Jungle', jungler: 'Jungle',
    mid: 'Mid', middle: 'Mid', 'mid lane': 'Mid', 'solo middle': 'Mid',
    bot: 'ADC', adc: 'ADC', ad: 'ADC', 'ad carry': 'ADC',
    carry: 'Carry',
    offlane: 'Offlane',
    duelist: 'Duelist',
    controller: 'Controller',
    sentinel: 'Sentinel',
    initiator: 'Initiator',
    flex: 'Flex',
    dps: 'DPS',
    tank: 'Tank',
    fragger: 'Fragger',
  };

  const out = [];
  for (const token of raw) {
    const key = token.toLowerCase();
    if (/coach|analyst|manager|streamer|caster|broadcast|retired|founder|owner/.test(key)) continue;
    const mapped = roleNorm[key];
    if (mapped && !out.includes(mapped)) out.push(mapped);
  }
  if (out.length > 0) return out.slice(0, 2).join(' / ');

  // 从 categories 兜底
  const catJoined = categories.join(' ').toLowerCase();
  if (catJoined.includes('awpers')) return 'AWPer';
  if (catJoined.includes('in-game leaders')) return 'IGL';
  if (catJoined.includes('entry fraggers')) return 'Entry';
  if (catJoined.includes('riflers')) return 'Rifler';
  if (catJoined.includes('mid lane') || catJoined.includes('solo middle')) return 'Mid';
  if (catJoined.includes('top lane')) return 'Top';
  if (catJoined.includes('junglers')) return 'Jungle';
  if (catJoined.includes('bot lane') || catJoined.includes('ad carry')) return 'ADC';
  if (catJoined.includes('support')) return 'Support';
  if (catJoined.includes('carry')) return 'Carry';
  if (catJoined.includes('offlane')) return 'Offlane';
  if (catJoined.includes('dps')) return 'DPS';
  if (catJoined.includes('tank')) return 'Tank';

  const defaultByGame = {
    cs2: 'Rifler',
    lol: 'Pro',
    dota2: 'Core',
    valorant: 'Flex',
    pubg: 'Fragger',
    apex: 'Fragger',
    ow: 'Flex',
  };
  return defaultByGame[game] || 'Pro';
}
