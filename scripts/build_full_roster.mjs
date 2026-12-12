/**
 * EsportsCards Phase 2 离线清洗、跨项目公平定级、六维评分与全量分片生成器
 *
 * 读取 .local-artifacts/lp-cache/ + scripts/pipeline_overrides.mjs：
 * 1) 解析 Infobox player（ID、真名、国籍、战队、历史战队、出道年份、职责、现役/退役、头像文件名）
 * 2) 严格过滤非选手词条/脏条目，净产出 ~5,000 ~ 6,500 名真实干净职业选手
 * 3) 按「项目内归一化历史地位分 + 顶层配额制 + 人工校准表」分配 9 档稀有度 (N -> SEC)
 * 4) 确定性计算统一六维（荣誉 · 巅峰 · 战力 · 外战 · 统治 · 声望）与总评 rating
 * 5) 输出分片 JSON（每片 <= 1,500 人）、manifest.json、id_index.json 与 7 大主题包分布统计报告
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  classifyRoleArchetype,
  CLUB_BRANDS,
  COUNTRY_LOOKUP,
  formatRoleDisplay,
  normalizeClub,
  WIKI_SOURCES,
} from './pipeline_config.mjs';
import { buildOverrideMap, EASTER_EGG_CARDS, SSP_MOMENT_CARDS } from './pipeline_overrides.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_ROOT = path.join(ROOT, '.local-artifacts', 'lp-cache');
const REPORT_PATH = path.join(ROOT, '.local-artifacts', 'corpus_stats_report.json');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const PORTRAIT_DIR = path.join(ROOT, 'public', 'portraits');

const RARITIES = ['N', 'UC', 'R', 'SR', 'SSR', 'UR', 'SP', 'SSP'];
const GAMES = ['cs2', 'lol', 'dota2', 'valorant', 'sc', 'wc3', 'pubg', 'apex', 'ow', 'fgc'];
const SHARD_MAX_ROWS = 1200;

/** 方案 A 扩容上限：净收录 ~17,500 ~ 18,350 名真实职业/二三线/半职业选手（保持 T0 ~68% / T1 ~32%） */
const GAME_FINAL_CAP = {
  cs2: 3400,
  lol: 3500,
  dota2: 2600,
  valorant: 2900,
  sc: 1300,
  wc3: 700,
  pubg: 850,
  apex: 950,
  ow: 1150,
  fgc: 1000,
};

function normLookupKey(s) {
  return String(s || '').toLowerCase().replace(/[\s_-]+/g, '');
}

/** 稳定数字 ID 哈希（同 wiki+slug 永远生成同一正整数 ID，跨重算存档绝不漂移） */
function stablePlayerId(wiki, slug) {
  const key = `${wiki}::${slug.toLowerCase().replace(/ /g, '_')}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return 100000 + (h % 89000000);
}

/** 仅在同一行内安全抽取 |field=value（绝不跨行吞掉下一行参数！） */
function extractInfoboxField(wikitext, ...names) {
  if (!wikitext) return '';
  const cleaned = wikitext.replace(/<!--[\s\S]*?-->/g, '');
  for (const name of names) {
    const rx = new RegExp(`^\\|[ \\t]*${name}[ \\t]*=[ \\t]*([^\\r\\n]*)$`, 'im');
    const m = cleaned.match(rx);
    if (m && m[1]) {
      const val = m[1].trim();
      if (
        val &&
        !val.startsWith('|') &&
        !val.startsWith('{{PlayerTeamAuto') &&
        !val.startsWith('{{THA') &&
        !val.startsWith('{{TeamHistoryAuto')
      ) {
        return val;
      }
    }
  }
  return '';
}

/** 从战队历史、TeamIcon、正文首句或头像前缀中多源提取真实俱乐部 */
const IMAGE_CLUB_PREFIXES = (() => {
  const list = [];
  for (const b of CLUB_BRANDS) {
    list.push([b.short.toLowerCase(), b.canonical]);
    for (const a of b.aliases) {
      if (a.length >= 2) list.push([a.toLowerCase(), b.canonical]);
    }
  }
  list.push(['flc', 'Team Falcons'], ['falcons', 'Team Falcons'], ['al', "Anyone's Legend"], ['yb', 'Yakult Brothers'], ['drg', 'Dragon Ranger Gaming']);
  list.sort((a, b) => b[0].length - a[0].length);
  return list;
})();

function inferClubFromContext(wikitext, lpImageFile) {
  const cleaned = (wikitext || '').replace(/<!--[\s\S]*?-->/g, '');

  // 1) 正文 "plays for [[Team]]" / "playing for [[Team]]"
  const bioMatch = cleaned.match(/(?:plays|playing|competes|competing)\s+(?:as\s+[^.]*?\s+)?for\s+\[\[([^\]|]+)/i);
  if (bioMatch?.[1] && !bioMatch[1].includes(':')) {
    return bioMatch[1].trim();
  }

  // 2) 成就/正文中的 {{TeamIcon|xxx}}
  const iconMatches = [...cleaned.matchAll(/\{\{TeamIcon\|([^|}]+)/gi)];
  if (iconMatches.length > 0) {
    const lastIcon = iconMatches[iconMatches.length - 1][1].trim();
    if (lastIcon && !/^\d+$/.test(lastIcon)) return lastIcon;
  }

  // 3) 头像文件名开头的俱乐部缩写（如 "VIT Derke ...", "EDG ZmjjKK ...", "T1 Faker ..."）
  if (lpImageFile) {
    const lowImg = lpImageFile.replace(/_/g, ' ').toLowerCase();
    for (const [prefix, canonical] of IMAGE_CLUB_PREFIXES) {
      if (lowImg.startsWith(prefix + ' ')) return canonical;
    }
  }
  return '';
}

function stripWikiMarkup(raw) {
  return (raw || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, ' ')
    .replace(/'{2,}/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCountry(rawCountry, categories = []) {
  const clean = stripWikiMarkup(rawCountry).toLowerCase();
  if (clean && COUNTRY_LOOKUP[clean]) return COUNTRY_LOOKUP[clean];

  // 从分类如 "Korean Players" / "Chinese Players" 兜底
  const catDemonym = {
    chinese: ['CN', '中国'],
    korean: ['KR', '韩国'],
    russian: ['RU', '俄罗斯'],
    ukrainian: ['UA', '乌克兰'],
    american: ['US', '美国'],
    canadian: ['CA', '加拿大'],
    brazilian: ['BR', '巴西'],
    danish: ['DK', '丹麦'],
    swedish: ['SE', '瑞典'],
    french: ['FR', '法国'],
    german: ['DE', '德国'],
    polish: ['PL', '波兰'],
    finnish: ['FI', '芬兰'],
    norwegian: ['NO', '挪威'],
    british: ['GB', '英国'],
    japanese: ['JP', '日本'],
    australian: ['AU', '澳大利亚'],
    dutch: ['NL', '荷兰'],
    belgian: ['BE', '比利时'],
    spanish: ['ES', '西班牙'],
    portuguese: ['PT', '葡萄牙'],
    italian: ['IT', '意大利'],
    turkish: ['TR', '土耳其'],
    czech: ['CZ', '捷克'],
    slovak: ['SK', '斯洛伐克'],
    serbian: ['RS', '塞尔维亚'],
    bosnian: ['BA', '波黑'],
    croatian: ['HR', '克罗地亚'],
    bulgarian: ['BG', '保加利亚'],
    romanian: ['RO', '罗马尼亚'],
    hungarian: ['HU', '匈牙利'],
    estonian: ['EE', '爱沙尼亚'],
    latvian: ['LV', '拉脱维亚'],
    lithuanian: ['LT', '立陶宛'],
    belarusian: ['BY', '白俄罗斯'],
    kazakhstani: ['KZ', '哈萨克斯坦'],
    mongolian: ['MN', '蒙古'],
    israeli: ['IL', '以色列'],
    jordanian: ['JO', '约旦'],
    thai: ['TH', '泰国'],
    vietnamese: ['VN', '越南'],
    filipino: ['PH', '菲律宾'],
    malaysian: ['MY', '马来西亚'],
    singaporean: ['SG', '新加坡'],
    indonesian: ['ID', '印度尼西亚'],
    argentine: ['AR', '阿根廷'],
    chilean: ['CL', '智利'],
    peruvian: ['PE', '秘鲁'],
    mexican: ['MX', '墨西哥'],
    taiwanese: ['TW', '中国台湾'],
    'hong kong': ['HK', '中国香港'],
  };
  for (const cat of categories) {
    const low = cat.toLowerCase();
    for (const [k, v] of Object.entries(catDemonym)) {
      if (low.startsWith(k + ' ')) return v;
    }
  }
  return null;
}

/** 从 team_history / years_active / birth_date 提取出道年份与代表战队 */
function parseCareerTimeline(wikitext, rawTeam) {
  const cleaned = (wikitext || '').replace(/<!--[\s\S]*?-->/g, '');
  const years = [];

  const ya = extractInfoboxField(cleaned, 'years_active', 'years_active_player');
  for (const m of ya.matchAll(/\b(199\d|20[0-2]\d)\b/g)) {
    years.push(Number(m[1]));
  }

  // 解析 {{TH|2018-10-08 — Present|Team Vitality}}
  const histTeams = [];
  for (const m of cleaned.matchAll(/\{\{TH\|([^|}]*)\|([^|}]+)/gi)) {
    const span = m[1] || '';
    const team = stripWikiMarkup(m[2] || '');
    for (const ym of span.matchAll(/\b(199\d|20[0-2]\d)\b/g)) {
      years.push(Number(ym[1]));
    }
    if (team && !/stand-in|loan|inactive/i.test(team)) histTeams.push(team);
  }

  const validYears = years.filter((y) => y >= 1995 && y <= 2026);
  const debutYear = validYears.length > 0 ? Math.min(...validYears) : 2020;

  // 若 Infobox |team= 缺失或用了 {{PlayerTeamAuto}}，从 team_history 最后一支队伍兜底
  let resolvedTeam = rawTeam;
  if (!resolvedTeam && histTeams.length > 0) {
    resolvedTeam = histTeams[histTeams.length - 1];
  }

  return { debutYear, resolvedTeam, historyTeams: histTeams, historyCount: histTeams.length };
}

const KNOWN_CLUB_SET = new Set(CLUB_BRANDS.map((b) => b.canonical));

/** 合并当前代表战队、{{TH}} 历史战队、正文/TeamIcon 提及的顶级豪门、校准 pastClubs */
function collectCareerClubs(primaryTeam, historyTeams, wikitext, overridePastClubs = []) {
  const set = new Set();
  const addRaw = (raw) => {
    if (!raw) return;
    const norm = normalizeClub(raw).team;
    if (norm && norm !== 'Free Agent') set.add(norm);
  };

  addRaw(primaryTeam);
  for (const t of historyTeams || []) addRaw(t);
  for (const t of overridePastClubs || []) addRaw(t);

  // 仅从正文/成就中追加已在 CLUB_BRANDS 注册的知名豪门（避免误把赛事名或普通词条当作战队）
  const cleaned = (wikitext || '').replace(/<!--[\s\S]*?-->/g, '');
  for (const m of cleaned.matchAll(/\{\{TeamIcon\|([^|}]+)/gi)) {
    const norm = normalizeClub(m[1]).team;
    if (KNOWN_CLUB_SET.has(norm)) set.add(norm);
  }
  for (const m of cleaned.matchAll(/\[\[([^\]|:]+)(?:\|[^\]]+)?\]\]/g)) {
    const norm = normalizeClub(m[1]).team;
    if (KNOWN_CLUB_SET.has(norm)) set.add(norm);
  }

  return [...set];
}

function parseImageFile(wikitext) {
  const raw = extractInfoboxField(wikitext, 'image');
  if (!raw || raw.startsWith('{{')) return undefined;
  const clean = raw.replace(/^File:/i, '').trim();
  if (!/\.(jpg|jpeg|png|webp)$/i.test(clean)) return undefined;
  if (/noimage|placeholder|itemicon|gameasset|default/i.test(clean)) return undefined;
  return clean;
}

/** 从顶部源码估算显式大赛荣誉关键词线索（补强非奖金榜选手的世界冠军/MVP判定） */
function extractWikitextHonorSignals(wikitext, wiki) {
  const low = (wikitext || '').toLowerCase();
  let majorHits = 0;
  if (wiki === 'leagueoflegends') {
    majorHits = (low.match(/world championship\/\d{4}/g) || []).length;
  } else if (wiki === 'dota2') {
    majorHits = (low.match(/the international \d{4}|ti\d{1,2}\s+champion/g) || []).length;
  } else if (wiki === 'counterstrike') {
    majorHits = (low.match(/\bmajor\b.{0,28}\b(winner|champion|1st)\b/g) || []).length;
  } else if (wiki === 'valorant') {
    majorHits = (low.match(/valorant champions \d{4}/g) || []).length;
  }
  const hasMvp = /\bf?mvp\b/.test(low);
  return { majorHits: Math.min(majorHits, 6), hasMvp };
}

function clampStat(v, min = 38, max = 99) {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function computeOverallRating(stats) {
  const raw =
    stats.trophy * 0.22 +
    stats.peak * 0.20 +
    stats.skill * 0.18 +
    stats.intl * 0.16 +
    stats.dominance * 0.14 +
    stats.fame * 0.10;
  return clampStat(raw, 45, 99);
}

/** 根据真实客观指标确定性计算六维（荣誉 · 巅峰 · 战力 · 外战 · 统治 · 声望） */
function computeObjectiveStats(p, gamePct, earningsPct) {
  const lenScore = Math.min(1, Math.log10(Math.max(300, p.pageLength) / 300) / Math.log10(150));
  const yearsSpan = Math.max(1, 2026 - p.debutYear);
  const longevityNorm = Math.min(1, yearsSpan / 12);
  const goldBonus = Math.min(1, Math.log10(p.goldMedals + 1) / Math.log10(35));
  const podiumBonus = Math.min(1, Math.log10(p.goldMedals + p.silverMedals + p.bronzeMedals + 1) / Math.log10(65));
  const majorNorm = Math.min(1, p.majorTitles / 3);

  const trophy = clampStat(
    42 + gamePct * 24 + earningsPct * 16 + goldBonus * 12 + majorNorm * 10,
    40,
    97,
  );
  const peak = clampStat(
    46 + gamePct * 26 + earningsPct * 14 + (p.hasMvp ? 6 : 0) + majorNorm * 7,
    44,
    97,
  );
  const skill = clampStat(
    50 + gamePct * 25 + earningsPct * 12 + lenScore * 9,
    46,
    97,
  );
  const intl = clampStat(
    44 + gamePct * 22 + podiumBonus * 14 + earningsPct * 13 + majorNorm * 7,
    42,
    97,
  );
  const dominance = clampStat(
    42 + gamePct * 22 + goldBonus * 15 + longevityNorm * 11 + majorNorm * 8,
    40,
    96,
  );
  const fame = clampStat(
    45 + lenScore * 28 + gamePct * 16 + longevityNorm * 7 + (p.hasPortrait ? 2 : 0),
    42,
    97,
  );

  return { trophy, peak, skill, intl, dominance, fame };
}

function buildAutoTraits(p) {
  const traits = [];
  if (['CN', 'HK', 'TW', 'MO'].includes(p.countryCode) && p.rating >= 78) {
    traits.push({ label: 'CN 荣光', tone: 'crimson' });
  }
  if (p.earningsUsd >= 1_000_000) {
    traits.push({ label: '百万美元先生', tone: 'gold' });
  }
  if (p.goldMedals >= 15) {
    traits.push({ label: '冠军收割机', tone: 'gold' });
  }
  if (!p.active && p.rating >= 80) {
    traits.push({ label: '历史名宿', tone: 'cyan' });
  } else if (p.debutYear <= 2014 && p.active) {
    traits.push({ label: '十年常青', tone: 'cyan' });
  } else if (p.debutYear >= 2022 && p.rating >= 74) {
    traits.push({ label: '新生代黑马', tone: 'cyan' });
  }
  if (traits.length === 0) {
    const archLabel =
      p.roleArchetype === 'sniper'
        ? '狙击核心'
        : p.roleArchetype === 'support'
          ? '战术大脑'
          : p.roleArchetype === 'solo'
            ? '单挑高手'
            : '赛场主力';
    traits.push({ label: archLabel, tone: 'neutral' });
  }
  return traits.slice(0, 3);
}

function buildAutoSignatureHonor(p, gameName) {
  const parts = [];
  if (p.majorTitles > 0) parts.push(`${p.majorTitles}× 顶级世界赛冠军`);
  if (p.goldMedals > 0) parts.push(`${p.goldMedals} 冠 ${p.silverMedals} 亚`);
  if (p.earningsUsd >= 100000) {
    const m = p.earningsUsd >= 1_000_000
      ? `$${(p.earningsUsd / 1_000_000).toFixed(2)}M`
      : `$${Math.round(p.earningsUsd / 1000)}K`;
    parts.push(`生涯奖金 ${m}`);
  }
  if (parts.length === 0) {
    parts.push(`${gameName} ${p.active ? '现役职业选手' : '退役职业名宿'} · ${p.debutYear} 出道`);
  }
  return parts.join(' · ');
}

const GAME_CN_NAME = {
  cs2: 'CS2',
  lol: '英雄联盟',
  dota2: 'Dota 2',
  valorant: '无畏契约',
  sc: '星际争霸',
  wc3: '魔兽争霸 III',
  pubg: 'PUBG',
  apex: 'Apex Legends',
  ow: '守望先锋',
  fgc: '格斗游戏',
};

async function readJsonSafe(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch {
    return null;
  }
}

async function scanExistingStaticPortraits() {
  const map = new Map();
  try {
    const files = await fs.readdir(PORTRAIT_DIR);
    for (const f of files) {
      const m = f.match(/^(\d+)\.(jpg|jpeg|png|webp)$/i);
      if (m) map.set(Number(m[1]), f);
    }
  } catch {
    // ignore
  }
  return map;
}

async function main() {
  const overrideMap = buildOverrideMap();
  const existingStaticPortraits = await scanExistingStaticPortraits();

  // 1. 逐 wiki 解析全部已缓存选手
  const rawByGame = Object.fromEntries(GAMES.map((g) => [g, []]));
  const seenKeys = new Set();

  for (const src of WIKI_SOURCES) {
    const rawCache = await readJsonSafe(path.join(CACHE_ROOT, src.wiki, 'players_raw.json'));
    const earningsCache = await readJsonSafe(path.join(CACHE_ROOT, src.wiki, 'earnings_top.json'));
    if (!rawCache?.players) {
      console.warn(`[${src.wiki}] 尚无 players_raw.json 缓存，跳过`);
      continue;
    }

    const earningsMap = new Map();
    for (const row of earningsCache?.rows || []) {
      earningsMap.set(row.slug.toLowerCase().replace(/_/g, ' '), row);
      earningsMap.set(row.displayName.toLowerCase(), row);
    }

    for (const [reqTitle, entry] of Object.entries(rawCache.players)) {
      if (!entry || entry.missing || !entry.section0) continue;
      const wikitext = entry.section0;
      const categories = entry.categories || [];
      const title = entry.title || reqTitle;
      const slug = title.replace(/ /g, '_');

      // 只保留真正的选手页（包含 Infobox player 或在人工校准表里）
      const override =
        overrideMap.get(`${src.wiki}::${normLookupKey(slug)}`) ||
        overrideMap.get(`${src.wiki}::${normLookupKey(reqTitle)}`) ||
        overrideMap.get(`game:${src.game}::${normLookupKey(slug)}`) ||
        overrideMap.get(`game:${src.game}::${normLookupKey(reqTitle)}`);

      const isPlayerInfobox = /\{\{\s*Infobox\s+player\b/i.test(wikitext);
      if (!isPlayerInfobox && !override) continue;

      // 跳过纯解说/纯教练且非校准选手的页面
      const rawRoles = extractInfoboxField(wikitext, 'roles', 'role', 'race');
      if (!override && /^(coach|caster|analyst|host|observer|manager|owner)$/i.test(rawRoles.trim())) {
        continue;
      }

      const idRaw = stripWikiMarkup(extractInfoboxField(wikitext, 'id')) || title.replace(/\s*\([^)]+\)\s*$/, '');
      const handle = override?.handle || idRaw;
      if (!handle || handle.length > 36) continue;

      // 按同游戏 + 规范名去重（如 Xiaohai 与 Xiao Hai），确保校准条目优先
      const dedupeKey = `${src.game}::${normLookupKey(handle)}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const countryPair = override
        ? [override.countryCode, override.countryName]
        : parseCountry(extractInfoboxField(wikitext, 'country', 'country1'), categories);
      if (!countryPair) continue;

      const romanName = stripWikiMarkup(extractInfoboxField(wikitext, 'romanized_name'));
      const nativeName = stripWikiMarkup(extractInfoboxField(wikitext, 'name'));
      const realName = override?.realName || romanName || nativeName || handle;

      const rawStatus = extractInfoboxField(wikitext, 'status').toLowerCase();
      const catLow = categories.join(' ').toLowerCase();
      const active =
        override !== undefined
          ? override.active
          : rawStatus
            ? !/retired|inactive|banned|passed|deceased/.test(rawStatus)
            : !catLow.includes('retired players');

      const lpImageFile = parseImageFile(wikitext);
      const rawTeam = extractInfoboxField(wikitext, 'team');
      const { debutYear: parsedDebut, resolvedTeam, historyTeams } = parseCareerTimeline(wikitext, rawTeam);
      const finalTeamRaw = override?.team || resolvedTeam || inferClubFromContext(wikitext, lpImageFile);
      const club = normalizeClub(finalTeamRaw);
      const careerClubs = collectCareerClubs(club.team, historyTeams, wikitext, override?.pastClubs);

      const role = override?.role || formatRoleDisplay(src.game, rawRoles, categories);
      const roleArchetype = override?.roleArchetype || classifyRoleArchetype(src.game, `${rawRoles} ${role}`, categories);
      const earnRow =
        earningsMap.get(title.toLowerCase()) ||
        earningsMap.get(handle.toLowerCase()) ||
        null;

      const { majorHits, hasMvp } = extractWikitextHonorSignals(wikitext, src.wiki);
      const earningsUsd = override?.earningsUsd ?? earnRow?.earningsUsd ?? 0;
      const goldMedals = earnRow?.gold ?? 0;
      const silverMedals = earnRow?.silver ?? 0;
      const bronzeMedals = earnRow?.bronze ?? 0;
      const majorTitles = override?.majorTitles ?? majorHits;
      const sTierTitles = override?.sTierTitles ?? Math.max(majorTitles, Math.round(goldMedals * 0.45));
      const debutYear = override?.debutYear ?? parsedDebut;
      const pageLength = entry.length || wikitext.length;
      const hasPortrait = Boolean(existingStaticPortraits.get(stablePlayerId(src.wiki, slug)) || lpImageFile);
      // 方案 A 质量护栏：仅剔除极短空壳词条（LoL/Valorant 采用 LPDB 自动模板，真实职业选手页源码常在 350~800 字节）
      if (!override && pageLength < 220 && earningsUsd <= 0 && !hasPortrait) {
        continue;
      }

      const id = stablePlayerId(src.wiki, slug);
      const staticPortraitFile = existingStaticPortraits.get(id);

      rawByGame[src.game].push({
        id,
        wiki: src.wiki,
        slug,
        handle,
        realName,
        game: src.game,
        tier: src.tier,
        countryCode: countryPair[0],
        countryName: countryPair[1],
        role,
        roleArchetype,
        team: club.team,
        teamShort: club.teamShort,
        teamColor: club.teamColor,
        clubs: careerClubs,
        active,
        debutYear,
        earningsUsd,
        goldMedals,
        silverMedals,
        bronzeMedals,
        majorTitles,
        sTierTitles,
        hasMvp,
        pageLength,
        lpImageFile,
        portraitFile: staticPortraitFile,
        hasPortrait: Boolean(staticPortraitFile || lpImageFile),
        override,
        liquipediaUrl: `https://liquipedia.net/${src.wiki}/${encodeURIComponent(slug)}`,
      });
    }
  }

  // 2. 在每个游戏项目内部归一化计算历史地位分、定级 9 档稀有度与六维
  const finalPlayers = [];

  for (const game of GAMES) {
    const list = rawByGame[game];
    if (list.length === 0) continue;

    // 计算项目内奖金排名与词条长度排名，避免 Dota 2 奖金通胀影响其他项目
    const sortedByEarn = [...list].sort((a, b) => b.earningsUsd - a.earningsUsd);
    const earnRankMap = new Map(sortedByEarn.map((p, i) => [p.id, i]));
    const sortedByLen = [...list].sort((a, b) => b.pageLength - a.pageLength);
    const lenRankMap = new Map(sortedByLen.map((p, i) => [p.id, i]));

    const n = list.length;
    for (const p of list) {
      const earnPct = p.earningsUsd > 0 ? 1 - earnRankMap.get(p.id) / n : 0;
      const lenPct = 1 - lenRankMap.get(p.id) / n;
      const medalScore = Math.min(1, Math.log10(p.goldMedals * 2 + p.silverMedals + 1) / Math.log10(90));
      const majorScore = Math.min(1, p.majorTitles / 3);
      const portraitBoost = p.hasPortrait ? 0.04 : 0;

      // 项目内综合历史地位分（0..1+）
      p.prestigeScore =
        lenPct * 0.42 +
        earnPct * 0.30 +
        medalScore * 0.14 +
        majorScore * 0.14 +
        portraitBoost +
        (p.override ? 0.25 : 0);
    }

    list.sort((a, b) => b.prestigeScore - a.prestigeScore);

    // 按项目精选上限截断，保证 T0 (~69%) / T1 (~31%) 黄金比例且优先保留最有含金量与有头像的选手
    const cap = GAME_FINAL_CAP[game] || 400;
    const trimmed = list.slice(0, cap);
    const trimmedN = trimmed.length;

    // 项目内生涯卡按 7 档金字塔分配（N -> SP），SSP 专留给顶级传奇的纪念巅峰年份卡（edition: 'prime'）
    trimmed.forEach((p, idx) => {
      const gamePct = 1 - idx / Math.max(1, trimmedN);
      const earnPct = p.earningsUsd > 0 ? 1 - earnRankMap.get(p.id) / n : 0;

      let rarity = p.override?.rarity;
      if (!rarity) {
        const ratio = idx / Math.max(1, trimmedN);
        // 方案 A 大卡池高含金量金字塔：SP/UR/SSR 维持塔尖稀缺度，二三线与半职业主要充实 R/UC/N 基底
        if (ratio < 0.0055) rarity = 'SP';
        else if (ratio < 0.022) rarity = 'UR';
        else if (ratio < 0.068) rarity = 'SSR';
        else if (ratio < 0.18) rarity = 'SR';
        else if (ratio < 0.37) rarity = 'R';
        else if (ratio < 0.65) rarity = 'UC';
        else rarity = 'N';
      }

      const stats = p.override?.stats || computeObjectiveStats(p, gamePct, earnPct);
      const rating = computeOverallRating(stats);
      const traits = p.override?.traits || buildAutoTraits({ ...p, rating });
      const signatureHonor = p.override?.signatureHonor || buildAutoSignatureHonor(p, GAME_CN_NAME[game]);
      const bio =
        p.override?.bio ||
        `${p.countryName}${GAME_CN_NAME[game]}${p.active ? '现役职业选手' : '退役职业名宿'}，司职 ${p.role}，${
          p.team !== 'Free Agent' ? `曾效力或代表 ${p.team} 征战职业赛场` : '活跃于国际职业赛场'
        }。`;

      finalPlayers.push({
        id: p.id,
        rank: 0,
        slug: p.slug,
        wiki: p.wiki,
        handle: p.handle,
        realName: p.realName,
        game: p.game,
        tier: p.tier,
        rarity,
        edition: 'career',
        rating,
        percentile: 0,
        countryCode: p.countryCode,
        countryName: p.countryName,
        role: p.role,
        roleArchetype: p.roleArchetype,
        team: p.team,
        teamShort: p.teamShort,
        teamColor: p.teamColor,
        ...(p.clubs.length > 1 ? { clubs: p.clubs } : {}),
        active: p.active,
        debutYear: p.debutYear,
        earningsUsd: p.earningsUsd,
        majorTitles: p.majorTitles,
        sTierTitles: p.sTierTitles,
        signatureHonor,
        bio,
        traits,
        stats,
        portraitFile: p.portraitFile,
        lpImageFile: p.lpImageFile,
        liquipediaUrl: p.liquipediaUrl,
      });
    });
  }

  // 2.5 注入 SSP 纪念巅峰年份卡（edition: 'prime'），自动继承对应传奇选手的本地静态头像
  const baseByKey = new Map();
  for (const p of finalPlayers) {
    baseByKey.set(`${p.wiki}::${normLookupKey(p.slug)}`, p);
    baseByKey.set(`game:${p.game}::${normLookupKey(p.handle)}`, p);
  }
  for (const m of SSP_MOMENT_CARDS) {
    const base =
      baseByKey.get(`${m.wiki}::${normLookupKey(m.slug)}`) ||
      baseByKey.get(`game:${m.game}::${normLookupKey(m.handle)}`);
    const club = normalizeClub(m.team);
    const clubSet = new Set([club.team, ...(m.pastClubs || []).map((c) => normalizeClub(c).team)]);
    if (base?.team && base.team !== 'Free Agent') clubSet.add(base.team);
    if (Array.isArray(base?.clubs)) {
      for (const c of base.clubs) clubSet.add(c);
    }
    clubSet.delete('Free Agent');
    const clubsArr = [...clubSet];
    const id = stablePlayerId(m.wiki, `${m.slug}::ssp::${m.editionYear}`);
    const rating = computeOverallRating(m.stats);

    finalPlayers.push({
      id,
      rank: 0,
      slug: m.slug,
      wiki: m.wiki,
      handle: m.handle,
      realName: m.realName,
      game: m.game,
      tier: base?.tier || (['cs2', 'lol', 'dota2', 'valorant'].includes(m.game) ? 'T0' : 'T1'),
      rarity: 'SSP',
      edition: 'prime',
      editionYear: m.editionYear,
      editionLabel: m.editionLabel,
      rating,
      percentile: 0,
      countryCode: m.countryCode,
      countryName: m.countryName,
      role: m.role,
      roleArchetype: m.roleArchetype,
      team: club.team,
      teamShort: club.teamShort,
      teamColor: club.teamColor,
      ...(clubsArr.length > 1 ? { clubs: clubsArr } : {}),
      active: m.active,
      debutYear: m.debutYear,
      earningsUsd: m.earningsUsd,
      majorTitles: m.majorTitles,
      sTierTitles: m.sTierTitles,
      signatureHonor: m.signatureHonor,
      bio: m.bio,
      traits: m.traits,
      stats: m.stats,
      portraitFile: base?.portraitFile,
      lpImageFile: base?.lpImageFile,
      liquipediaUrl: base?.liquipediaUrl || `https://liquipedia.net/${m.wiki}/${encodeURIComponent(m.slug)}`,
    });
  }

  // 2.6 注入特别收录彩蛋卡（edition: 'easter'），支持专属编号 customRank，不挤占职业选手排位
  for (const e of EASTER_EGG_CARDS) {
    const id = stablePlayerId(e.wiki, `${e.slug}::easter`);
    const club = normalizeClub(e.team);
    const clubSet = new Set([e.team, ...(e.pastClubs || []).map((c) => normalizeClub(c).team)]);
    clubSet.delete('Free Agent');
    const clubsArr = [...clubSet];
    const rating = computeOverallRating(e.stats);
    const staticPortraitFile = existingStaticPortraits.get(id);

    finalPlayers.push({
      id,
      rank: e.customRank || 9999,
      slug: e.slug,
      wiki: e.wiki,
      handle: e.handle,
      realName: e.realName,
      game: e.game,
      tier: ['cs2', 'lol', 'dota2', 'valorant'].includes(e.game) ? 'T0' : 'T1',
      rarity: e.rarity,
      edition: 'easter',
      editionYear: e.editionYear,
      editionLabel: e.editionLabel,
      rating,
      percentile: 99,
      countryCode: e.countryCode,
      countryName: e.countryName,
      role: e.role,
      roleArchetype: e.roleArchetype,
      team: e.team || club.team,
      teamShort: e.teamShort || club.teamShort,
      teamColor: e.teamColor || club.teamColor,
      ...(clubsArr.length > 1 ? { clubs: clubsArr } : {}),
      active: e.active,
      debutYear: e.debutYear,
      earningsUsd: e.earningsUsd,
      majorTitles: e.majorTitles,
      sTierTitles: e.sTierTitles,
      signatureHonor: e.signatureHonor,
      bio: e.bio,
      traits: e.traits,
      stats: e.stats,
      portraitFile: staticPortraitFile,
      lpImageFile: e.lpImageFile,
      liquipediaUrl: e.liquipediaUrl || `https://liquipedia.net/${e.wiki}/${encodeURIComponent(e.slug)}`,
    });
  }

  // 3. 按各游戏项目独立排序编号（每个项目各自从 #1 起算；彩蛋卡保留专属编号，不挤占正式职业排位）
  const rarityOrd = Object.fromEntries(RARITIES.map((r, i) => [r, i]));
  const cmpCard = (a, b) =>
    rarityOrd[b.rarity] - rarityOrd[a.rarity] ||
    b.rating - a.rating ||
    b.majorTitles - a.majorTitles ||
    b.earningsUsd - a.earningsUsd;

  const groupedByGame = new Map();
  for (const p of finalPlayers) {
    if (p.edition === 'easter') continue;
    if (!groupedByGame.has(p.game)) groupedByGame.set(p.game, []);
    groupedByGame.get(p.game).push(p);
  }
  for (const list of groupedByGame.values()) {
    list.sort(cmpCard);
    const gTotal = list.length;
    list.forEach((p, idx) => {
      p.rank = idx + 1;
      p.percentile = Number((((gTotal - p.rank) / Math.max(1, gTotal)) * 100).toFixed(2));
    });
  }

  finalPlayers.sort((a, b) => cmpCard(a, b) || a.rank - b.rank);
  const total = finalPlayers.length;

  // 4. 按稀有度切片写出静态分片（先清理旧 pool_*.json）
  await fs.mkdir(DATA_DIR, { recursive: true });
  const existingDataFiles = await fs.readdir(DATA_DIR);
  for (const f of existingDataFiles) {
    if (/^pool_.*\.json$/.test(f)) {
      await fs.unlink(path.join(DATA_DIR, f));
    }
  }

  const byRarity = Object.fromEntries(RARITIES.map((r) => [r, []]));
  const gameCounts = Object.fromEntries(GAMES.map((g) => [g, 0]));
  const countryStats = new Map();
  const clubStats = new Map();
  const roleArchStats = { sniper: 0, entry: 0, support: 0, solo: 0 };
  let activeCount = 0;
  let retiredCount = 0;
  let worldChampCount = 0;
  let withImageCount = 0;
  let staticPortraitCount = 0;

  for (const p of finalPlayers) {
    byRarity[p.rarity].push(p);
    gameCounts[p.game] += 1;
    roleArchStats[p.roleArchetype] = (roleArchStats[p.roleArchetype] || 0) + 1;
    if (p.active) activeCount += 1;
    else retiredCount += 1;
    if (p.majorTitles > 0) worldChampCount += 1;
    if (p.lpImageFile || p.portraitFile) withImageCount += 1;
    if (p.portraitFile) staticPortraitCount += 1;

    const statCode = ['TW', 'HK', 'MO'].includes(p.countryCode) ? 'CN' : p.countryCode;
    const statName = statCode === 'CN' ? '中国' : p.countryName;
    const cKey = `${statCode}|${statName}`;
    countryStats.set(cKey, (countryStats.get(cKey) || 0) + 1);
    const pClubs = p.clubs && p.clubs.length > 0 ? p.clubs : p.team && p.team !== 'Free Agent' ? [p.team] : [];
    for (const cName of pClubs) {
      if (cName && cName !== 'Free Agent') {
        clubStats.set(cName, (clubStats.get(cName) || 0) + 1);
      }
    }
  }

  const shardFiles = [];
  const rarityShards = {};
  const rarityCounts = {};
  const idIndexMap = {};

  for (const r of RARITIES) {
    const bucket = byRarity[r];
    rarityCounts[r] = bucket.length;
    rarityShards[r] = [];

    if (bucket.length <= SHARD_MAX_ROWS) {
      const filename = `pool_${r.toLowerCase()}.json`;
      const shardIdx = shardFiles.length;
      shardFiles.push(filename);
      rarityShards[r].push(filename);
      for (const p of bucket) idIndexMap[String(p.id)] = shardIdx;
      await fs.writeFile(path.join(DATA_DIR, filename), JSON.stringify({ rarity: r, players: bucket }), 'utf8');
    } else {
      const chunks = Math.ceil(bucket.length / SHARD_MAX_ROWS);
      for (let c = 0; c < chunks; c++) {
        const slice = bucket.slice(c * SHARD_MAX_ROWS, (c + 1) * SHARD_MAX_ROWS);
        const filename = `pool_${r.toLowerCase()}_${c}.json`;
        const shardIdx = shardFiles.length;
        shardFiles.push(filename);
        rarityShards[r].push(filename);
        for (const p of slice) idIndexMap[String(p.id)] = shardIdx;
        await fs.writeFile(path.join(DATA_DIR, filename), JSON.stringify({ rarity: r, players: slice }), 'utf8');
      }
    }
  }

  await fs.writeFile(
    path.join(DATA_DIR, 'id_index.json'),
    JSON.stringify({ shards: shardFiles, map: idIndexMap }),
    'utf8',
  );

  const manifest = {
    v: 4,
    updatedAt: new Date().toISOString().slice(0, 10),
    source: 'Liquipedia (CC-BY-SA 3.0)',
    isSeedPrototype: false,
    totalCorpus: total,
    staticPortraitCount,
    withImageCount,
    gameCounts,
    rarityCounts,
    rarityShards,
    shardFiles,
  };
  await fs.writeFile(path.join(DATA_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

  // 5. 生成用于拍板“国家包 / 俱乐部包门槛”的精准统计报告
  const topCountries = [...countryStats.entries()]
    .map(([k, count]) => {
      const [code, name] = k.split('|');
      return { code, name, count };
    })
    .sort((a, b) => b.count - a.count);

  const topClubs = [...clubStats.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const report = {
    generatedAt: new Date().toISOString(),
    totalPlayers: total,
    withAnyPortrait: withImageCount,
    staticPortraits: staticPortraitCount,
    t0Total: gameCounts.cs2 + gameCounts.lol + gameCounts.dota2 + gameCounts.valorant,
    t1Total: total - (gameCounts.cs2 + gameCounts.lol + gameCounts.dota2 + gameCounts.valorant),
    gameCounts,
    rarityCounts,
    activeCount,
    retiredCount,
    worldChampCount,
    roleArchetypeCounts: roleArchStats,
    topCountries: topCountries.slice(0, 35),
    topClubs: topClubs.slice(0, 40),
    sspMoments: byRarity.SSP.map((p) => `#${p.rank} [${p.game.toUpperCase()}] ${p.handle} · ${p.editionLabel} (${p.rating})`),
  };

  await fs.writeFile(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');

  console.log('\n================ EsportsCards 全量卡池统计报告 ================');
  console.log(`总收录卡面：${total.toLocaleString()} 张（T0: ${report.t0Total} [${((report.t0Total / total) * 100).toFixed(1)}%] / T1: ${report.t1Total} [${((report.t1Total / total) * 100).toFixed(1)}%]）`);
  console.log(`有真实头像线索：${withImageCount.toLocaleString()} 张 (${((withImageCount / total) * 100).toFixed(1)}%) · 已本地静态缓存：${staticPortraitCount}`);
  console.log(`现役：${activeCount} · 退役名宿：${retiredCount} · 世界冠军：${worldChampCount}`);
  console.log('各项目分布：', gameCounts);
  console.log('8 档稀有度：', rarityCounts);
  console.log('职责归类：', roleArchStats);
  console.log('Top 20 国家/地区：', topCountries.slice(0, 20).map((c) => `${c.name}(${c.code}):${c.count}`).join(', '));
  console.log('Top 20 俱乐部：', topClubs.slice(0, 20).map((c) => `${c.name}:${c.count}`).join(', '));
  console.log('SSP 纪念巅峰卡：', report.sspMoments.join(' | '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
