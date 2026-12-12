import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Gift,
  Lock,
  RefreshCw,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  FREE_CLAIM_BASIC_AMOUNT,
  FREE_CLAIM_COOLDOWN_MS,
  MARKET_CYCLE_MS,
  PACK_META,
  PACK_ORDER,
  THEME_CATEGORY_META,
} from '../game/constants';
import type { LoadedRoster } from '../game/roster';
import type { PackId, SaveState, ThemeCategory, ThemePackMeta } from '../types';
import { CountryFlag } from './CountryFlag';

interface MarketViewProps {
  roster: LoadedRoster;
  save: SaveState;
  onClaimFreeBasic: () => void;
  onClaimMarketPack: (packId: PackId) => void;
  onClaimThemePack: (themeId: string) => void;
  onGoOpenPack: (key: `std:${PackId}` | `theme:${string}`) => void;
  onRestockNow: () => void;
}

function formatMs(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const ROADMAP_MILESTONES = [
  { lv: 1, label: '预选赛 / 联赛 / 项目 / 现役' },
  { lv: 2, label: '国家选手包 / 职责包' },
  { lv: 3, label: '大师赛包 / 退役名宿包' },
  { lv: 4, label: '26 家豪门俱乐部包' },
  { lv: 5, label: '世界赛十连箱（宝箱必送）' },
  { lv: 8, label: '世界冠军包（保底 SSR+）' },
  { lv: 10, label: '名人堂鎏金包（全员 SSR+）' },
];

const CATEGORY_ORDER: ThemeCategory[] = ['champion', 'game', 'country', 'club', 'role', 'status'];

export const MarketView: React.FC<MarketViewProps> = ({
  roster,
  save,
  onClaimFreeBasic,
  onClaimMarketPack,
  onClaimThemePack,
  onGoOpenPack,
  onRestockNow,
}) => {
  const [now, setNow] = useState(() => Date.now());
  const [pulseKey, setPulseKey] = useState<string | null>(null);
  const [catalogCat, setCatalogCat] = useState<ThemeCategory | null>(null);
  const [showRoadmap, setShowRoadmap] = useState(false);

  const triggerCardPulse = (key: string) => {
    setPulseKey(key);
    window.setTimeout(() => {
      setPulseKey((prev) => (prev === key ? null : prev));
    }, 650);
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const freeRem = Math.max(0, save.lastFreeClaimAt + FREE_CLAIM_COOLDOWN_MS - now);
  const canClaimFree = freeRem === 0;
  const nextCycleAt = (Math.floor(now / MARKET_CYCLE_MS) + 1) * MARKET_CYCLE_MS;
  const marketRem = Math.max(0, nextCycleAt - now);

  const marketPacks = PACK_ORDER.filter(
    (pid) => PACK_META[pid].marketLimit > 0 && save.level >= PACK_META[pid].unlockLevel,
  );
  const featuredThemes = useMemo(() => {
    const list: ThemePackMeta[] = [];
    for (const id of save.market.featuredThemes ?? []) {
      const meta = roster.themeById.get(id);
      if (meta && save.level >= meta.unlockLevel) list.push(meta);
    }
    return list;
  }, [save.market.featuredThemes, save.level, roster.themeById]);

  const featuredSet = useMemo(
    () => new Set(featuredThemes.map((t) => t.id)),
    [featuredThemes],
  );

  const unlockedThemes = useMemo(
    () => roster.themes.filter((t) => save.level >= t.unlockLevel),
    [roster.themes, save.level],
  );

  const unlockedCategories = useMemo(
    () => CATEGORY_ORDER.filter((cat) => unlockedThemes.some((t) => t.category === cat)),
    [unlockedThemes],
  );

  const catalogList = useMemo(() => {
    if (!catalogCat) return [];
    return unlockedThemes.filter((t) => t.category === catalogCat);
  }, [catalogCat, unlockedThemes]);

  return (
    <div className="market-view">
      <div className="section-head">
        <div>
          <h2>轮换市场</h2>
        </div>
        <div className="dex-controls">
          <button
            type="button"
            className="btn-ghost-sm"
            onClick={() => setShowRoadmap((v) => !v)}
          >
            <Sparkles size={13} /> 解锁路线 · LV.{save.level}{' '}
            {showRoadmap ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          <button type="button" className="btn-ghost-sm" onClick={onRestockNow} title="刷新本轮库存">
            <RefreshCw size={13} /> 刷新库存
          </button>
        </div>
      </div>

      {/* 可折叠的等级解锁路线 */}
      {showRoadmap && (
        <div className="unlock-roadmap">
          <div className="unlock-roadmap-track">
            {ROADMAP_MILESTONES.map((m) => {
              const reached = save.level >= m.lv;
              return (
                <div key={m.lv} className={`roadmap-node ${reached ? 'is-unlocked' : ''}`}>
                  <strong>LV.{m.lv}</strong>
                  <span>{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 定时免费补给 */}
      <div className={`free-claim-banner ${pulseKey === 'basic' ? 'is-claimed-flash' : ''}`}>
        <div className="free-claim-info">
          <Gift size={20} />
          <div>
            <h3>预选赛包 ×{FREE_CLAIM_BASIC_AMOUNT}</h3>
            {!canClaimFree && <p className="muted">冷却中 · {formatMs(freeRem)}</p>}
          </div>
        </div>
        <button
          type="button"
          className={canClaimFree ? 'btn-gold' : 'btn-secondary'}
          disabled={!canClaimFree}
          onClick={() => {
            triggerCardPulse('basic');
            onClaimFreeBasic();
          }}
        >
          {canClaimFree ? `领取 ×${FREE_CLAIM_BASIC_AMOUNT}` : formatMs(freeRem)}
        </button>
      </div>

      {/* 本轮专项主题包 */}
      <div className="market-subhead">
        <span>
          <Sparkles size={14} /> 专项主题包
        </span>
        <span className="muted">
          <Clock size={13} /> {formatMs(marketRem)}
        </span>
      </div>

      <div className="featured-theme-grid">
        {featuredThemes.map((t) => {
          const claimed = (save.market.claimedThemes[t.id] ?? 0) >= 1;
          const locked = save.level < t.unlockLevel;
          const owned = save.themeInventory[t.id] ?? 0;
          const catLabel = THEME_CATEGORY_META[t.category]?.label ?? t.category;

          return (
            <div
              key={t.id}
              className={`featured-theme-card ${locked ? 'is-locked' : ''} ${pulseKey === t.id ? 'is-claimed-flash' : ''}`}
              style={
                {
                  '--pack-from': t.accentFrom,
                  '--pack-to': t.accentTo,
                  '--pack-foil': t.foilHighlight,
                } as React.CSSProperties
              }
            >
              <div className="featured-theme-banner">
                <div className="featured-theme-top">
                  <span className="featured-tier-tag">{catLabel}</span>
                  <span className="featured-pool-tag">{t.poolSize} 人池</span>
                </div>
                <div className="featured-theme-emblem">
                  {t.countryCode ? (
                    <CountryFlag code={t.countryCode} size="md" title={t.name} />
                  ) : t.category === 'champion' ? (
                    <Trophy size={20} />
                  ) : t.category === 'club' ? (
                    <Shield size={20} />
                  ) : (
                    <Crown size={20} />
                  )}
                  <strong>{t.name}</strong>
                </div>
                <span className="featured-theme-en">{t.enName}</span>
              </div>

              <div className="featured-theme-body">
                <p className="muted">{t.subtitle}</p>
                <div className="market-stock-row">
                  <span>{locked ? `LV.${t.unlockLevel} 解锁` : claimed ? '已领' : '库存 1 / 1'}</span>
                  <span>仓库 ×{owned}</span>
                </div>
                <div className="featured-theme-actions">
                  <button
                    type="button"
                    className={locked || claimed ? 'btn-secondary full' : 'btn-gold full'}
                    disabled={locked || claimed}
                    onClick={() => {
                      triggerCardPulse(t.id);
                      onClaimThemePack(t.id);
                    }}
                  >
                    {locked ? (
                      <>
                        <Lock size={13} /> LV.{t.unlockLevel} 解锁
                      </>
                    ) : claimed ? (
                      '已领取'
                    ) : (
                      '领取'
                    )}
                  </button>
                  {owned > 0 && (
                    <button
                      type="button"
                      className="btn-ghost-sm"
                      onClick={() => onGoOpenPack(`theme:${t.id}`)}
                    >
                      去拆包
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 本轮常规卡包 */}
      <div className="market-subhead">
        <span>
          <ShoppingBag size={14} /> 常规卡包
        </span>
        <span className="muted">
          <Clock size={13} /> {formatMs(marketRem)}
        </span>
      </div>

      <div className="market-grid">
        {marketPacks.map((pid) => {
          const meta = PACK_META[pid];
          const locked = save.level < meta.unlockLevel;
          const used = save.market.claimed[pid] ?? 0;
          const remaining = Math.max(0, meta.marketLimit - used);
          const owned = save.inventory[pid] ?? 0;
          return (
            <div
              key={pid}
              className={`market-card ${locked ? 'is-locked' : ''} ${pulseKey === pid ? 'is-claimed-flash' : ''}`}
              style={
                {
                  '--pack-from': meta.accentFrom,
                  '--pack-to': meta.accentTo,
                } as React.CSSProperties
              }
            >
              <div className="market-pack-thumb">
                <span className="market-badge">{meta.badge}</span>
                <strong>{meta.name}</strong>
              </div>
              <div className="market-card-info">
                <h4>{meta.name}</h4>
                <p className="muted">{meta.subtitle}</p>
                <div className="market-stock-row">
                  <span>{locked ? `LV.${meta.unlockLevel} 解锁` : `库存 ${remaining} / ${meta.marketLimit}`}</span>
                  <span>仓库 ×{owned}</span>
                </div>
                <button
                  type="button"
                  className={locked || remaining <= 0 ? 'btn-secondary full' : 'btn-gold full'}
                  disabled={locked || remaining <= 0}
                  onClick={() => {
                    triggerCardPulse(pid);
                    onClaimMarketPack(pid);
                  }}
                >
                  {locked ? (
                    <>
                      <Lock size={13} /> LV.{meta.unlockLevel} 解锁
                    </>
                  ) : remaining > 0 ? (
                    '领取 ×1'
                  ) : (
                    '已领完'
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* 专项目录（仅展示已解锁品类） */}
      <div className="market-subhead">
        <span>
          <Crown size={14} /> 已解锁专项目录 ({unlockedThemes.length})
        </span>
      </div>
      <div className="filter-bar">
        {unlockedCategories.map((cat) => {
          const cnt = unlockedThemes.filter((t) => t.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={`filter-chip ${catalogCat === cat ? 'active' : ''}`}
              onClick={() => setCatalogCat((prev) => (prev === cat ? null : cat))}
            >
              {THEME_CATEGORY_META[cat].label} ({cnt})
            </button>
          );
        })}
      </div>

      {catalogCat && (
        <div className="theme-catalog-strip">
          {catalogList.map((t) => {
            const onSale = featuredSet.has(t.id);
            const owned = save.themeInventory[t.id] ?? 0;
            return (
              <div key={t.id} className={`catalog-pill ${onSale ? 'is-onsale' : ''}`}>
                {t.countryCode && <CountryFlag code={t.countryCode} size="sm" />}
                <strong>{t.name}</strong>
                <span>{t.poolSize} 人</span>
                <span className="catalog-meta">LV.{t.unlockLevel}+</span>
                {onSale && <em className="catalog-live-dot">本轮在架</em>}
                {owned > 0 && <em className="catalog-owned">×{owned}</em>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
