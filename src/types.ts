export type Rarity = 'N' | 'UC' | 'R' | 'SR' | 'SSR' | 'UR' | 'SP' | 'SSP';

export type GameId =
  | 'cs2'
  | 'lol'
  | 'dota2'
  | 'valorant'
  | 'sc'
  | 'wc3'
  | 'pubg'
  | 'apex'
  | 'ow'
  | 'fgc';

export type GameTier = 'T0' | 'T1';

export type PackId = 'basic' | 'plus' | 'rare' | 'ten' | 'gold';

export type ThemeCategory = 'game' | 'champion' | 'country' | 'club' | 'role' | 'status';

/** 统一卡包选中键：标准包为 `std:basic`，专项主题包为 `theme:country_cn` */
export type PackSelectionKey = `std:${PackId}` | `theme:${string}`;

export type StatKey = 'trophy' | 'peak' | 'skill' | 'intl' | 'dominance' | 'fame';

export type CardEdition = 'career' | 'prime' | 'easter';

/**
 * 重复抽卡自动累进解锁的卡面工艺等级（精简为 3 档高区分度工艺）：
 * 0 = 经典哑光 (×1)
 * 1 = 永久全息闪面 (×2~3)
 * 2 = 棱镜彩闪 (×4+)
 */
export type CraftTier = 0 | 1 | 2;

export interface TraitTag {
  label: string;
  tone?: 'gold' | 'crimson' | 'cyan' | 'neutral';
}

export type RoleArchetype = 'sniper' | 'entry' | 'support' | 'solo';

export interface PlayerCard {
  id: number;
  rank: number;
  slug: string;
  wiki?: string;
  handle: string;
  realName: string;
  game: GameId;
  tier: GameTier;
  rarity: Rarity;
  edition: CardEdition;
  editionYear?: number;
  editionLabel?: string;
  rating: number;
  percentile: number;
  countryCode: string;
  countryName: string;
  role: string;
  roleArchetype?: RoleArchetype;
  team: string;
  teamShort: string;
  teamColor: string;
  clubs?: string[];
  active: boolean;
  debutYear: number;
  earningsUsd: number;
  majorTitles: number;
  sTierTitles: number;
  signatureHonor: string;
  bio: string;
  traits: TraitTag[];
  stats: Record<StatKey, number>;
  portraitFile?: string;
  lpImageFile?: string;
  liquipediaUrl: string;
}

export interface RosterManifest {
  v: number;
  updatedAt: string;
  source: string;
  isSeedPrototype?: boolean;
  totalCorpus: number;
  staticPortraitCount: number;
  withImageCount?: number;
  gameCounts: Record<GameId, number>;
  rarityCounts: Record<Rarity, number>;
  rarityShards: Record<Rarity, string[]>;
  shardFiles: string[];
}

export interface ThemePackMeta {
  id: string;
  category: ThemeCategory;
  name: string;
  enName: string;
  badge: string;
  subtitle: string;
  cardCount: number;
  guarantee: Rarity;
  unlockLevel: number;
  poolSize: number;
  accentFrom: string;
  accentTo: string;
  foilHighlight: string;
  countryCode?: string;
  file: string;
}

export interface ThemeManifest {
  v: number;
  updatedAt: string;
  totalThemes: number;
  categoryCounts: Record<ThemeCategory, number>;
  themes: ThemePackMeta[];
}

export interface ThemePoolPayload {
  id: string;
  poolSize: number;
  byRarity: Record<Rarity, number[]>;
}

/** 供 BoosterPack / PackClaimOverlay / ChestModal 复用的通用卡包视觉描述符 */
export interface PackVisualSpec {
  key: PackSelectionKey;
  kind: 'standard' | 'theme';
  packId?: PackId;
  themeId?: string;
  category?: ThemeCategory;
  name: string;
  enName: string;
  subtitle: string;
  badge: string;
  cardCount: number;
  accentFrom: string;
  accentTo: string;
  foilHighlight: string;
  isGold?: boolean;
  countryCode?: string;
}

export interface RawShardPayload {
  rarity: Rarity;
  players: PlayerCard[];
}

export interface IdIndexPayload {
  shards: string[];
  map: Record<string, number>;
}

export interface OwnedCardRecord {
  id: number;
  count: number;
  firstAt: number;
  lastAt: number;
  favorite: boolean;
}

export interface MarketStock {
  cycleId: number;
  claimed: Record<PackId, number>;
  /** 本 15 分钟周期轮换上架的专项主题包 ID 列表 */
  featuredThemes: string[];
  claimedThemes: Record<string, number>;
}

export interface SaveState {
  version: number;
  level: number;
  xp: number;
  chests: number;
  /** 记录已发过的一次性成长里程碑宝箱，确保 LV.5 / LV.10 必领核心大包 */
  milestonesClaimed: number[];
  packsOpened: number;
  packsOpenedByType: Record<PackId, number>;
  themePacksOpened: number;
  inventory: Record<PackId, number>;
  themeInventory: Record<string, number>;
  collection: Record<number, OwnedCardRecord>;
  lastFreeClaimAt: number;
  market: MarketStock;
  redeemedGifts: number;
  sharedCards: number;
  pityR: number;
  pitySR: number;
  pityUR: number;
  soundEnabled: boolean;
}

export type RevealMode = 'step' | 'highlights';

export interface PullSummaryClue {
  kind: 'game' | 'team' | 'craft' | 'rank';
  badge: string;
  title: string;
  detail: string;
  filterQuery?: string;
}
