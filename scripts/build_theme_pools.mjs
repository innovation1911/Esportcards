/**
 * EsportsCards Phase 2 7 大专项主题包静态池生成器
 *
 * 读取 public/data/manifest.json 与全量分片，生成：
 * - public/data/themes/manifest.json（全部 59 款专项包元数据 + 视觉配色 + 防掏空解锁等级）
 * - public/data/themes/pool_<id>.json（仅存按稀有度分组的 playerId 索引，体积极轻，单包 < 15KB）
 *
 * 覆盖用户拍板的全部 7 类专项包：
 * 1) 游戏项目包 (10 款)
 * 2) 世界冠军包 (1 款，majorTitles >= 1)
 * 3) 国家选手包 (16 款，收录 >= 100 人的主流电竞国家/地区)
 * 4) 俱乐部包 (26 款，合并生涯历史效力俱乐部的顶级豪门)
 * 5) 职责包 (4 款：狙击 / 突破主攻 / 辅助指挥 / 单人对抗)
 * 6) 现役包 (1 款) + 7) 退役名宿包 (1 款)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLUB_BRANDS } from './pipeline_config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const THEMES_DIR = path.join(DATA_DIR, 'themes');
const RARITIES = ['N', 'UC', 'R', 'SR', 'SSR', 'UR', 'SP', 'SSP'];

const COUNTRY_MIN_PLAYERS = 240;

const GAME_THEMES = [
  { game: 'cs2', name: 'CS2 专项包', enName: 'COUNTER-STRIKE', badge: 'CS2', from: '#d97706', to: '#3b1d06', foil: '#fde68a' },
  { game: 'lol', name: '英雄联盟专项包', enName: 'LEAGUE OF LEGENDS', badge: 'LOL', from: '#b88a2e', to: '#1c2438', foil: '#fef08a' },
  { game: 'dota2', name: 'Dota 2 专项包', enName: 'DOTA 2', badge: 'DOTA2', from: '#dc2626', to: '#3a0a0e', foil: '#fca5a5' },
  { game: 'valorant', name: '无畏契约专项包', enName: 'VALORANT', badge: 'VAL', from: '#e11d48', to: '#2b0b1e', foil: '#fda4af' },
  { game: 'sc', name: '星际争霸专项包', enName: 'STARCRAFT', badge: 'SC', from: '#0284c7', to: '#0a1f3d', foil: '#7dd3fc' },
  { game: 'wc3', name: '魔兽争霸 III 包', enName: 'WARCRAFT III', badge: 'WC3', from: '#ca8a04', to: '#2f1d08', foil: '#fde047' },
  { game: 'pubg', name: 'PUBG 绝地包', enName: 'PUBG', badge: 'PUBG', from: '#ea580c', to: '#331407', foil: '#fdba74' },
  { game: 'apex', name: 'Apex 英雄包', enName: 'APEX LEGENDS', badge: 'APEX', from: '#b91c1c', to: '#2c0a0c', foil: '#fca5a5' },
  { game: 'ow', name: '守望先锋专项包', enName: 'OVERWATCH', badge: 'OW', from: '#f97316', to: '#2c170b', foil: '#fed7aa' },
  { game: 'fgc', name: '格斗游戏专项包', enName: 'FIGHTING GAMES', badge: 'FGC', from: '#9333ea', to: '#270c44', foil: '#e9d5ff' },
];

const COUNTRY_PALETTE = {
  KR: { en: 'TEAM KOREA', from: '#1d4ed8', to: '#17153b', foil: '#93c5fd' },
  US: { en: 'TEAM USA', from: '#b91c1c', to: '#172554', foil: '#fca5a5' },
  CN: { en: 'TEAM CHINA', from: '#dc2626', to: '#450a0a', foil: '#fde047' },
  RU: { en: 'TEAM RUSSIA', from: '#2563eb', to: '#2e1024', foil: '#bfdbfe' },
  BR: { en: 'TEAM BRAZIL', from: '#15803d', to: '#142914', foil: '#fde047' },
  SE: { en: 'TEAM SWEDEN', from: '#0284c7', to: '#172554', foil: '#fde047' },
  DE: { en: 'TEAM GERMANY', from: '#b45309', to: '#1c1917', foil: '#fde68a' },
  CA: { en: 'TEAM CANADA', from: '#dc2626', to: '#3b0a12', foil: '#fecaca' },
  FR: { en: 'TEAM FRANCE', from: '#1d4ed8', to: '#2a0f24', foil: '#cbd5e1' },
  JP: { en: 'TEAM JAPAN', from: '#be123c', to: '#27111a', foil: '#fecdd3' },
  PL: { en: 'TEAM POLAND', from: '#dc2626', to: '#2b1218', foil: '#f8fafc' },
  UA: { en: 'TEAM UKRAINE', from: '#0284c7', to: '#2e2508', foil: '#fde047' },
  DK: { en: 'TEAM DENMARK', from: '#b91c1c', to: '#310b12', foil: '#fecaca' },
  GB: { en: 'TEAM UK', from: '#1e40af', to: '#320d1c', foil: '#cbd5e1' },
  TH: { en: 'TEAM THAILAND', from: '#1d4ed8', to: '#350d1d', foil: '#93c5fd' },
  PH: { en: 'TEAM PHILIPPINES', from: '#1d4ed8', to: '#351018', foil: '#fde047' },
  AU: { en: 'TEAM AUSTRALIA', from: '#1d4ed8', to: '#172554', foil: '#fde047' },
  TR: { en: 'TEAM TURKIYE', from: '#dc2626', to: '#3b090e', foil: '#fecaca' },
  VN: { en: 'TEAM VIETNAM', from: '#dc2626', to: '#420a0a', foil: '#fde047' },
  FI: { en: 'TEAM FINLAND', from: '#0284c7', to: '#0f203c', foil: '#e2e8f0' },
  AR: { en: 'TEAM ARGENTINA', from: '#38bdf8', to: '#0c2747', foil: '#fef08a' },
  ES: { en: 'TEAM SPAIN', from: '#dc2626', to: '#421a06', foil: '#fde047' },
  NL: { en: 'TEAM NETHERLANDS', from: '#ea580c', to: '#1e1b3a', foil: '#fdba74' },
};

const CURATED_CLUB_LIST = [
  'T1',
  'Fnatic',
  'Team Liquid',
  'Natus Vincere',
  'G2 Esports',
  'Team Vitality',
  'Team Falcons',
  'Gen.G',
  'Cloud9',
  'MOUZ',
  'Ninjas in Pyjamas',
  'Virtus.pro',
  'Evil Geniuses',
  'NRG',
  'FURIA',
  'TSM',
  'OG',
  'Astralis',
  'FaZe Clan',
  'Team Spirit',
  'EDward Gaming',
  'Invictus Gaming',
  'LGD Gaming',
  'Bilibili Gaming',
  'TYLOO',
  'Sentinels',
];

const CLUB_BRAND_MAP = new Map(CLUB_BRANDS.map((b) => [b.canonical, b]));

function slugifyId(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function darkenHex(hex) {
  const m = String(hex || '').match(/^#([0-9a-f]{6})$/i);
  if (!m) return '#151924';
  const n = parseInt(m[1], 16);
  const r = Math.max(12, Math.round(((n >> 16) & 255) * 0.24));
  const g = Math.max(12, Math.round(((n >> 8) & 255) * 0.24));
  const b = Math.max(18, Math.round((n & 255) * 0.28));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function groupByRarity(players) {
  const map = {};
  for (const r of RARITIES) map[r] = [];
  for (const p of players) {
    if (map[p.rarity]) map[p.rarity].push(p.id);
  }
  return map;
}

async function main() {
  const manifest = JSON.parse(await fs.readFile(path.join(DATA_DIR, 'manifest.json'), 'utf8'));
  const allPlayers = [];
  for (const shardFile of manifest.shardFiles) {
    const shard = JSON.parse(await fs.readFile(path.join(DATA_DIR, shardFile), 'utf8'));
    allPlayers.push(...(shard.players || []));
  }

  await fs.mkdir(THEMES_DIR, { recursive: true });
  // 清理旧主题文件
  for (const f of await fs.readdir(THEMES_DIR)) {
    if (/\.json$/i.test(f)) await fs.unlink(path.join(THEMES_DIR, f));
  }

  const themes = [];

  async function writeTheme(meta, players) {
    const file = `pool_${meta.id}.json`;
    const byRarity = groupByRarity(players);
    const entry = {
      ...meta,
      poolSize: players.length,
      file,
    };
    themes.push(entry);
    await fs.writeFile(
      path.join(THEMES_DIR, file),
      JSON.stringify({ id: meta.id, poolSize: players.length, byRarity }),
      'utf8',
    );
  }

  // 1. 游戏项目包（10 款，LV.1 可遇）
  for (const g of GAME_THEMES) {
    const list = allPlayers.filter((p) => p.game === g.game);
    await writeTheme(
      {
        id: `game_${g.game}`,
        category: 'game',
        name: g.name,
        enName: g.enName,
        badge: g.badge,
        subtitle: '3 张 · 保底 R+',
        cardCount: 3,
        guarantee: 'R',
        unlockLevel: 1,
        accentFrom: g.from,
        accentTo: g.to,
        foilHighlight: g.foil,
      },
      list,
    );
  }

  // 2. 世界冠军包（1 款，LV.8 解锁，保底 SSR+ 必出 Walkout）
  const champions = allPlayers.filter((p) => (p.majorTitles || 0) >= 1);
  await writeTheme(
    {
      id: 'champ_world',
      category: 'champion',
      name: '世界冠军包',
      enName: 'WORLD CHAMPIONS',
      badge: 'CHAMPION',
      subtitle: '3 张 · 保底 SSR+',
      cardCount: 3,
      guarantee: 'SSR',
      unlockLevel: 8,
      accentFrom: '#d97706',
      accentTo: '#3d1e04',
      foilHighlight: '#fef08a',
    },
    champions,
  );

  // 3. 国家选手包（>= 240 人的 20 个主流电竞国家，符合联合国标准：中国台湾/中国香港/中国澳门统一并入中国选手包）
  const byCountry = new Map();
  for (const p of allPlayers) {
    const mergedCode = ['TW', 'HK', 'MO'].includes(p.countryCode) ? 'CN' : p.countryCode;
    const mergedName = mergedCode === 'CN' ? '中国' : p.countryName;
    const key = `${mergedCode}|${mergedName}`;
    if (!byCountry.has(key)) byCountry.set(key, []);
    byCountry.get(key).push(p);
  }
  const qualifiedCountries = [...byCountry.entries()]
    .map(([key, list]) => {
      const [code, name] = key.split('|');
      return { code, name, list };
    })
    .filter((x) => x.list.length >= COUNTRY_MIN_PLAYERS)
    .sort((a, b) => b.list.length - a.list.length);

  for (const c of qualifiedCountries) {
    const pal = COUNTRY_PALETTE[c.code] || { en: `TEAM ${c.code}`, from: '#334155', to: '#0f172a', foil: '#e2e8f0' };
    await writeTheme(
      {
        id: `country_${c.code.toLowerCase()}`,
        category: 'country',
        name: `${c.name}选手包`,
        enName: pal.en,
        badge: c.code,
        subtitle: '3 张 · 保底 R+',
        cardCount: 3,
        guarantee: 'R',
        unlockLevel: 2,
        accentFrom: pal.from,
        accentTo: pal.to,
        foilHighlight: pal.foil,
        countryCode: c.code,
      },
      c.list,
    );
  }

  // 4. 俱乐部包（26 家顶级豪门，合并生涯历史效力战队，LV.4 解锁，保底 SR+）
  for (const clubName of CURATED_CLUB_LIST) {
    const list = allPlayers.filter((p) => {
      if (p.team === clubName) return true;
      return Array.isArray(p.clubs) && p.clubs.includes(clubName);
    });
    if (list.length < 15) continue;
    const brand = CLUB_BRAND_MAP.get(clubName) || { short: clubName.slice(0, 4).toUpperCase(), color: '#eab308' };
    await writeTheme(
      {
        id: `club_${slugifyId(clubName)}`,
        category: 'club',
        name: `${brand.short} 俱乐部包`,
        enName: clubName.toUpperCase(),
        badge: brand.short,
        subtitle: '3 张 · 保底 SR+',
        cardCount: 3,
        guarantee: 'SR',
        unlockLevel: 4,
        accentFrom: brand.color,
        accentTo: darkenHex(brand.color),
        foilHighlight: '#fef08a',
      },
      list,
    );
  }

  // 5. 职责包（4 款：狙击 / 突破主攻 / 辅助指挥 / 单人对抗，LV.2 解锁）
  const ROLE_THEMES = [
    {
      arch: 'sniper',
      name: '狙击核心包',
      enName: 'SNIPER & AWP',
      badge: 'SNIPER',
      from: '#0ea5e9',
      to: '#0a1f36',
      foil: '#bae6fd',
    },
    {
      arch: 'entry',
      name: '突破主攻包',
      enName: 'ENTRY & CARRY',
      badge: 'CARRY',
      from: '#ef4444',
      to: '#380b10',
      foil: '#fecaca',
    },
    {
      arch: 'support',
      name: '辅助指挥包',
      enName: 'SUPPORT & IGL',
      badge: 'IGL/SUP',
      from: '#10b981',
      to: '#082b20',
      foil: '#a7f3d0',
    },
    {
      arch: 'solo',
      name: '单人对抗包',
      enName: 'SOLO LEGENDS',
      badge: '1V1 PRO',
      from: '#a855f7',
      to: '#260b42',
      foil: '#e9d5ff',
    },
  ];

  for (const r of ROLE_THEMES) {
    const list = allPlayers.filter((p) => p.roleArchetype === r.arch);
    await writeTheme(
      {
        id: `role_${r.arch}`,
        category: 'role',
        name: r.name,
        enName: r.enName,
        badge: r.badge,
        subtitle: '3 张 · 保底 R+',
        cardCount: 3,
        guarantee: 'R',
        unlockLevel: 2,
        accentFrom: r.from,
        accentTo: r.to,
        foilHighlight: r.foil,
      },
      list,
    );
  }

  // 6 & 7. 现役包 & 退役名宿包（LV.1 解锁）
  const activePlayers = allPlayers.filter((p) => p.active);
  const retiredPlayers = allPlayers.filter((p) => !p.active);

  await writeTheme(
    {
      id: 'status_active',
      category: 'status',
      name: '现役先锋包',
      enName: 'ACTIVE ROSTER',
      badge: 'ACTIVE',
      subtitle: '3 张 · 保底 R+',
      cardCount: 3,
      guarantee: 'R',
      unlockLevel: 1,
      accentFrom: '#06b6d4',
      accentTo: '#092434',
      foilHighlight: '#a5f3fc',
    },
    activePlayers,
  );

  await writeTheme(
    {
      id: 'status_retired',
      category: 'status',
      name: '退役名宿包',
      enName: 'RETIRED ICONS',
      badge: 'LEGACY',
      subtitle: '3 张 · 保底 SR+',
      cardCount: 3,
      guarantee: 'SR',
      unlockLevel: 3,
      accentFrom: '#b45309',
      accentTo: '#281506',
      foilHighlight: '#fde68a',
    },
    retiredPlayers,
  );

  const catCounts = {};
  for (const t of themes) catCounts[t.category] = (catCounts[t.category] || 0) + 1;

  await fs.writeFile(
    path.join(THEMES_DIR, 'manifest.json'),
    JSON.stringify(
      {
        v: 1,
        updatedAt: new Date().toISOString().slice(0, 10),
        totalThemes: themes.length,
        categoryCounts: catCounts,
        themes,
      },
      null,
      2,
    ),
    'utf8',
  );

  console.log(`专项主题包静态池生成完毕：共 ${themes.length} 款`, catCounts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
