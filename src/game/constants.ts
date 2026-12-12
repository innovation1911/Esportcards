import type {
  CraftTier,
  GameId,
  GameTier,
  PackId,
  PackSelectionKey,
  PackVisualSpec,
  Rarity,
  StatKey,
  ThemeCategory,
  ThemePackMeta,
} from '../types';

export const RARITIES: Rarity[] = ['N', 'UC', 'R', 'SR', 'SSR', 'UR', 'SP', 'SSP'];

export const RARITY_ORDER: Record<Rarity, number> = {
  N: 0,
  UC: 1,
  R: 2,
  SR: 3,
  SSR: 4,
  UR: 5,
  SP: 6,
  SSP: 7,
};

export interface RarityMeta {
  id: Rarity;
  label: string;
  title: string;
  enTitle: string;
  xp: number;
  dupBonusXp: number;
  color: string;
  secondaryColor: string;
  glow: string;
  badgeBg: string;
  borderGradient: string;
  walkout: boolean;
  dramatic: boolean;
}

export const RARITY_META: Record<Rarity, RarityMeta> = {
  N: {
    id: 'N',
    label: 'N',
    title: '新秀',
    enTitle: 'ROOKIE',
    xp: 2,
    dupBonusXp: 1,
    color: '#9ca3af',
    secondaryColor: '#6b7280',
    glow: 'rgba(156, 163, 175, 0.25)',
    badgeBg: 'linear-gradient(135deg, #525965, #2f343d)',
    borderGradient: 'linear-gradient(145deg, rgba(160,168,180,0.42), rgba(75,82,94,0.22), rgba(160,168,180,0.35))',
    walkout: false,
    dramatic: false,
  },
  UC: {
    id: 'UC',
    label: 'UC',
    title: '职业',
    enTitle: 'PRO',
    xp: 3,
    dupBonusXp: 2,
    color: '#34d399',
    secondaryColor: '#059669',
    glow: 'rgba(52, 211, 153, 0.32)',
    badgeBg: 'linear-gradient(135deg, #34d399, #047857)',
    borderGradient: 'linear-gradient(145deg, rgba(52,211,153,0.55), rgba(16,185,129,0.22), rgba(110,231,183,0.45))',
    walkout: false,
    dramatic: false,
  },
  R: {
    id: 'R',
    label: 'R',
    title: '主力',
    enTitle: 'STARTER',
    xp: 5,
    dupBonusXp: 3,
    color: '#38bdf8',
    secondaryColor: '#0284c7',
    glow: 'rgba(56, 189, 248, 0.42)',
    badgeBg: 'linear-gradient(135deg, #38bdf8, #0369a1)',
    borderGradient: 'linear-gradient(145deg, rgba(56,189,248,0.68), rgba(2,132,199,0.28), rgba(125,211,252,0.58))',
    walkout: false,
    dramatic: false,
  },
  SR: {
    id: 'SR',
    label: 'SR',
    title: '明星',
    enTitle: 'ALL-STAR',
    xp: 8,
    dupBonusXp: 5,
    color: '#c084fc',
    secondaryColor: '#7e22ce',
    glow: 'rgba(192, 132, 252, 0.52)',
    badgeBg: 'linear-gradient(135deg, #c084fc, #6b21a8)',
    borderGradient: 'linear-gradient(145deg, rgba(192,132,252,0.78), rgba(126,34,206,0.34), rgba(233,213,255,0.68))',
    walkout: false,
    dramatic: false,
  },
  SSR: {
    id: 'SSR',
    label: 'SSR',
    title: '冠军核心',
    enTitle: 'CHAMPION',
    xp: 14,
    dupBonusXp: 8,
    color: '#f5c84c',
    secondaryColor: '#b47d18',
    glow: 'rgba(245, 200, 76, 0.68)',
    badgeBg: 'linear-gradient(135deg, #fde68a, #d4a024, #92610c)',
    borderGradient: 'linear-gradient(145deg, #fef08a, #c89422 45%, #fde68a 75%, #8a5e0d)',
    walkout: true,
    dramatic: true,
  },
  UR: {
    id: 'UR',
    label: 'UR',
    title: '大赛霸主',
    enTitle: 'SUPERSTAR',
    xp: 20,
    dupBonusXp: 12,
    color: '#fb7185',
    secondaryColor: '#be123c',
    glow: 'rgba(251, 113, 133, 0.74)',
    badgeBg: 'linear-gradient(135deg, #fda4af, #e11d48, #f59e0b)',
    borderGradient: 'linear-gradient(145deg, #fecdd3, #e11d48 42%, #fbbf24 74%, #9f1239)',
    walkout: true,
    dramatic: true,
  },
  SP: {
    id: 'SP',
    label: 'SP',
    title: '殿堂传奇',
    enTitle: 'LEGEND',
    xp: 28,
    dupBonusXp: 18,
    color: '#2dd4bf',
    secondaryColor: '#0f766e',
    glow: 'rgba(45, 212, 191, 0.82)',
    badgeBg: 'linear-gradient(135deg, #99f6e4, #0ea5e9, #f5c84c)',
    borderGradient: 'linear-gradient(145deg, #ccfbf1, #14b8a6 38%, #f5c84c 72%, #0e7490)',
    walkout: true,
    dramatic: true,
  },
  SSP: {
    id: 'SSP',
    label: 'SSP',
    title: '纪念巅峰',
    enTitle: 'MOMENT',
    xp: 42,
    dupBonusXp: 26,
    color: '#fef08a',
    secondaryColor: '#d97706',
    glow: 'rgba(254, 240, 138, 0.96)',
    badgeBg: 'linear-gradient(135deg, #fffbeb, #fde047, #f472b6, #38bdf8, #f59e0b)',
    borderGradient: 'linear-gradient(135deg, #fffbeb, #f6c945 25%, #f472b6 50%, #38bdf8 75%, #fde047)',
    walkout: true,
    dramatic: true,
  },
};

export interface GameMeta {
  id: GameId;
  name: string;
  short: string;
  tier: GameTier;
  genre: string;
  color: string;
  accentBg: string;
  wikiSlug: string;
}

export const GAME_ORDER: GameId[] = [
  'cs2',
  'lol',
  'dota2',
  'valorant',
  'sc',
  'wc3',
  'pubg',
  'apex',
  'ow',
  'fgc',
];

export const GAME_META: Record<GameId, GameMeta> = {
  cs2: {
    id: 'cs2',
    name: 'Counter-Strike',
    short: 'CS2',
    tier: 'T0',
    genre: 'FPS',
    color: '#f59e0b',
    accentBg: 'linear-gradient(135deg, #f59e0b, #b45309)',
    wikiSlug: 'counterstrike',
  },
  lol: {
    id: 'lol',
    name: 'League of Legends',
    short: 'LoL',
    tier: 'T0',
    genre: 'MOBA',
    color: '#c89b3c',
    accentBg: 'linear-gradient(135deg, #e2c275, #8a6421)',
    wikiSlug: 'leagueoflegends',
  },
  dota2: {
    id: 'dota2',
    name: 'Dota 2',
    short: 'DOTA2',
    tier: 'T0',
    genre: 'MOBA',
    color: '#ef4444',
    accentBg: 'linear-gradient(135deg, #ef4444, #991b1b)',
    wikiSlug: 'dota2',
  },
  valorant: {
    id: 'valorant',
    name: 'VALORANT',
    short: 'VAL',
    tier: 'T0',
    genre: 'FPS',
    color: '#ff4655',
    accentBg: 'linear-gradient(135deg, #ff4655, #9f1239)',
    wikiSlug: 'valorant',
  },
  sc: {
    id: 'sc',
    name: 'StarCraft I & II',
    short: 'SC',
    tier: 'T1',
    genre: 'RTS',
    color: '#38bdf8',
    accentBg: 'linear-gradient(135deg, #38bdf8, #1d4ed8)',
    wikiSlug: 'starcraft2',
  },
  wc3: {
    id: 'wc3',
    name: 'Warcraft III',
    short: 'WC3',
    tier: 'T1',
    genre: 'RTS',
    color: '#eab308',
    accentBg: 'linear-gradient(135deg, #facc15, #854d0e)',
    wikiSlug: 'warcraft',
  },
  pubg: {
    id: 'pubg',
    name: 'PUBG',
    short: 'PUBG',
    tier: 'T1',
    genre: 'BR',
    color: '#f97316',
    accentBg: 'linear-gradient(135deg, #fb923c, #9a3412)',
    wikiSlug: 'pubg',
  },
  apex: {
    id: 'apex',
    name: 'Apex Legends',
    short: 'APEX',
    tier: 'T1',
    genre: 'BR',
    color: '#dc2626',
    accentBg: 'linear-gradient(135deg, #f87171, #7f1d1d)',
    wikiSlug: 'apexlegends',
  },
  ow: {
    id: 'ow',
    name: 'Overwatch',
    short: 'OW',
    tier: 'T1',
    genre: 'FPS',
    color: '#fb923c',
    accentBg: 'linear-gradient(135deg, #fdba74, #c2410c)',
    wikiSlug: 'overwatch',
  },
  fgc: {
    id: 'fgc',
    name: 'Fighting Games',
    short: 'FGC',
    tier: 'T1',
    genre: 'FGC',
    color: '#a855f7',
    accentBg: 'linear-gradient(135deg, #c084fc, #6b21a8)',
    wikiSlug: 'fighters',
  },
};

export const THEME_CATEGORY_META: Record<ThemeCategory, { label: string; desc: string }> = {
  champion: { label: '世界冠军', desc: '历届世界赛冠军殿堂' },
  game: { label: '游戏项目', desc: '10 大电竞项目定向包' },
  country: { label: '国家选手', desc: '16 大电竞强国代表队' },
  club: { label: '豪门俱乐部', desc: '26 家顶级俱乐部（含名宿）' },
  role: { label: '赛场职责', desc: '狙击 / 突破 / 辅助 / 单人' },
  status: { label: '现役与名宿', desc: '现役先锋与退役传奇' },
};

export const STAT_LABELS: { key: StatKey; label: string; en: string }[] = [
  { key: 'trophy', label: '荣誉', en: 'TRP' },
  { key: 'peak', label: '巅峰', en: 'PEK' },
  { key: 'skill', label: '战力', en: 'SKL' },
  { key: 'intl', label: '外战', en: 'INT' },
  { key: 'dominance', label: '统治', en: 'DOM' },
  { key: 'fame', label: '声望', en: 'FAM' },
];

export interface CraftTierMeta {
  tier: CraftTier;
  minCount: number;
  label: string;
  enLabel: string;
  shortBadge: string;
  desc: string;
  color: string;
}

export const CRAFT_TIERS: CraftTierMeta[] = [
  {
    tier: 0,
    minCount: 1,
    label: '经典哑光',
    enLabel: 'BASE EDITION',
    shortBadge: '',
    desc: '×1 · 哑光基础',
    color: '#9ca3af',
  },
  {
    tier: 1,
    minCount: 2,
    label: '永久全息',
    enLabel: 'HOLO FOIL',
    shortBadge: '✦ 全息',
    desc: '×2 · 全息扫光',
    color: '#f5c84c',
  },
  {
    tier: 2,
    minCount: 4,
    label: '棱镜彩闪',
    enLabel: 'PRISMATIC',
    shortBadge: '◈ 棱镜',
    desc: '×4 · 棱镜彩闪',
    color: '#f472b6',
  },
];

export function getCraftTier(count: number): CraftTier {
  if (count >= 4) return 2;
  if (count >= 2) return 1;
  return 0;
}

export function getCraftMeta(tier: CraftTier): CraftTierMeta {
  return CRAFT_TIERS[tier] ?? CRAFT_TIERS[0];
}

export interface PackMeta {
  id: PackId;
  name: string;
  enName: string;
  subtitle: string;
  cardCount: number;
  guarantee?: Rarity;
  goldOnly?: boolean;
  unlockLevel: number;
  marketLimit: number;
  accentFrom: string;
  accentTo: string;
  foilHighlight: string;
  badge: string;
}

export const PACK_ORDER: PackId[] = ['basic', 'plus', 'rare', 'ten', 'gold'];

export const PACK_META: Record<PackId, PackMeta> = {
  basic: {
    id: 'basic',
    name: '预选赛包',
    enName: 'QUALIFIER PACK',
    subtitle: '3 张 · 定时补给',
    cardCount: 3,
    unlockLevel: 1,
    marketLimit: 0,
    accentFrom: '#475569',
    accentTo: '#0f172a',
    foilHighlight: '#cbd5e1',
    badge: 'QUALIFIER',
  },
  plus: {
    id: 'plus',
    name: '联赛包',
    enName: 'PRO LEAGUE PACK',
    subtitle: '5 张 · 保底 R+',
    cardCount: 5,
    guarantee: 'R',
    unlockLevel: 1,
    marketLimit: 2,
    accentFrom: '#0ea5e9',
    accentTo: '#0c2747',
    foilHighlight: '#7dd3fc',
    badge: 'LEAGUE ×5',
  },
  rare: {
    id: 'rare',
    name: '大师赛包',
    enName: 'MASTERS PACK',
    subtitle: '5 张 · 保底 SR+',
    cardCount: 5,
    guarantee: 'SR',
    unlockLevel: 3,
    marketLimit: 1,
    accentFrom: '#9333ea',
    accentTo: '#2e1065',
    foilHighlight: '#e9d5ff',
    badge: 'MASTERS',
  },
  ten: {
    id: 'ten',
    name: '世界赛十连箱',
    enName: 'WORLDS 10× CASE',
    subtitle: '10 张 · 保底 SSR+',
    cardCount: 10,
    guarantee: 'SSR',
    unlockLevel: 5,
    marketLimit: 1,
    accentFrom: '#be123c',
    accentTo: '#3b0a22',
    foilHighlight: '#fda4af',
    badge: 'WORLDS 10×',
  },
  gold: {
    id: 'gold',
    name: '名人堂鎏金包',
    enName: 'HALL OF FAME GOLD',
    subtitle: '3 张 · 全员 SSR+',
    cardCount: 3,
    goldOnly: true,
    unlockLevel: 10,
    marketLimit: 1,
    accentFrom: '#d4a024',
    accentTo: '#422806',
    foilHighlight: '#fef08a',
    badge: 'HOF GOLD',
  },
};

export function standardPackVisual(packId: PackId): PackVisualSpec {
  const m = PACK_META[packId];
  return {
    key: `std:${packId}`,
    kind: 'standard',
    packId,
    name: m.name,
    enName: m.enName,
    subtitle: m.subtitle,
    badge: m.badge,
    cardCount: m.cardCount,
    accentFrom: m.accentFrom,
    accentTo: m.accentTo,
    foilHighlight: m.foilHighlight,
    isGold: packId === 'gold',
  };
}

export function themePackVisual(theme: ThemePackMeta): PackVisualSpec {
  return {
    key: `theme:${theme.id}`,
    kind: 'theme',
    themeId: theme.id,
    category: theme.category,
    name: theme.name,
    enName: theme.enName,
    subtitle: theme.subtitle,
    badge: theme.badge,
    cardCount: theme.cardCount,
    accentFrom: theme.accentFrom,
    accentTo: theme.accentTo,
    foilHighlight: theme.foilHighlight,
    isGold: theme.category === 'champion',
    countryCode: theme.countryCode,
  };
}

export function resolvePackVisual(
  key: PackSelectionKey,
  themeMap: Map<string, ThemePackMeta>,
): PackVisualSpec {
  if (key.startsWith('theme:')) {
    const tid = key.slice(6);
    const meta = themeMap.get(tid);
    if (meta) return themePackVisual(meta);
  }
  const pid = (key.startsWith('std:') ? key.slice(4) : 'basic') as PackId;
  return standardPackVisual(PACK_META[pid] ? pid : 'basic');
}

export const FREE_CLAIM_COOLDOWN_MS = 5 * 60 * 1000;
export const FREE_CLAIM_BASIC_AMOUNT = 3;
export const MARKET_CYCLE_MS = 15 * 60 * 1000;

/** 渐进式防掏空经验曲线：LV.1->2 仅需 18 XP，随后平滑增长，防止开局 5 分钟掏空高阶卡池 */
export function getXpForLevel(level: number): number {
  const lv = Math.max(1, level);
  return Math.min(120, 18 + (lv - 1) * 6);
}

export function formatEarnings(usd: number): string {
  if (!usd || usd <= 0) return '—';
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
  if (usd >= 1_000) return `$${Math.round(usd / 1_000)}K`;
  return `$${usd.toLocaleString()}`;
}

export function getCountryFlagEmoji(code: string): string {
  const clean = (code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return '🌐';
  const base = 0x1f1e6;
  return String.fromCodePoint(
    base + (clean.charCodeAt(0) - 65),
    base + (clean.charCodeAt(1) - 65),
  );
}

export function getStaticPortraitUrl(card: { portraitFile?: string }): string | null {
  if (!card.portraitFile) return null;
  return `./portraits/${card.portraitFile}`;
}

export function getProxyPortraitUrl(card: { wiki?: string; lpImageFile?: string }): string | null {
  if (!card.wiki || !card.lpImageFile) return null;
  return `./api/lp-img?wiki=${encodeURIComponent(card.wiki)}&file=${encodeURIComponent(card.lpImageFile)}`;
}

export function getPortraitUrl(card: { portraitFile?: string; wiki?: string; lpImageFile?: string }): string | null {
  return getStaticPortraitUrl(card) || getProxyPortraitUrl(card);
}
