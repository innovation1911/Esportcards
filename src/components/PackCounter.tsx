import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  Lock,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { PackSelectionKey, PackVisualSpec, Rarity } from '../types';
import { BoosterPack } from './BoosterPack';
import { CountryFlag } from './CountryFlag';

export interface CounterPackItem {
  key: PackSelectionKey;
  spec: PackVisualSpec;
  count: number;
  locked: boolean;
  unlockLevel: number;
}

interface PackCounterProps {
  items: CounterPackItem[];
  selectedKey: PackSelectionKey;
  recentlyClaimed: Record<string, { delta: number; seq: number }>;
  packsOpened: number;
  freeClaimReady: boolean;
  freeClaimAmount: number;
  modalOpen: boolean;
  onSelect: (key: PackSelectionKey) => void;
  onPreparePack: (key: PackSelectionKey) => Promise<Rarity | null>;
  onOpenPack: (key: PackSelectionKey) => void;
  onClaimFreeBasic: () => void;
  onGoMarket: () => void;
}

type CounterFilter = 'all' | 'standard' | 'theme';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

/**
 * 实体卡店风格横版滑动柜台（PackCounter）：
 * - 常规卡包 + 已领取的专项主题包并排陈列在暗黑镀金玻璃柜台上
 * - 支持横向手势滑动、鼠标滚轮切换、左右箭头、键盘方向键与点击侧翼卡包快速滑入中央
 * - 居中聚焦的卡包自动激活完整 3D 倾斜与顶部物理铝箔撕口，就地撕包！
 */
export const PackCounter: React.FC<PackCounterProps> = ({
  items,
  selectedKey,
  recentlyClaimed,
  packsOpened,
  freeClaimReady,
  freeClaimAmount,
  modalOpen,
  onSelect,
  onPreparePack,
  onOpenPack,
  onClaimFreeBasic,
  onGoMarket,
}) => {
  const [filter, setFilter] = useState<CounterFilter>('all');
  const trackRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dockRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const scrollTimerRef = useRef<number | null>(null);
  const programmaticUntilRef = useRef(0);
  const wheelLockRef = useRef(0);

  const stdCount = useMemo(
    () => items.filter((it) => it.spec.kind === 'standard').reduce((s, x) => s + x.count, 0),
    [items],
  );

  const themeCount = useMemo(
    () => items.filter((it) => it.spec.kind === 'theme').reduce((s, x) => s + x.count, 0),
    [items],
  );

  const totalCount = stdCount + themeCount;

  const visibleItems = useMemo(() => {
    if (filter === 'standard') return items.filter((it) => it.spec.kind === 'standard');
    if (filter === 'theme') return items.filter((it) => it.spec.kind === 'theme');
    return items;
  }, [items, filter]);

  // 如果当前过滤下不含 selectedKey，自动回退到可见列表第一个
  const activeIndex = useMemo(() => {
    const idx = visibleItems.findIndex((it) => it.key === selectedKey);
    return idx >= 0 ? idx : 0;
  }, [visibleItems, selectedKey]);

  const activeItem = visibleItems[activeIndex] ?? items[0];

  useEffect(() => {
    if (filter === 'standard' && stdCount === 0 && items.length > 0) setFilter('all');
    else if (filter === 'theme' && themeCount === 0 && items.length > 0) setFilter('all');
  }, [filter, stdCount, themeCount, items.length]);

  useEffect(() => {
    if (visibleItems.length > 0 && !visibleItems.some((it) => it.key === selectedKey)) {
      onSelect(visibleItems[0].key);
    }
  }, [visibleItems, selectedKey, onSelect]);

  const scrollToKey = useCallback((key: PackSelectionKey, instant = false) => {
    const track = trackRef.current;
    const slot = slotRefs.current.get(key);
    if (!track || !slot) return;
    const targetLeft = slot.offsetLeft - (track.clientWidth - slot.offsetWidth) / 2;
    programmaticUntilRef.current = Date.now() + (instant ? 120 : 480);
    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: instant ? 'auto' : 'smooth',
    });
  }, []);

  // 当选中的卡包变化（如外部宝箱跳转或切换筛选）时平滑居中，并同步底部速选条
  useEffect(() => {
    if (!activeItem) return;
    const raf = requestAnimationFrame(() => {
      scrollToKey(activeItem.key, false);
      const dockEl = dockRefs.current.get(activeItem.key);
      dockEl?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
    return () => cancelAnimationFrame(raf);
  }, [activeItem?.key, filter, scrollToKey]);

  // 初次挂载瞬间定位居中
  useEffect(() => {
    if (!activeItem) return;
    const raf = requestAnimationFrame(() => scrollToKey(activeItem.key, true));
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stepSelection = useCallback(
    (delta: number) => {
      if (visibleItems.length === 0) return;
      const nextIdx = Math.max(0, Math.min(visibleItems.length - 1, activeIndex + delta));
      if (nextIdx === activeIndex) return;
      const nextItem = visibleItems[nextIdx];
      onSelect(nextItem.key);
      scrollToKey(nextItem.key, false);
    },
    [visibleItems, activeIndex, onSelect, scrollToKey],
  );

  // 键盘左右方向键切柜台卡包
  useEffect(() => {
    if (modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSelection(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSelection(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, stepSelection]);

  // 手动横滑后自动选中距离柜台中心最近的卡包
  const handleTrackScroll = () => {
    if (Date.now() < programmaticUntilRef.current) return;
    if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      scrollTimerRef.current = null;
      const track = trackRef.current;
      if (!track || visibleItems.length === 0) return;
      const centerX = track.scrollLeft + track.clientWidth / 2;
      let bestKey: PackSelectionKey | null = null;
      let bestDist = Infinity;
      for (const it of visibleItems) {
        const el = slotRefs.current.get(it.key);
        if (!el) continue;
        const elCenter = el.offsetLeft + el.offsetWidth / 2;
        const dist = Math.abs(elCenter - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          bestKey = it.key;
        }
      }
      if (bestKey && bestKey !== selectedKey) {
        onSelect(bestKey);
      }
    }, 90);
  };

  // 鼠标滚轮在柜台区域支持顺滑步进切换卡包
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const primaryDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) < 12) return;
    const now = Date.now();
    if (now < wheelLockRef.current) return;
    wheelLockRef.current = now + 220;
    stepSelection(primaryDelta > 0 ? 1 : -1);
  };

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, []);

  const activeSpec = activeItem?.spec;

  return (
    <section
      className="counter-stage"
      style={
        activeSpec
          ? ({
              '--counter-glow': activeSpec.foilHighlight,
              '--counter-accent': activeSpec.accentFrom,
            } as React.CSSProperties)
          : undefined
      }
    >
      {/* 柜台顶部精简筛选与快捷操作 */}
      <div className="counter-toolbar">
        <div className="counter-filter-pills">
          <button
            type="button"
            className={`filter-chip ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            全部 ({totalCount})
          </button>
          {stdCount > 0 && (
            <button
              type="button"
              className={`filter-chip ${filter === 'standard' ? 'active' : ''}`}
              onClick={() => setFilter('standard')}
            >
              常规 ({stdCount})
            </button>
          )}
          {themeCount > 0 && (
            <button
              type="button"
              className={`filter-chip ${filter === 'theme' ? 'active' : ''}`}
              onClick={() => setFilter('theme')}
            >
              专项 ({themeCount})
            </button>
          )}
        </div>

        <div className="counter-toolbar-right">
          <span className="muted">已拆 {packsOpened} 包</span>
          {freeClaimReady && (
            <button type="button" className="quick-claim-btn" onClick={onClaimFreeBasic}>
              <Gift size={12} /> 领 ×{freeClaimAmount}
            </button>
          )}
          <button type="button" className="btn-link" onClick={onGoMarket}>
            去市场 →
          </button>
        </div>
      </div>

      {/* 横版实体玻璃柜台货架 */}
      {visibleItems.length === 0 ? (
        <div className="counter-empty-shelf">
          <p>{items.length === 0 ? '暂无可拆卡包' : '当前分类暂无卡包'}</p>
          <div className="chest-modal-actions">
            {freeClaimReady && (
              <button type="button" className="btn-gold-sm" onClick={onClaimFreeBasic}>
                <Gift size={13} /> 领取预选赛包 ×{freeClaimAmount}
              </button>
            )}
            <button type="button" className="btn-secondary-sm" onClick={onGoMarket}>
              前往市场
            </button>
          </div>
        </div>
      ) : (
        <div className="counter-showcase" onWheel={handleWheel}>
          <div className="counter-ambient-glow" aria-hidden="true" />

          {visibleItems.length > 1 && (
            <button
              type="button"
              className="counter-nav-btn is-left"
              disabled={activeIndex <= 0}
              onClick={() => stepSelection(-1)}
              aria-label="上一个卡包"
            >
              <ChevronLeft size={20} />
            </button>
          )}

          <div
            ref={trackRef}
            className="counter-track"
            onScroll={handleTrackScroll}
          >
            {visibleItems.map((item, idx) => {
              const isActive = idx === activeIndex;
              const dist = idx - activeIndex;
              const justClaimed = recentlyClaimed[item.key];
              const { spec } = item;

              return (
                <div
                  key={item.key}
                  ref={(el) => {
                    if (el) slotRefs.current.set(item.key, el);
                    else slotRefs.current.delete(item.key);
                  }}
                  className={`counter-slot ${isActive ? 'is-active' : 'is-side'} ${dist < 0 ? 'is-left-side' : dist > 0 ? 'is-right-side' : ''} ${item.locked ? 'is-locked' : ''} ${justClaimed ? 'is-just-claimed' : ''}`}
                >
                  {justClaimed && (
                    <span key={justClaimed.seq} className="pack-tile-delta">
                      +{justClaimed.delta}
                    </span>
                  )}

                  {isActive ? (
                    <BoosterPack
                      spec={spec}
                      count={item.count}
                      hideInstruction
                      onPrepareOpen={() => onPreparePack(item.key)}
                      onOpen={() => onOpenPack(item.key)}
                    />
                  ) : (
                    <button
                      type="button"
                      className={`counter-stand-pack ${spec.isGold ? 'is-gold' : ''} ${item.count <= 0 ? 'is-empty' : ''}`}
                      style={
                        {
                          '--pack-from': spec.accentFrom,
                          '--pack-to': spec.accentTo,
                          '--pack-foil': spec.foilHighlight,
                        } as React.CSSProperties
                      }
                      onClick={() => {
                        onSelect(item.key);
                        scrollToKey(item.key, false);
                      }}
                    >
                      <div className="stand-crimp-top" />
                      <div className="stand-body">
                        <div className="stand-top-meta">
                          <span className="pack-badge-chip">{spec.badge}</span>
                          {item.locked ? (
                            <span className="pack-lock-tag">
                              <Lock size={10} /> LV.{item.unlockLevel}
                            </span>
                          ) : (
                            <span className="pack-count-chip">×{item.count}</span>
                          )}
                        </div>

                        <div className="stand-emblem">
                          <div className="stand-crest-ring">
                            {spec.countryCode ? (
                              <CountryFlag code={spec.countryCode} size="md" title={spec.name} />
                            ) : spec.category === 'champion' ? (
                              <Trophy size={24} />
                            ) : spec.category === 'club' ? (
                              <Shield size={24} />
                            ) : (
                              <Crown size={26} />
                            )}
                          </div>
                          <div className="stand-title-cn">{spec.name}</div>
                          <div className="stand-title-en">{spec.enName}</div>
                        </div>

                        <div className="stand-bottom">
                          <span>
                            <Sparkles size={10} /> {spec.cardCount} CARDS
                          </span>
                        </div>
                      </div>
                      <div className="stand-crimp-bottom" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {visibleItems.length > 1 && (
            <button
              type="button"
              className="counter-nav-btn is-right"
              disabled={activeIndex >= visibleItems.length - 1}
              onClick={() => stepSelection(1)}
              aria-label="下一个卡包"
            >
              <ChevronRight size={20} />
            </button>
          )}

          {/* 实体玻璃柜台发光台面 */}
          <div className="counter-shelf-ledge" aria-hidden="true">
            <div className="counter-shelf-highlight" />
          </div>
        </div>
      )}

      {/* 当前居中卡包操作提示 + 底部柜台快速跳转条 */}
      {activeItem && (
        <div className="counter-caption-row">
          <span className="counter-active-hint">
            {activeItem.locked
              ? `LV.${activeItem.unlockLevel} 解锁 · ${activeItem.spec.name}`
              : activeItem.count <= 0
                ? `${activeItem.spec.name} 库存为 0 · 左右滑动切换或前往市场`
                : `点击或滑动顶部撕开 ${activeItem.spec.name}（余 ${activeItem.count} 包）`}
          </span>
        </div>
      )}

      {visibleItems.length > 1 && (
        <div className="counter-dock">
          {visibleItems.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.key}
                ref={(el) => {
                  if (el) dockRefs.current.set(item.key, el);
                  else dockRefs.current.delete(item.key);
                }}
                type="button"
                className={`counter-dock-pill ${isActive ? 'is-active' : ''} ${item.count <= 0 ? 'is-empty' : ''}`}
                style={
                  {
                    '--pack-from': item.spec.accentFrom,
                    '--pack-foil': item.spec.foilHighlight,
                  } as React.CSSProperties
                }
                onClick={() => {
                  onSelect(item.key);
                  scrollToKey(item.key, false);
                }}
              >
                {item.spec.countryCode && <CountryFlag code={item.spec.countryCode} size="sm" />}
                <span>{item.spec.name}</span>
                {item.locked ? (
                  <em className="dock-lock">LV.{item.unlockLevel}</em>
                ) : (
                  <em>×{item.count}</em>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};
