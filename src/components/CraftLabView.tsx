import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Search, Sparkles, X } from 'lucide-react';
import { CRAFT_TIERS, GAME_META, GAME_ORDER, RARITIES, RARITY_META } from '../game/constants';
import { loadRarityShards, type LoadedRoster } from '../game/roster';
import type { CraftTier, GameId, PlayerCard, Rarity } from '../types';
import { TradingCard } from './TradingCard';

interface CraftLabViewProps {
  roster: LoadedRoster;
  onInspect: (card: PlayerCard) => void;
  onTriggerDemoWalkout: (card: PlayerCard) => void;
}

const INITIAL_HIGH_RARITIES: Rarity[] = ['SSP', 'SP', 'UR'];

/**
 * 风格 A 暗黑烫金球星卡 · 工艺打样展厅（支持 6,210 人全量库按需懒加载）
 * - 默认优先载入 SEC / SSP / SP / UR 共 ~406 位高阶明星（全部已本地预缓存静态头像，秒开零延迟）
 * - 点击 SSR / SR / R / UC / N 或“全部稀有度”时再按需拉取对应静态分片
 */
export const CraftLabView: React.FC<CraftLabViewProps> = ({
  roster,
  onInspect,
  onTriggerDemoWalkout,
}) => {
  const [selectedGame, setSelectedGame] = useState<GameId | 'ALL'>('ALL');
  const [selectedRarity, setSelectedRarity] = useState<Rarity | 'HIGH' | 'ALL'>('HIGH');
  const [query, setQuery] = useState('');
  const [loadedCards, setLoadedCards] = useState<PlayerCard[]>([]);
  const [loadingShards, setLoadingShards] = useState(true);
  const [showcaseId, setShowcaseId] = useState<number>(0);
  const [gridCraft, setGridCraft] = useState<CraftTier>(0);
  const [visibleLimit, setVisibleLimit] = useState(48);

  useEffect(() => {
    let cancelled = false;
    const targets: Rarity[] =
      selectedRarity === 'HIGH'
        ? INITIAL_HIGH_RARITIES
        : selectedRarity === 'ALL'
          ? RARITIES
          : [selectedRarity];

    setLoadingShards(true);
    loadRarityShards(roster, targets)
      .then((cards) => {
        if (cancelled) return;
        setLoadedCards(cards);
        setShowcaseId((prev) => (prev && cards.some((c) => c.id === prev) ? prev : cards[0]?.id ?? 0));
      })
      .finally(() => {
        if (!cancelled) setLoadingShards(false);
      });

    return () => {
      cancelled = true;
    };
  }, [roster, selectedRarity]);

  const showcaseCard = useMemo(
    () => loadedCards.find((c) => c.id === showcaseId) ?? loadedCards[0],
    [loadedCards, showcaseId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return loadedCards.filter((c) => {
      if (selectedGame !== 'ALL' && c.game !== selectedGame) return false;
      if (q) {
        const gMeta = GAME_META[c.game];
        const clubsStr = c.clubs ? c.clubs.join(' ') : '';
        const hay = `${c.handle} ${c.realName} ${c.team} ${c.teamShort} ${clubsStr} ${c.countryName} ${c.role} ${gMeta.short} ${gMeta.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [loadedCards, selectedGame, query]);

  return (
    <div className="craft-lab-view">
      <div className="section-head">
        <div>
          <h2>卡面与工艺</h2>
        </div>
      </div>

      {/* 区块 1：3 档重复卡自动升阶工艺横向打样 */}
      {showcaseCard && (
        <section className="lab-panel">
          <div className="lab-panel-head">
            <div>
              <h3>工艺对比 · {showcaseCard.handle}</h3>
            </div>
            <div className="lab-model-controls">
              <select
                className="select-pill"
                value={showcaseCard.id}
                onChange={(e) => setShowcaseId(Number(e.target.value))}
              >
                {loadedCards.slice(0, 120).map((c) => (
                  <option key={c.id} value={c.id}>
                    [{c.rarity}] {c.handle} ({GAME_META[c.game].short})
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn-gold-sm"
                onClick={() => onTriggerDemoWalkout(showcaseCard)}
              >
                <Sparkles size={13} /> 预览 Walkout
              </button>
            </div>
          </div>

          <div className="craft-compare-grid">
            {CRAFT_TIERS.map((meta) => (
              <div key={meta.tier} className="craft-compare-slot">
                <div className="craft-slot-header">
                  <strong style={{ color: meta.color }}>{meta.label}</strong>
                  <span>持有 ×{meta.minCount}</span>
                </div>
                <div className="craft-slot-card-scale">
                  <TradingCard
                    card={showcaseCard}
                    count={meta.minCount}
                    craftTierOverride={meta.tier}
                    onClick={() => onInspect(showcaseCard)}
                  />
                </div>
                <p className="craft-slot-desc">{meta.desc}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 区块 2：全量选手按需检视矩阵 */}
      <section className="lab-panel">
        <div className="lab-panel-head">
          <div>
            <h3>
              全库选手 ({filtered.length.toLocaleString()} / {roster.totalCorpus.toLocaleString()})
            </h3>
          </div>
          <div className="lab-model-controls">
            <div className="search-box">
              <Search size={14} />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(48);
                }}
                placeholder="搜选手 / 俱乐部 / 国家…"
              />
              {query && (
                <button type="button" className="search-clear-btn" onClick={() => setQuery('')}>
                  <X size={13} />
                </button>
              )}
            </div>
            <div className="craft-pill-row">
              {CRAFT_TIERS.map((c) => (
                <button
                  key={c.tier}
                  type="button"
                  className={`craft-switch-btn ${gridCraft === c.tier ? 'active' : ''}`}
                  onClick={() => setGridCraft(c.tier)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="filter-bar">
          <button
            type="button"
            className={`filter-chip ${selectedGame === 'ALL' ? 'active' : ''}`}
            onClick={() => {
              setSelectedGame('ALL');
              setVisibleLimit(48);
            }}
          >
            全 10 项
          </button>
          {GAME_ORDER.map((gid) => (
            <button
              key={gid}
              type="button"
              className={`filter-chip ${selectedGame === gid ? 'active' : ''}`}
              onClick={() => {
                setSelectedGame(gid);
                setVisibleLimit(48);
              }}
            >
              {GAME_META[gid].short} ({roster.gameCounts[gid] ?? 0})
            </button>
          ))}
        </div>

        <div className="rarity-tabs">
          <button
            type="button"
            className={`rarity-tab ${selectedRarity === 'HIGH' ? 'active' : ''}`}
            onClick={() => {
              setSelectedRarity('HIGH');
              setVisibleLimit(48);
            }}
          >
            高阶殿堂 (SEC–UR)
          </button>
          <button
            type="button"
            className={`rarity-tab ${selectedRarity === 'ALL' ? 'active' : ''}`}
            onClick={() => {
              setSelectedRarity('ALL');
              setVisibleLimit(48);
            }}
          >
            全部 {roster.totalCorpus.toLocaleString()}
          </button>
          {[...RARITIES].reverse().map((r) => (
            <button
              key={r}
              type="button"
              className={`rarity-tab ${selectedRarity === r ? 'active' : ''}`}
              style={{ '--tab-color': RARITY_META[r].color } as React.CSSProperties}
              onClick={() => {
                setSelectedRarity(r);
                setVisibleLimit(48);
              }}
            >
              {r} <span>{roster.rarityCounts[r] ?? 0}</span>
            </button>
          ))}
        </div>

        {loadingShards ? (
          <div className="empty-state">
            <p>正在按需装载所选稀有度分片…</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <p>当前筛选条件下暂无选手，试试切换稀有度或清空搜索关键词。</p>
          </div>
        ) : (
          <>
            <div className="dex-grid">
              {filtered.slice(0, visibleLimit).map((card) => (
                <div key={card.id} className="lab-card-cell">
                  <TradingCard
                    card={card}
                    compact
                    craftTierOverride={gridCraft}
                    onClick={() => onInspect(card)}
                  />
                  <button
                    type="button"
                    className="lab-walkout-mini-btn"
                    onClick={() => onTriggerDemoWalkout(card)}
                    title="试看 Walkout 揭晓"
                  >
                    <Eye size={11} /> 预览演出
                  </button>
                </div>
              ))}
            </div>
            {filtered.length > visibleLimit && (
              <div style={{ marginTop: 18, textAlign: 'center' }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setVisibleLimit((n) => n + 48)}
                >
                  加载更多（剩余 {(filtered.length - visibleLimit).toLocaleString()} 位）
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
