import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Crown,
  Home,
  PackageOpen,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CardDetailModal } from './components/CardDetailModal';
import { ChestModal } from './components/ChestModal';
import { DexView } from './components/DexView';
import { MarketView } from './components/MarketView';
import { PackClaimOverlay, type ClaimBurstEvent, type ClaimedPackItem } from './components/PackClaimOverlay';
import { PackCounter, type CounterPackItem } from './components/PackCounter';
import { RevealStage } from './components/RevealStage';
import {
  FREE_CLAIM_BASIC_AMOUNT,
  FREE_CLAIM_COOLDOWN_MS,
  getXpForLevel,
  PACK_META,
  PACK_ORDER,
  RARITY_ORDER,
  resolvePackVisual,
  standardPackVisual,
  themePackVisual,
} from './game/constants';
import {
  computePullClue,
  createInitialSave,
  loadSave,
  normalizeMarket,
  openAllChests,
  openPack,
  openThemePack,
  persistSave,
  type ChestReward,
  type PulledCardOutcome,
  type PullResult,
} from './game/engine';
import {
  cacheOwnedCards,
  clearOwnedCardsCache,
  decodeGiftCode,
  loadRoster,
  resolveCardById,
  resolveCardsByIds,
  warmCommonShards,
  type LoadedRoster,
} from './game/roster';
import { sound } from './game/sound';
import type {
  PackId,
  PackSelectionKey,
  PackVisualSpec,
  PlayerCard,
  PullSummaryClue,
  Rarity,
  SaveState,
} from './types';

type TabId = 'home' | 'dex' | 'market';

interface ActivePullState {
  packSpec: PackVisualSpec;
  pullSeq: number;
  items: PulledCardOutcome[];
  levelsGained: number;
  chestsGained: number;
  clue: PullSummaryClue | null;
}

interface ChestModalState {
  openedCount: number;
  rewards: ChestReward[];
}

export const App: React.FC = () => {
  const [roster, setRoster] = useState<LoadedRoster | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>(() => loadSave());
  const [tab, setTab] = useState<TabId>('home');
  const [selectedPackKey, setSelectedPackKey] = useState<PackSelectionKey>('std:basic');
  const [activePull, setActivePull] = useState<ActivePullState | null>(null);
  const [inspectCard, setInspectCard] = useState<PlayerCard | null>(null);
  const [chestModal, setChestModal] = useState<ChestModalState | null>(null);
  const [claimBurst, setClaimBurst] = useState<ClaimBurstEvent | null>(null);
  const [recentlyClaimed, setRecentlyClaimed] = useState<Record<string, { delta: number; seq: number }>>({});
  const [dexQuery, setDexQuery] = useState<string | undefined>(undefined);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const pullSeqRef = useRef(0);
  const claimSeqRef = useRef(0);
  const openingRef = useRef(false);
  const preparedPullRef = useRef<{
    key: PackSelectionKey;
    baseSave: SaveState;
    res: PullResult;
    bestRarity: Rarity;
  } | null>(null);
  const preparePromiseRef = useRef<{
    key: PackSelectionKey;
    baseSave: SaveState;
    promise: Promise<Rarity | null>;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const recentTimerRef = useRef<number | null>(null);

  const triggerPackClaimFX = useCallback((title: string, items: ClaimedPackItem[]) => {
    claimSeqRef.current += 1;
    const seq = claimSeqRef.current;
    const totalCount = items.reduce((s, x) => s + x.count, 0);
    sound.playPackClaim(totalCount);
    setClaimBurst({ seq, title, items });

    const nextRecent: Record<string, { delta: number; seq: number }> = {};
    for (const it of items) {
      nextRecent[it.spec.key] = { delta: it.count, seq };
    }
    setRecentlyClaimed(nextRecent);
    if (recentTimerRef.current !== null) window.clearTimeout(recentTimerRef.current);
    recentTimerRef.current = window.setTimeout(() => {
      setRecentlyClaimed({});
      recentTimerRef.current = null;
    }, 1400);
  }, []);

  const pushToast = useCallback((text: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast(text);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(() => {
    sound.enabled = save.soundEnabled;
  }, [save.soundEnabled]);

  useEffect(() => {
    persistSave(save);
  }, [save]);

  useEffect(() => {
    loadRoster()
      .then((data) => {
        setRoster(data);
        warmCommonShards(data);
        setSave((prev) => normalizeMarket(prev, data.themes));
        // 若已收集卡片尚未写入新版缓存（如跨版本刷新分项目排名），静默按需回补并缓存
        const ownedIds = Object.keys(loadSave().collection).map(Number);
        const missingIds = ownedIds.filter((id) => !data.byId.has(id));
        if (missingIds.length > 0) {
          resolveCardsByIds(data, missingIds)
            .then((cards) => {
              cacheOwnedCards(cards);
              setRoster({ ...data });
            })
            .catch(() => {
              // ignore silent hydration error
            });
        }
      })
      .catch((err: unknown) => setLoadError(err instanceof Error ? err.message : '加载失败'));
  }, []);

  useEffect(() => {
    if (!roster) return;
    const id = window.setInterval(() => {
      setNow(Date.now());
      setSave((prev) => normalizeMarket(prev, roster.themes));
    }, 10_000);
    return () => window.clearInterval(id);
  }, [roster]);

  const getPackCount = useCallback(
    (key: PackSelectionKey, state: SaveState): number => {
      if (key.startsWith('theme:')) {
        return state.themeInventory[key.slice(6)] ?? 0;
      }
      const pid = key.slice(4) as PackId;
      return state.inventory[pid] ?? 0;
    },
    [],
  );

  const getHighestRarity = (cards: PulledCardOutcome[]): Rarity => {
    let best: Rarity = 'N';
    for (const item of cards) {
      if (RARITY_ORDER[item.card.rarity] > RARITY_ORDER[best]) {
        best = item.card.rarity;
      }
    }
    return best;
  };

  /** 在撕包瞬间预演算结果，使撕包光效与该包最稀有卡牌严格一致（同包同存档防撤回刷卡） */
  const handlePreparePack = useCallback(
    async (targetKey: PackSelectionKey): Promise<Rarity | null> => {
      if (!roster || openingRef.current) return null;
      if (getPackCount(targetKey, save) <= 0) return null;

      const existing = preparedPullRef.current;
      if (existing && existing.key === targetKey && existing.baseSave === save) {
        return existing.bestRarity;
      }

      const inflight = preparePromiseRef.current;
      if (inflight && inflight.key === targetKey && inflight.baseSave === save) {
        return inflight.promise;
      }

      const spec = resolvePackVisual(targetKey, roster.themeById);
      const baseSave = save;
      const promise = (
        spec.kind === 'theme' && spec.themeId
          ? openThemePack(baseSave, spec.themeId, roster)
          : openPack(baseSave, spec.packId ?? 'basic', roster)
      )
        .then((res) => {
          if (!res) return null;
          const bestRarity = getHighestRarity(res.cards);
          preparedPullRef.current = { key: targetKey, baseSave, res, bestRarity };
          return bestRarity;
        })
        .catch(() => null)
        .finally(() => {
          if (preparePromiseRef.current?.promise === promise) {
            preparePromiseRef.current = null;
          }
        });

      preparePromiseRef.current = { key: targetKey, baseSave, promise };
      return promise;
    },
    [roster, save, getPackCount],
  );

  const handleOpenSelectedPack = useCallback(
    async (targetKey?: PackSelectionKey, options?: { skipTearSound?: boolean }) => {
      if (!roster || openingRef.current) return;
      const key = targetKey ?? selectedPackKey;
      if (getPackCount(key, save) <= 0) return;

      const spec = resolvePackVisual(key, roster.themeById);
      openingRef.current = true;
      try {
        const prepared = preparedPullRef.current;
        let res: PullResult | null;
        if (prepared && prepared.key === key && prepared.baseSave === save) {
          res = prepared.res;
          preparedPullRef.current = null;
        } else {
          preparedPullRef.current = null;
          res =
            spec.kind === 'theme' && spec.themeId
              ? await openThemePack(save, spec.themeId, roster)
              : await openPack(save, spec.packId ?? 'basic', roster);
        }
        if (!res) return;

        const bestRarity = getHighestRarity(res.cards);
        if (!options?.skipTearSound) {
          sound.playTear(RARITY_ORDER[bestRarity] >= RARITY_ORDER.SSR);
        }
        const clue = computePullClue(res.cards, res.nextSave, roster);
        pullSeqRef.current += 1;
        setSave(res.nextSave);
        setSelectedPackKey(key);
        setActivePull({
          packSpec: spec,
          pullSeq: pullSeqRef.current,
          items: res.cards,
          levelsGained: res.levelsGained,
          chestsGained: res.chestsGained,
          clue,
        });
        if (res.levelsGained > 0) sound.playLevelUp();
      } catch (err) {
        pushToast(err instanceof Error ? `拆包失败：${err.message}` : '拆包失败，请重试');
      } finally {
        openingRef.current = false;
      }
    },
    [roster, save, selectedPackKey, getPackCount, pushToast],
  );

  const handleOpenChests = useCallback(() => {
    if (!roster) return;
    const res = openAllChests(save, roster.themes);
    if (!res) return;
    sound.playChestOpen();
    setSave(res.nextSave);
    setChestModal({ openedCount: res.totalOpened, rewards: res.rewards });
  }, [save, roster]);

  const handleGoOpenPack = useCallback((key: PackSelectionKey) => {
    setChestModal(null);
    setTab('home');
    setSelectedPackKey(key);
    setActivePull(null);
  }, []);

  const handleClaimFreeBasic = useCallback(() => {
    const currentNow = Date.now();
    if (currentNow < save.lastFreeClaimAt + FREE_CLAIM_COOLDOWN_MS) return;
    setSave((prev) => ({
      ...prev,
      lastFreeClaimAt: currentNow,
      inventory: {
        ...prev.inventory,
        basic: (prev.inventory.basic ?? 0) + FREE_CLAIM_BASIC_AMOUNT,
      },
    }));
    setNow(currentNow);
    triggerPackClaimFX(`预选赛包 ×${FREE_CLAIM_BASIC_AMOUNT}`, [
      { spec: standardPackVisual('basic'), count: FREE_CLAIM_BASIC_AMOUNT },
    ]);
  }, [save.lastFreeClaimAt, triggerPackClaimFX]);

  const handleClaimMarketPack = useCallback(
    (packId: PackId) => {
      if (!roster) return;
      const meta = PACK_META[packId];
      if (save.level < meta.unlockLevel) return;
      const normalized = normalizeMarket(save, roster.themes);
      const used = normalized.market.claimed[packId] ?? 0;
      if (used >= meta.marketLimit) return;
      setSave({
        ...normalized,
        inventory: { ...normalized.inventory, [packId]: (normalized.inventory[packId] ?? 0) + 1 },
        market: {
          ...normalized.market,
          claimed: { ...normalized.market.claimed, [packId]: used + 1 },
        },
      });
      triggerPackClaimFX(`${meta.name} ×1`, [{ spec: standardPackVisual(packId), count: 1 }]);
    },
    [save, roster, triggerPackClaimFX],
  );

  const handleClaimThemePack = useCallback(
    (themeId: string) => {
      if (!roster) return;
      const meta = roster.themeById.get(themeId);
      if (!meta || save.level < meta.unlockLevel) return;
      const normalized = normalizeMarket(save, roster.themes);
      if (!normalized.market.featuredThemes.includes(themeId)) return;
      if ((normalized.market.claimedThemes[themeId] ?? 0) >= 1) return;

      setSave({
        ...normalized,
        themeInventory: {
          ...normalized.themeInventory,
          [themeId]: (normalized.themeInventory[themeId] ?? 0) + 1,
        },
        market: {
          ...normalized.market,
          claimedThemes: {
            ...normalized.market.claimedThemes,
            [themeId]: 1,
          },
        },
      });
      triggerPackClaimFX(`${meta.name} ×1`, [
        { spec: themePackVisual(meta), count: 1 },
      ]);
    },
    [save, roster, triggerPackClaimFX],
  );

  const handleToggleFavorite = useCallback((cardId: number) => {
    setSave((prev) => {
      const rec = prev.collection[cardId];
      if (!rec) return prev;
      return {
        ...prev,
        collection: {
          ...prev.collection,
          [cardId]: { ...rec, favorite: !rec.favorite },
        },
      };
    });
  }, []);

  const handleRedeemGiftCode = useCallback(
    async (rawCode: string) => {
      if (!roster) return;
      const id = decodeGiftCode(rawCode);
      if (!id) {
        pushToast('礼物码格式无效');
        return;
      }
      const card = await resolveCardById(roster, id);
      if (!card) {
        pushToast('未找到对应选手');
        return;
      }
      cacheOwnedCards([card]);
      const ts = Date.now();
      setSave((prev) => {
        const existing = prev.collection[card.id];
        return {
          ...prev,
          redeemedGifts: (prev.redeemedGifts ?? 0) + 1,
          collection: {
            ...prev.collection,
            [card.id]: existing
              ? { ...existing, count: existing.count + 1, lastAt: ts }
              : { id: card.id, count: 1, firstAt: ts, lastAt: ts, favorite: false },
          },
        };
      });
      sound.playReveal(card.rarity);
      setInspectCard(card);
      pushToast(`已兑换：${card.handle} [${card.rarity}]`);
    },
    [roster, pushToast],
  );

  const handleResetSave = useCallback(() => {
    if (!window.confirm('确认重置本地存档吗？')) return;
    clearOwnedCardsCache();
    setActivePull(null);
    setSelectedPackKey('std:basic');
    setSave(createInitialSave(roster?.themes ?? []));
    pushToast('已重置本地存档');
  }, [roster, pushToast]);

  const counterItems = useMemo<CounterPackItem[]>(() => {
    if (!roster) return [];
    const list: CounterPackItem[] = [];
    for (const pid of PACK_ORDER) {
      const meta = PACK_META[pid];
      const count = save.inventory[pid] ?? 0;
      if (count <= 0) continue;
      list.push({
        key: `std:${pid}`,
        spec: standardPackVisual(pid),
        count,
        locked: false,
        unlockLevel: meta.unlockLevel,
      });
    }
    for (const [tid, count] of Object.entries(save.themeInventory ?? {})) {
      if (count <= 0) continue;
      const meta = roster.themeById.get(tid);
      if (meta) {
        list.push({
          key: `theme:${tid}`,
          spec: themePackVisual(meta),
          count,
          locked: false,
          unlockLevel: meta.unlockLevel,
        });
      }
    }
    return list;
  }, [roster, save.inventory, save.themeInventory]);

  const totalOwned = useMemo(() => Object.keys(save.collection).length, [save.collection]);
  const xpNeeded = getXpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / xpNeeded) * 100));
  const freeClaimReady = now >= save.lastFreeClaimAt + FREE_CLAIM_COOLDOWN_MS;
  const anyModalOpen = Boolean(inspectCard || chestModal);

  if (loadError) {
    return (
      <div className="app-shell">
        <div className="stage-frame error-screen">
          <h2>加载失败</h2>
          <p className="muted">{loadError}</p>
          <button type="button" className="btn-gold" onClick={() => window.location.reload()}>
            重试
          </button>
        </div>
      </div>
    );
  }

  if (!roster) {
    return (
      <div className="app-shell">
        <div className="stage-frame loading-screen">
          <div className="loading-spinner" />
          <h2>EsportsCards</h2>
          <p className="muted">加载中…</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-shell ${anyModalOpen ? 'modal-open' : ''}`}>
      <div className="stage-frame">
        {/* 顶栏 */}
        <header className="stage-header">
          <div className="brand-group">
            <div className="brand-crest">
              <Crown size={20} />
            </div>
            <h1>EsportsCards</h1>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className={`icon-btn ${save.soundEnabled ? 'active' : ''}`}
              onClick={() => setSave((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
              title={save.soundEnabled ? '关闭音效' : '开启音效'}
            >
              {save.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
            <button type="button" className="icon-btn" onClick={handleResetSave} title="重置本地存档">
              <RotateCcw size={16} />
            </button>
          </div>
        </header>

        {/* HUD 状态条 */}
        <div className="hud-bar">
          <div className="level-block">
            <div className="level-top">
              <strong>LV.{save.level}</strong>
              <span className="muted">
                {save.xp} / {xpNeeded} XP
              </span>
            </div>
            <div className="xp-bar-track" aria-label={`当前经验 ${save.xp}/${xpNeeded}`}>
              <div className="xp-bar-fill" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          <div className="hud-right">
            <span className="hud-stat-chip">
              <strong>{totalOwned.toLocaleString()}</strong> / {roster.totalCorpus.toLocaleString()}
            </span>
            <button
              type="button"
              className={`chest-btn ${save.chests > 0 ? 'has-chests' : ''}`}
              disabled={save.chests <= 0}
              onClick={handleOpenChests}
            >
              <PackageOpen size={14} /> 宝箱 {save.chests}
            </button>
          </div>
        </div>

        {/* 精简 3 栏主导航 */}
        <nav className="main-nav" aria-label="主导航">
          <button
            type="button"
            className={`nav-tab ${tab === 'home' ? 'active' : ''}`}
            onClick={() => setTab('home')}
          >
            <Home size={15} /> 卡包台
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'dex' ? 'active' : ''}`}
            onClick={() => {
              setActivePull(null);
              setTab('dex');
            }}
          >
            <BookOpen size={15} /> 图鉴 ({totalOwned})
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'market' ? 'active' : ''}`}
            onClick={() => {
              setActivePull(null);
              setTab('market');
            }}
          >
            <ShoppingBag size={15} /> 市场
            {freeClaimReady && <span className="nav-dot" />}
          </button>
        </nav>

        {toast && (
          <div className="toast-banner" role="status">
            <Sparkles size={14} />
            <span>{toast}</span>
          </div>
        )}

        {/* 主舞台 */}
        <main className="stage-content">
          {tab === 'home' &&
            (activePull ? (
              <RevealStage
                packSpec={activePull.packSpec}
                pullSeq={activePull.pullSeq}
                items={activePull.items}
                remainingOfPack={getPackCount(activePull.packSpec.key, save)}
                inventory={save.inventory}
                themeInventory={save.themeInventory}
                themeById={roster.themeById}
                levelsGained={activePull.levelsGained}
                chestsGained={Math.min(activePull.chestsGained, save.chests)}
                clue={activePull.clue}
                modalOpen={anyModalOpen}
                onInspect={setInspectCard}
                onOpenAnother={(nextKey) => handleOpenSelectedPack(nextKey ?? activePull.packSpec.key)}
                onOpenChests={handleOpenChests}
                onExploreClue={(q) => {
                  setDexQuery(q);
                  setActivePull(null);
                  setTab('dex');
                }}
                onFinish={() => setActivePull(null)}
              />
            ) : (
              <PackCounter
                items={counterItems}
                selectedKey={selectedPackKey}
                recentlyClaimed={recentlyClaimed}
                packsOpened={save.packsOpened}
                freeClaimReady={freeClaimReady}
                freeClaimAmount={FREE_CLAIM_BASIC_AMOUNT}
                modalOpen={anyModalOpen}
                onSelect={setSelectedPackKey}
                onPreparePack={handlePreparePack}
                onOpenPack={(key) => handleOpenSelectedPack(key, { skipTearSound: true })}
                onClaimFreeBasic={handleClaimFreeBasic}
                onGoMarket={() => setTab('market')}
              />
            ))}

          {tab === 'dex' && (
            <DexView
              roster={roster}
              save={save}
              initialQuery={dexQuery}
              onSelectCard={setInspectCard}
              onRedeemGiftCode={handleRedeemGiftCode}
            />
          )}

          {tab === 'market' && (
            <MarketView
              roster={roster}
              save={save}
              onClaimFreeBasic={handleClaimFreeBasic}
              onClaimMarketPack={handleClaimMarketPack}
              onClaimThemePack={handleClaimThemePack}
              onGoOpenPack={handleGoOpenPack}
            />
          )}
        </main>

        <footer className="stage-footer">
          <span>EsportsCards</span>
          <span>Data: Liquipedia (CC-BY-SA 3.0)</span>
        </footer>
      </div>

      <PackClaimOverlay
        event={claimBurst}
        onDone={(seq) => setClaimBurst((prev) => (prev && prev.seq === seq ? null : prev))}
      />

      {chestModal && (
        <ChestModal
          openedCount={chestModal.openedCount}
          rewards={chestModal.rewards}
          themeById={roster.themeById}
          onGoOpenPack={handleGoOpenPack}
          onClose={() => setChestModal(null)}
        />
      )}

      {inspectCard && (
        <CardDetailModal
          card={inspectCard}
          owned={save.collection[inspectCard.id]}
          onClose={() => setInspectCard(null)}
          onToggleFavorite={handleToggleFavorite}
          onShareCopied={() => pushToast('礼物码已复制')}
        />
      )}
    </div>
  );
};
