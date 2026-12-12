import {
  FREE_CLAIM_COOLDOWN_MS,
  GAME_META,
  getCraftMeta,
  getCraftTier,
  getXpForLevel,
  MARKET_CYCLE_MS,
  PACK_META,
  RARITIES,
  RARITY_META,
  RARITY_ORDER,
} from './constants';
import {
  cacheOwnedCards,
  loadRandomShardForRarity,
  loadThemePool,
  resolveCardsByIds,
  type LoadedRoster,
} from './roster';
import type {
  CraftTier,
  PackId,
  PlayerCard,
  PullSummaryClue,
  Rarity,
  SaveState,
  ThemeCategory,
  ThemePackMeta,
} from '../types';

const STORAGE_KEY = 'esportscards_save_v2';

export function getCurrentMarketCycle(now = Date.now()): number {
  return Math.floor(now / MARKET_CYCLE_MS);
}

function deterministicShuffle<T>(items: T[], seedInit: number): T[] {
  const pool = [...items];
  let seed = seedInit >>> 0;
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}

/**
 * 每 15 分钟确定性轮换上架的 7 类专项主题包组合（共 9 槽）：
 * - 游戏项目包 ×2
 * - 国家选手包 ×2
 * - 豪门俱乐部包 ×2
 * - 职责包 ×1
 * - 现役 / 退役包 ×1
 * - 世界冠军包 ×1（高阶荣誉常驻槽，需 LV.8 解锁领取）
 */
export function pickFeaturedThemesForCycle(cycleId: number, themes: ThemePackMeta[]): string[] {
  if (themes.length === 0) return [];
  const byCat: Record<ThemeCategory, ThemePackMeta[]> = {
    game: [],
    champion: [],
    country: [],
    club: [],
    role: [],
    status: [],
  };
  for (const t of themes) byCat[t.category]?.push(t);

  const pick = (cat: ThemeCategory, count: number, salt: number) =>
    deterministicShuffle(byCat[cat], cycleId * 2654435761 + salt)
      .slice(0, count)
      .map((t) => t.id);

  return [
    ...pick('champion', 1, 11),
    ...pick('game', 2, 23),
    ...pick('country', 2, 37),
    ...pick('club', 2, 53),
    ...pick('role', 1, 71),
    ...pick('status', 1, 97),
  ];
}

/** 防掏空新手起步存档：LV.1 仅给 预选赛包 ×5 + 联赛包 ×1，靠开包攒经验升级解锁十连箱与鎏金包 */
export function createInitialSave(themes: ThemePackMeta[] = [], now = Date.now()): SaveState {
  const cycleId = getCurrentMarketCycle(now);
  return {
    version: 2,
    level: 1,
    xp: 0,
    chests: 0,
    milestonesClaimed: [],
    packsOpened: 0,
    packsOpenedByType: { basic: 0, plus: 0, rare: 0, ten: 0, gold: 0 },
    themePacksOpened: 0,
    inventory: {
      basic: 5,
      plus: 1,
      rare: 0,
      ten: 0,
      gold: 0,
    },
    themeInventory: {},
    collection: {},
    lastFreeClaimAt: now - FREE_CLAIM_COOLDOWN_MS,
    market: {
      cycleId,
      claimed: { basic: 0, plus: 0, rare: 0, ten: 0, gold: 0 },
      featuredThemes: pickFeaturedThemesForCycle(cycleId, themes),
      claimedThemes: {},
    },
    redeemedGifts: 0,
    sharedCards: 0,
    pityR: 0,
    pitySR: 0,
    pityUR: 0,
    soundEnabled: true,
  };
}

export function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const base = createInitialSave();
    const cycleId = parsed.market?.cycleId ?? base.market.cycleId;
    const rawThemeInv: Record<string, number> =
      parsed.themeInventory && typeof parsed.themeInventory === 'object'
        ? { ...parsed.themeInventory }
        : {};
    // 平滑迁移旧存档中独立的中国台湾/香港包，统一合并入中国选手包
    for (const legacyKey of ['country_tw', 'country_hk', 'country_mo']) {
      if (rawThemeInv[legacyKey]) {
        rawThemeInv.country_cn = (rawThemeInv.country_cn ?? 0) + rawThemeInv[legacyKey];
        delete rawThemeInv[legacyKey];
      }
    }
    return {
      ...base,
      ...parsed,
      milestonesClaimed: Array.isArray(parsed.milestonesClaimed) ? parsed.milestonesClaimed : [],
      packsOpenedByType: { ...base.packsOpenedByType, ...(parsed.packsOpenedByType ?? {}) },
      inventory: { ...base.inventory, ...(parsed.inventory ?? {}) },
      themeInventory: rawThemeInv,
      market: {
        cycleId,
        claimed: { ...base.market.claimed, ...(parsed.market?.claimed ?? {}) },
        featuredThemes: Array.isArray(parsed.market?.featuredThemes) ? parsed.market.featuredThemes : [],
        claimedThemes:
          parsed.market?.claimedThemes && typeof parsed.market.claimedThemes === 'object'
            ? parsed.market.claimedThemes
            : {},
      },
      collection: parsed.collection ?? {},
    };
  } catch {
    return createInitialSave();
  }
}

const SAVE_PERSIST_DEBOUNCE_MS = 180;
let pendingSave: SaveState | null = null;
let savePersistTimer: ReturnType<typeof setTimeout> | null = null;
let saveFlushListenersBound = false;

export function persistSaveImmediate(save: SaveState): void {
  if (savePersistTimer !== null) {
    clearTimeout(savePersistTimer);
    savePersistTimer = null;
  }
  pendingSave = null;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota error
  }
}

function flushPendingSave(): void {
  if (!pendingSave) return;
  persistSaveImmediate(pendingSave);
}

function bindSaveFlushListeners(): void {
  if (saveFlushListenersBound || typeof window === 'undefined') return;
  saveFlushListenersBound = true;
  window.addEventListener('pagehide', flushPendingSave);
  window.addEventListener('beforeunload', flushPendingSave);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushPendingSave();
    });
  }
}

export function persistSave(save: SaveState): void {
  pendingSave = save;
  bindSaveFlushListeners();
  if (savePersistTimer !== null) clearTimeout(savePersistTimer);
  savePersistTimer = setTimeout(flushPendingSave, SAVE_PERSIST_DEBOUNCE_MS);
}

export function normalizeMarket(
  save: SaveState,
  themes: ThemePackMeta[] = [],
  now = Date.now(),
): SaveState {
  const cycleId = getCurrentMarketCycle(now);
  const validIds = new Set(themes.map((t) => t.id));
  const needsCycleReset = save.market.cycleId !== cycleId;
  const hasInvalidTheme =
    themes.length > 0 && save.market.featuredThemes.some((id) => !validIds.has(id));
  const needsThemeHydrate =
    themes.length > 0 && (save.market.featuredThemes.length === 0 || hasInvalidTheme);
  if (!needsCycleReset && !needsThemeHydrate) return save;

  return {
    ...save,
    market: {
      cycleId,
      claimed: needsCycleReset
        ? { basic: 0, plus: 0, rare: 0, ten: 0, gold: 0 }
        : save.market.claimed,
      featuredThemes: pickFeaturedThemesForCycle(cycleId, themes),
      claimedThemes: needsCycleReset ? {} : save.market.claimedThemes,
    },
  };
}

function normalizeRates(raw: Record<Rarity, number>): Record<Rarity, number> {
  const sum = RARITIES.reduce((acc, r) => acc + Math.max(0, raw[r]), 0);
  const out = {} as Record<Rarity, number>;
  for (const r of RARITIES) {
    out[r] = sum > 0 ? (Math.max(0, raw[r]) / sum) * 100 : 0;
  }
  return out;
}

/** 根据卡包类型与玩家等级计算 8 档稀有度概率（0..100%，长线克制稀缺版） */
export function getDropRates(packId: PackId, level: number): Record<Rarity, number> {
  const lv = Math.max(1, Math.min(100, level));
  const t = (lv - 1) / 99;

  if (packId === 'gold') {
    const raw: Record<Rarity, number> = {
      N: 0,
      UC: 0,
      R: 0,
      SR: 0,
      SSR: 82 - t * 6,
      UR: 13.8 + t * 3.2,
      SP: 3.7 + t * 2.1,
      SSP: 0.5 + t * 0.7,
    };
    return normalizeRates(raw);
  }

  const packBoost: Record<PackId, number> = {
    basic: 0,
    plus: 0.08,
    rare: 0.16,
    ten: 0.22,
    gold: 1,
  };
  const b = Math.min(1, t * 0.78 + packBoost[packId]);

  const low: Record<Rarity, number> = {
    N: 54.0, UC: 26.5, R: 12.5, SR: 5.8, SSR: 1.0, UR: 0.16, SP: 0.035, SSP: 0.005,
  };
  const mid: Record<Rarity, number> = {
    N: 42.0, UC: 27.0, R: 17.5, SR: 10.6, SSR: 2.35, UR: 0.42, SP: 0.11, SSP: 0.02,
  };
  const high: Record<Rarity, number> = {
    N: 30.0, UC: 26.0, R: 22.0, SR: 16.8, SSR: 4.1, UR: 0.8, SP: 0.25, SSP: 0.05,
  };

  const raw = {} as Record<Rarity, number>;
  if (b <= 0.5) {
    const u = b / 0.5;
    for (const r of RARITIES) raw[r] = low[r] + (mid[r] - low[r]) * u;
  } else {
    const u = (b - 0.5) / 0.5;
    for (const r of RARITIES) raw[r] = mid[r] + (high[r] - mid[r]) * u;
  }

  return normalizeRates(raw);
}

function rollRarity(
  rates: Record<Rarity, number>,
  minRarity?: Rarity,
  availableRarities?: Set<Rarity>,
): Rarity {
  const minOrd = minRarity ? RARITY_ORDER[minRarity] : 0;
  let filtered: [Rarity, number][] = [];
  let sum = 0;

  for (const r of RARITIES) {
    if (RARITY_ORDER[r] < minOrd) continue;
    if (availableRarities && !availableRarities.has(r)) continue;
    const w = rates[r];
    if (w > 0) {
      filtered.push([r, w]);
      sum += w;
    }
  }

  // 若高档保底在该专项池中为空，则回退至该专项池可用的最高稀有度
  if (filtered.length === 0 && availableRarities && availableRarities.size > 0) {
    const availList = RARITIES.filter((r) => availableRarities.has(r));
    if (minRarity) return availList[availList.length - 1];
    for (const r of availList) {
      const w = Math.max(0.1, rates[r]);
      filtered.push([r, w]);
      sum += w;
    }
  }

  let roll = Math.random() * sum;
  for (const [r, w] of filtered) {
    roll -= w;
    if (roll <= 0) return r;
  }
  return filtered[filtered.length - 1]?.[0] ?? 'N';
}

export interface PulledCardOutcome {
  card: PlayerCard;
  isNew: boolean;
  newCount: number;
  xpGained: number;
  prevCraftTier: CraftTier;
  craftTier: CraftTier;
  upgradedCraft: boolean;
}

export interface PullResult {
  cards: PulledCardOutcome[];
  nextSave: SaveState;
  levelsGained: number;
  chestsGained: number;
}

function applyProgressiveXp(
  startLevel: number,
  startXp: number,
  gainedXp: number,
): { level: number; xp: number; levelsGained: number } {
  let lv = startLevel;
  let xp = startXp + gainedXp;
  let levelsGained = 0;
  while (xp >= getXpForLevel(lv)) {
    xp -= getXpForLevel(lv);
    lv += 1;
    levelsGained += 1;
  }
  return { level: lv, xp, levelsGained };
}

function finalizePull(
  save: SaveState,
  pulledCards: PlayerCard[],
  extraUpdate: Partial<SaveState>,
): PullResult {
  if (pulledCards.length > 1) {
    pulledCards.sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity] || a.rating - b.rating);
  }

  const now = Date.now();
  const nextCollection = { ...save.collection };
  let gainedXp = 0;

  const cards: PulledCardOutcome[] = pulledCards.map((card) => {
    const existing = nextCollection[card.id];
    const isNew = !existing;
    const prevCount = existing?.count ?? 0;
    const newCount = prevCount + 1;
    const prevCraftTier: CraftTier = prevCount > 0 ? getCraftTier(prevCount) : 0;
    const craftTier: CraftTier = getCraftTier(newCount);
    const upgradedCraft = !isNew && craftTier > prevCraftTier;

    const rMeta = RARITY_META[card.rarity];
    const xpGained = isNew ? rMeta.xp : rMeta.xp + rMeta.dupBonusXp;
    gainedXp += xpGained;

    nextCollection[card.id] = existing
      ? { ...existing, count: newCount, lastAt: now }
      : { id: card.id, count: 1, firstAt: now, lastAt: now, favorite: false };

    return {
      card,
      isNew,
      newCount,
      xpGained,
      prevCraftTier,
      craftTier,
      upgradedCraft,
    };
  });

  cacheOwnedCards(pulledCards);

  const prog = applyProgressiveXp(save.level, save.xp, gainedXp);

  const nextSave: SaveState = {
    ...save,
    ...extraUpdate,
    level: prog.level,
    xp: prog.xp,
    chests: save.chests + prog.levelsGained,
    packsOpened: save.packsOpened + 1,
    collection: nextCollection,
  };

  return { cards, nextSave, levelsGained: prog.levelsGained, chestsGained: prog.levelsGained };
}

export async function openPack(
  save: SaveState,
  packId: PackId,
  roster: LoadedRoster,
): Promise<PullResult | null> {
  if ((save.inventory[packId] ?? 0) <= 0) return null;
  const meta = PACK_META[packId];
  const rates = getDropRates(packId, save.level);

  let pityR = save.pityR;
  let pitySR = save.pitySR;
  let pityUR = save.pityUR;

  const rolledRarities: Rarity[] = [];
  for (let i = 0; i < meta.cardCount; i++) {
    const isLast = i === meta.cardCount - 1;
    let minR: Rarity | undefined = meta.goldOnly ? 'SSR' : undefined;

    if (isLast && meta.guarantee) {
      const alreadyHit = rolledRarities.some((r) => RARITY_ORDER[r] >= RARITY_ORDER[meta.guarantee!]);
      if (!alreadyHit) minR = meta.guarantee;
    }

    if (!minR && pityUR >= 160) {
      minR = 'UR';
    } else if (!minR && pitySR >= 32) {
      minR = 'SR';
    } else if (!minR && pityR >= 12) {
      minR = 'R';
    }

    const rarity = rollRarity(rates, minR);
    rolledRarities.push(rarity);

    if (RARITY_ORDER[rarity] >= RARITY_ORDER.R) pityR = 0; else pityR += 1;
    if (RARITY_ORDER[rarity] >= RARITY_ORDER.SR) pitySR = 0; else pitySR += 1;
    if (RARITY_ORDER[rarity] >= RARITY_ORDER.UR) pityUR = 0; else pityUR += 1;
  }

  const shardBuckets = await Promise.all(
    rolledRarities.map((r) => loadRandomShardForRarity(roster, r)),
  );

  const pulledCards: PlayerCard[] = [];
  const chosenIdsInPack = new Set<number>();
  for (const bucket of shardBuckets) {
    if (!bucket || bucket.length === 0) continue;
    let picked = bucket[Math.floor(Math.random() * bucket.length)];
    for (let retry = 0; retry < 8 && chosenIdsInPack.has(picked.id) && bucket.length > 1; retry++) {
      picked = bucket[Math.floor(Math.random() * bucket.length)];
    }
    chosenIdsInPack.add(picked.id);
    pulledCards.push(picked);
  }

  if (pulledCards.length === 0) return null;

  return finalizePull(save, pulledCards, {
    packsOpenedByType: {
      ...save.packsOpenedByType,
      [packId]: (save.packsOpenedByType[packId] ?? 0) + 1,
    },
    inventory: {
      ...save.inventory,
      [packId]: Math.max(0, (save.inventory[packId] ?? 0) - 1),
    },
    pityR,
    pitySR,
    pityUR,
  });
}

/** 从卡包仓库手撕打开任意一款专项主题包（游戏 / 世界冠军 / 国家 / 俱乐部 / 职责 / 现役 / 退役） */
export async function openThemePack(
  save: SaveState,
  themeId: string,
  roster: LoadedRoster,
): Promise<PullResult | null> {
  const owned = save.themeInventory[themeId] ?? 0;
  if (owned <= 0) return null;

  const meta = roster.themeById.get(themeId);
  if (!meta) return null;

  const pool = await loadThemePool(roster, themeId);
  const availSet = new Set<Rarity>();
  for (const r of RARITIES) {
    if ((pool.byRarity[r]?.length ?? 0) > 0) availSet.add(r);
  }
  if (availSet.size === 0) return null;

  const baseRates = getDropRates(meta.category === 'champion' ? 'rare' : 'plus', save.level);

  let pityR = save.pityR;
  let pitySR = save.pitySR;
  let pityUR = save.pityUR;

  const rolledIds: number[] = [];
  const chosenSet = new Set<number>();
  const rolledRarities: Rarity[] = [];

  for (let i = 0; i < meta.cardCount; i++) {
    const isLast = i === meta.cardCount - 1;
    let minR: Rarity | undefined;

    if (isLast && meta.guarantee) {
      const alreadyHit = rolledRarities.some((r) => RARITY_ORDER[r] >= RARITY_ORDER[meta.guarantee]);
      if (!alreadyHit) minR = meta.guarantee;
    }

    if (!minR && pityUR >= 160) minR = 'UR';
    else if (!minR && pitySR >= 32) minR = 'SR';
    else if (!minR && pityR >= 12) minR = 'R';

    const rarity = rollRarity(baseRates, minR, availSet);
    rolledRarities.push(rarity);

    const bucket = pool.byRarity[rarity] ?? [];
    if (bucket.length > 0) {
      let pickedId = bucket[Math.floor(Math.random() * bucket.length)];
      for (let retry = 0; retry < 8 && chosenSet.has(pickedId) && bucket.length > 1; retry++) {
        pickedId = bucket[Math.floor(Math.random() * bucket.length)];
      }
      chosenSet.add(pickedId);
      rolledIds.push(pickedId);
    }

    if (RARITY_ORDER[rarity] >= RARITY_ORDER.R) pityR = 0; else pityR += 1;
    if (RARITY_ORDER[rarity] >= RARITY_ORDER.SR) pitySR = 0; else pitySR += 1;
    if (RARITY_ORDER[rarity] >= RARITY_ORDER.UR) pityUR = 0; else pityUR += 1;
  }

  const pulledCards = await resolveCardsByIds(roster, rolledIds);
  if (pulledCards.length === 0) return null;

  const nextThemeInv = { ...save.themeInventory };
  if (owned <= 1) delete nextThemeInv[themeId];
  else nextThemeInv[themeId] = owned - 1;

  return finalizePull(save, pulledCards, {
    themePacksOpened: (save.themePacksOpened ?? 0) + 1,
    themeInventory: nextThemeInv,
    pityR,
    pitySR,
    pityUR,
  });
}

export interface ChestReward {
  kind: 'standard' | 'theme';
  packId?: PackId;
  themeId?: string;
  count: number;
  milestoneTag?: string;
}

/**
 * 等级宝箱防掏空产出规则：
 * - 达到 LV.5 首次开箱必送「世界赛十连箱 ×1」（里程碑）
 * - 达到 LV.10 首次开箱必送「名人堂鎏金包 ×1」+「世界冠军包 ×1」（里程碑）
 * - 普通宝箱按当前等级分层掉落，并随机掉落已解锁的专项主题包
 */
export function openAllChests(
  save: SaveState,
  themes: ThemePackMeta[],
): { rewards: ChestReward[]; totalOpened: number; nextSave: SaveState } | null {
  if (save.chests <= 0) return null;

  const stdCounts: Partial<Record<PackId, number>> = {};
  const themeCounts: Record<string, number> = {};
  const milestoneFlags = new Set<number>(save.milestonesClaimed ?? []);
  const milestoneRewards: ChestReward[] = [];

  const nextInv = { ...save.inventory };
  const nextThemeInv = { ...save.themeInventory };

  const addStd = (pid: PackId, count: number) => {
    stdCounts[pid] = (stdCounts[pid] ?? 0) + count;
    nextInv[pid] = (nextInv[pid] ?? 0) + count;
  };
  const addTheme = (tid: string, count: number) => {
    themeCounts[tid] = (themeCounts[tid] ?? 0) + count;
    nextThemeInv[tid] = (nextThemeInv[tid] ?? 0) + count;
  };

  // 1) 检查成长里程碑一次性保底大礼
  if (save.level >= 5 && !milestoneFlags.has(5)) {
    milestoneFlags.add(5);
    nextInv.ten = (nextInv.ten ?? 0) + 1;
    milestoneRewards.push({ kind: 'standard', packId: 'ten', count: 1, milestoneTag: 'LV.5 里程碑奖励' });
  }
  if (save.level >= 10 && !milestoneFlags.has(10)) {
    milestoneFlags.add(10);
    nextInv.gold = (nextInv.gold ?? 0) + 1;
    milestoneRewards.push({ kind: 'standard', packId: 'gold', count: 1, milestoneTag: 'LV.10 里程碑奖励' });
    if (themes.some((t) => t.id === 'champ_world')) {
      nextThemeInv.champ_world = (nextThemeInv.champ_world ?? 0) + 1;
      milestoneRewards.push({ kind: 'theme', themeId: 'champ_world', count: 1, milestoneTag: 'LV.10 冠军殿堂' });
    }
  }

  const unlockedRegularThemes = themes.filter(
    (t) => t.category !== 'champion' && t.unlockLevel <= save.level,
  );
  const pickRandomTheme = () =>
    unlockedRegularThemes.length > 0
      ? unlockedRegularThemes[Math.floor(Math.random() * unlockedRegularThemes.length)].id
      : null;

  // 2) 常规宝箱按等级分层随机掉落（LV<5 不产十连，LV<10 不产鎏金）
  for (let i = 0; i < save.chests; i++) {
    const roll = Math.random();
    if (save.level >= 10) {
      if (roll < 0.16) addStd('gold', 1);
      else if (roll < 0.26 && themes.some((t) => t.id === 'champ_world')) addTheme('champ_world', 1);
      else if (roll < 0.50) addStd('ten', 1);
      else if (roll < 0.78) addStd('rare', 1);
      else addStd('plus', 2);
    } else if (save.level >= 5) {
      if (roll < 0.22) addStd('ten', 1);
      else if (roll < 0.56) addStd('rare', 1);
      else addStd('plus', 2);
    } else if (save.level >= 3) {
      if (roll < 0.42) addStd('rare', 1);
      else addStd('plus', 2);
    } else {
      if (roll < 0.65) addStd('plus', 1);
      else addStd('basic', 3);
    }

    // 45% 额外赠送 1 个已解锁的随机专项包，激励玩家探索国家/俱乐部/职责/项目池
    if (Math.random() < 0.45) {
      const tid = pickRandomTheme();
      if (tid) addTheme(tid, 1);
    }
  }

  const rewards: ChestReward[] = [...milestoneRewards];
  const order: PackId[] = ['gold', 'ten', 'rare', 'plus', 'basic'];
  for (const pid of order) {
    if (stdCounts[pid]) rewards.push({ kind: 'standard', packId: pid, count: stdCounts[pid]! });
  }
  for (const [tid, count] of Object.entries(themeCounts)) {
    if (count > 0) rewards.push({ kind: 'theme', themeId: tid, count });
  }

  return {
    rewards,
    totalOpened: save.chests,
    nextSave: {
      ...save,
      chests: 0,
      milestonesClaimed: [...milestoneFlags],
      inventory: nextInv,
      themeInventory: nextThemeInv,
    },
  };
}

export function computePullClue(
  items: PulledCardOutcome[],
  save: SaveState,
  roster: LoadedRoster,
): PullSummaryClue | null {
  if (items.length === 0) return null;

  const upgraded = items.find((it) => it.upgradedCraft);
  if (upgraded) {
    const cMeta = getCraftMeta(upgraded.craftTier);
    return {
      kind: 'craft',
      badge: '工艺进阶',
      title: `${upgraded.card.handle} 已自动升阶至「${cMeta.label}」`,
      detail: `累计持有 ×${upgraded.newCount} 张，点击卡片可近距离欣赏新解锁的 ${cMeta.enLabel} 效果`,
      filterQuery: upgraded.card.handle,
    };
  }

  const teams = new Set(items.map((it) => it.card.team).filter((t) => t && t !== 'Free Agent'));
  let bestTeam: { team: string; count: number } | null = null;
  for (const team of teams) {
    let cnt = 0;
    for (const idStr of Object.keys(save.collection)) {
      const c = roster.byId.get(Number(idStr));
      if (c && (c.team === team || c.clubs?.includes(team))) cnt += 1;
    }
    if (cnt >= 2 && (!bestTeam || cnt > bestTeam.count)) {
      bestTeam = { team, count: cnt };
    }
  }
  if (bestTeam) {
    return {
      kind: 'team',
      badge: '豪门集结',
      title: `已收录「${bestTeam.team}」${bestTeam.count} 位名将`,
      detail: '点击前往图鉴查看该俱乐部已收集的所有选手',
      filterQuery: bestTeam.team,
    };
  }

  const top = [...items].sort(
    (a, b) =>
      RARITY_ORDER[b.card.rarity] - RARITY_ORDER[a.card.rarity] ||
      b.card.rating - a.card.rating ||
      a.card.rank - b.card.rank,
  )[0];
  const gMeta = GAME_META[top.card.game];
  return {
    kind: 'game',
    badge: `${gMeta.short} 选手`,
    title: `本包最佳：${top.card.handle}（${gMeta.short} ${top.card.edition === 'easter' ? `★${top.card.rank}` : `#${top.card.rank}`}）`,
    detail: `${top.card.signatureHonor} · 综合评分 ${top.card.rating}`,
    filterQuery: gMeta.short,
  };
}
