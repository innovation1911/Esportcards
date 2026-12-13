import type {
  GameId,
  IdIndexPayload,
  PlayerCard,
  Rarity,
  RawShardPayload,
  RosterManifest,
  ThemeManifest,
  ThemePackMeta,
  ThemePoolPayload,
} from '../types';

export interface LoadedRoster {
  updatedAt: string;
  source: string;
  isSeedPrototype: boolean;
  totalCorpus: number;
  staticPortraitCount: number;
  withImageCount: number;
  gameCounts: Record<GameId, number>;
  rarityCounts: Record<Rarity, number>;
  rarityShards: Record<Rarity, string[]>;
  shardFiles: string[];
  themes: ThemePackMeta[];
  themeById: Map<string, ThemePackMeta>;
  byId: Map<number, PlayerCard>;
  shardCache: Map<string, PlayerCard[]>;
  themePoolCache: Map<string, ThemePoolPayload>;
}

const OWNED_CARDS_CACHE_KEY = 'esportscards_owned_cards_v5';
const OWNED_CARDS_FLUSH_DELAY_MS = 400;
const COMMON_WARM_RARITIES: Rarity[] = ['N', 'UC', 'R', 'SR'];

function hashInt(seed: number): number {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

let ownedCardsMem: Record<string, PlayerCard> | null = null;
let ownedCardsDirty = false;
let ownedCardsFlushTimer: ReturnType<typeof setTimeout> | null = null;
let ownedCardsFlushListenersBound = false;

function flushOwnedCardsCache(): void {
  if (ownedCardsFlushTimer !== null) {
    clearTimeout(ownedCardsFlushTimer);
    ownedCardsFlushTimer = null;
  }
  if (!ownedCardsDirty || !ownedCardsMem) return;
  ownedCardsDirty = false;
  try {
    localStorage.setItem(OWNED_CARDS_CACHE_KEY, JSON.stringify(ownedCardsMem));
  } catch {
    // ignore quota error
  }
}

function bindOwnedCardsFlushListeners(): void {
  if (ownedCardsFlushListenersBound || typeof window === 'undefined') return;
  ownedCardsFlushListenersBound = true;
  window.addEventListener('pagehide', flushOwnedCardsCache);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushOwnedCardsCache();
    });
  }
}

function readOwnedCardsCache(): Record<string, PlayerCard> {
  if (ownedCardsMem !== null) return ownedCardsMem;
  try {
    const raw = localStorage.getItem(OWNED_CARDS_CACHE_KEY);
    if (!raw) {
      ownedCardsMem = {};
      return ownedCardsMem;
    }
    const parsed = JSON.parse(raw) as Record<string, PlayerCard>;
    ownedCardsMem = parsed && typeof parsed === 'object' ? parsed : {};
    return ownedCardsMem;
  } catch {
    ownedCardsMem = {};
    return ownedCardsMem;
  }
}

export function cacheOwnedCards(cards: PlayerCard[]): void {
  if (cards.length === 0) return;
  const mem = readOwnedCardsCache();
  let changed = false;
  for (const card of cards) {
    if (!card || typeof card.id !== 'number') continue;
    const key = String(card.id);
    if (mem[key] !== card) {
      mem[key] = card;
      changed = true;
    }
  }
  if (!changed) return;
  ownedCardsDirty = true;
  bindOwnedCardsFlushListeners();
  if (ownedCardsFlushTimer !== null) clearTimeout(ownedCardsFlushTimer);
  ownedCardsFlushTimer = setTimeout(flushOwnedCardsCache, OWNED_CARDS_FLUSH_DELAY_MS);
}

export function clearOwnedCardsCache(): void {
  ownedCardsMem = {};
  ownedCardsDirty = false;
  try {
    localStorage.removeItem(OWNED_CARDS_CACHE_KEY);
  } catch {
    // ignore
  }
}

let cachedManifestPromise: Promise<LoadedRoster> | null = null;
const inFlightShards = new Map<string, Promise<PlayerCard[]>>();
const inFlightThemePools = new Map<string, Promise<ThemePoolPayload>>();
let cachedIdIndexPromise: Promise<IdIndexPayload> | null = null;
const warmedRosters = new WeakSet<LoadedRoster>();

type IdleWindow = Window & {
  requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
};

function scheduleIdle(task: () => void, fallbackMs: number, idleTimeoutMs = 1400): void {
  if (typeof window !== 'undefined') {
    const win = window as IdleWindow;
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(task, { timeout: idleTimeoutMs });
      return;
    }
  }
  setTimeout(task, fallbackMs);
}

export function loadRoster(): Promise<LoadedRoster> {
  if (!cachedManifestPromise) {
    cachedManifestPromise = Promise.all([
      fetch('./data/manifest.json').then((res) => {
        if (!res.ok) throw new Error(`加载电竞选手库索引失败 (HTTP ${res.status})`);
        return res.json() as Promise<RosterManifest>;
      }),
      fetch('./data/themes/manifest.json')
        .then((res) => (res.ok ? (res.json() as Promise<ThemeManifest>) : null))
        .catch(() => null),
    ])
      .then(([manifest, themeManifest]) => {
        const byId = new Map<number, PlayerCard>();
        const cachedOwned = readOwnedCardsCache();
        for (const card of Object.values(cachedOwned)) {
          if (card && typeof card.id === 'number' && typeof card.handle === 'string' && card.stats) {
            // 兼容旧本地缓存中可能存在的已废弃 SEC 档位，平滑迁移至 SP
            const normalizedCard: PlayerCard =
              (card.rarity as string) === 'SEC' ? { ...card, rarity: 'SP' } : card;
            byId.set(normalizedCard.id, normalizedCard);
          }
        }
        const themes = themeManifest?.themes ?? [];
        const themeById = new Map<string, ThemePackMeta>(themes.map((t) => [t.id, t]));
        return {
          updatedAt: manifest.updatedAt,
          source: manifest.source,
          isSeedPrototype: Boolean(manifest.isSeedPrototype),
          totalCorpus: manifest.totalCorpus,
          staticPortraitCount: manifest.staticPortraitCount,
          withImageCount: manifest.withImageCount ?? manifest.staticPortraitCount,
          gameCounts: manifest.gameCounts,
          rarityCounts: manifest.rarityCounts,
          rarityShards: manifest.rarityShards,
          shardFiles: manifest.shardFiles,
          themes,
          themeById,
          byId,
          shardCache: new Map<string, PlayerCard[]>(),
          themePoolCache: new Map<string, ThemePoolPayload>(),
        };
      })
      .catch((err) => {
        cachedManifestPromise = null;
        throw err;
      });
  }
  return cachedManifestPromise;
}

export function loadShard(roster: LoadedRoster, filename: string): Promise<PlayerCard[]> {
  const cached = roster.shardCache.get(filename);
  if (cached) return Promise.resolve(cached);

  const inFlight = inFlightShards.get(filename);
  if (inFlight) return inFlight;

  const promise = fetch(`./data/${filename}`)
    .then((res) => {
      if (!res.ok) throw new Error(`加载选手分片 ${filename} 失败 (HTTP ${res.status})`);
      return res.json() as Promise<RawShardPayload>;
    })
    .then((raw) => {
      const players = raw.players ?? [];
      roster.shardCache.set(filename, players);
      for (const p of players) {
        roster.byId.set(p.id, p);
      }
      return players;
    })
    .finally(() => {
      inFlightShards.delete(filename);
    });

  inFlightShards.set(filename, promise);
  return promise;
}

export async function loadRarityShards(roster: LoadedRoster, rarities: Rarity[]): Promise<PlayerCard[]> {
  const files = new Set<string>();
  for (const r of rarities) {
    for (const f of roster.rarityShards[r] ?? []) files.add(f);
  }
  const chunks = await Promise.all([...files].map((f) => loadShard(roster, f)));
  return chunks.flat().sort((a, b) => a.rank - b.rank);
}

export function loadThemePool(roster: LoadedRoster, themeId: string): Promise<ThemePoolPayload> {
  const cached = roster.themePoolCache.get(themeId);
  if (cached) return Promise.resolve(cached);

  const inFlight = inFlightThemePools.get(themeId);
  if (inFlight) return inFlight;

  const meta = roster.themeById.get(themeId);
  if (!meta) return Promise.reject(new Error(`未知专项主题包：${themeId}`));

  const promise = fetch(`./data/themes/${meta.file}`)
    .then((res) => {
      if (!res.ok) throw new Error(`加载专项主题池 ${meta.name} 失败 (HTTP ${res.status})`);
      return res.json() as Promise<ThemePoolPayload>;
    })
    .then((payload) => {
      roster.themePoolCache.set(themeId, payload);
      return payload;
    })
    .finally(() => {
      inFlightThemePools.delete(themeId);
    });

  inFlightThemePools.set(themeId, promise);
  return promise;
}

export function warmCommonShards(roster: LoadedRoster): void {
  if (warmedRosters.has(roster)) return;
  warmedRosters.add(roster);

  scheduleIdle(() => {
    let idx = 0;
    const warmNext = () => {
      while (idx < COMMON_WARM_RARITIES.length) {
        const rarity = COMMON_WARM_RARITIES[idx++];
        const shards = roster.rarityShards[rarity];
        if (!shards || shards.length === 0) continue;
        const filename = shards[Math.floor(Math.random() * shards.length)];
        if (roster.shardCache.has(filename) || inFlightShards.has(filename)) continue;
        loadShard(roster, filename)
          .catch(() => {
            // silent warm failure
          })
          .finally(() => {
            if (idx < COMMON_WARM_RARITIES.length) {
              scheduleIdle(warmNext, 120, 1200);
            }
          });
        return;
      }
    };
    warmNext();
  }, 500, 1500);
}

export function loadRandomShardForRarity(roster: LoadedRoster, rarity: Rarity): Promise<PlayerCard[]> {
  const shards = roster.rarityShards[rarity];
  if (!shards || shards.length === 0) {
    const fallback = roster.rarityShards.N ?? [];
    if (fallback.length === 0) return Promise.resolve([]);
    return loadShard(roster, fallback[0]);
  }
  const filename = shards[Math.floor(Math.random() * shards.length)];
  return loadShard(roster, filename);
}

function loadIdIndex(): Promise<IdIndexPayload> {
  if (!cachedIdIndexPromise) {
    cachedIdIndexPromise = fetch('./data/id_index.json')
      .then((res) => {
        if (!res.ok) throw new Error(`加载选手 ID 索引失败 (HTTP ${res.status})`);
        return res.json() as Promise<IdIndexPayload>;
      })
      .catch((err) => {
        cachedIdIndexPromise = null;
        throw err;
      });
  }
  return cachedIdIndexPromise;
}

export async function resolveCardById(
  roster: LoadedRoster,
  id: number,
): Promise<PlayerCard | null> {
  const existing = roster.byId.get(id);
  if (existing) return existing;

  const idx = await loadIdIndex();
  const shardIdx = idx.map[String(id)];
  if (shardIdx === undefined) return null;

  const filename = idx.shards[shardIdx];
  if (!filename) return null;

  await loadShard(roster, filename);
  return roster.byId.get(id) ?? null;
}

export async function resolveCardsByIds(
  roster: LoadedRoster,
  ids: number[],
): Promise<PlayerCard[]> {
  const missing = ids.filter((id) => !roster.byId.has(id));
  if (missing.length > 0) {
    const idx = await loadIdIndex();
    const shardsToLoad = new Set<string>();
    for (const id of missing) {
      const shardIdx = idx.map[String(id)];
      if (shardIdx !== undefined && idx.shards[shardIdx]) {
        shardsToLoad.add(idx.shards[shardIdx]);
      }
    }
    if (shardsToLoad.size > 0) {
      await Promise.all([...shardsToLoad].map((f) => loadShard(roster, f)));
    }
  }
  const out: PlayerCard[] = [];
  for (const id of ids) {
    const card = roster.byId.get(id);
    if (card) out.push(card);
  }
  return out;
}

export function encodeGiftCode(playerId: number): string {
  const idPart = playerId.toString(36).toUpperCase();
  const check = (hashInt(playerId ^ 0x6e4b21) % 1679616).toString(36).toUpperCase().padStart(4, '0');
  return `ESC1.${idPart}.${check}`;
}

export function decodeGiftCode(raw: string): number | null {
  const clean = raw.trim().toUpperCase();
  const m = clean.match(/^ESC1\.([0-9A-Z]+)\.([0-9A-Z]{4})$/);
  if (!m) return null;
  const id = parseInt(m[1], 36);
  if (!Number.isFinite(id) || id <= 0) return null;
  const expected = (hashInt(id ^ 0x6e4b21) % 1679616).toString(36).toUpperCase().padStart(4, '0');
  if (m[2] !== expected) return null;
  return id;
}
