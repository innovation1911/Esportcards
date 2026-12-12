import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  Layers,
  PackageOpen,
  Repeat,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  GAME_META,
  getCraftMeta,
  getPortraitUrl,
  PACK_META,
  PACK_ORDER,
  RARITY_META,
  RARITY_ORDER,
} from '../game/constants';
import type { PulledCardOutcome } from '../game/engine';
import { sound } from '../game/sound';
import type {
  PackId,
  PackSelectionKey,
  PackVisualSpec,
  PlayerCard,
  PullSummaryClue,
  RevealMode,
  ThemePackMeta,
} from '../types';
import { CountryFlag } from './CountryFlag';
import { ParticleBurst } from './ParticleBurst';
import { markPortraitLoaded, TradingCard } from './TradingCard';

export interface RevealStageProps {
  packSpec: PackVisualSpec;
  isDemo?: boolean;
  pullSeq: number;
  items: PulledCardOutcome[];
  remainingOfPack: number;
  inventory: Record<PackId, number>;
  themeInventory: Record<string, number>;
  themeById: Map<string, ThemePackMeta>;
  levelsGained: number;
  chestsGained: number;
  clue: PullSummaryClue | null;
  modalOpen: boolean;
  onInspect: (card: PlayerCard) => void;
  onOpenAnother: (key?: PackSelectionKey) => void;
  onOpenChests: () => void;
  onExploreClue: (query: string) => void;
  onFinish: () => void;
}

/**
 * 翻卡与 FIFA Walkout 逐层线索状态机：
 * back       -> 卡背感应待触发
 * fakeout    -> UR/SP/SSP/SEC 假金光骤停异变（金转彩！）
 * clue1      -> Walkout 第 1 层：游戏项目大徽章
 * clue2      -> Walkout 第 2 层：国籍国旗 + 赛场位置
 * clue3      -> Walkout 第 3 层：代表战队主色大标
 * flipped    -> 正式爆光揭晓选手真身！
 */
type RevealPhase = 'back' | 'fakeout' | 'clue1' | 'clue2' | 'clue3' | 'flipped';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export const RevealStage: React.FC<RevealStageProps> = ({
  packSpec,
  isDemo = false,
  pullSeq,
  items,
  remainingOfPack,
  inventory,
  themeInventory,
  themeById,
  levelsGained,
  chestsGained,
  clue,
  modalOpen,
  onInspect,
  onOpenAnother,
  onOpenChests,
  onExploreClue,
  onFinish,
}) => {
  const [activeSeq, setActiveSeq] = useState(pullSeq);
  const [index, setIndex] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [revealMode, setRevealMode] = useState<RevealMode>('step');
  const [phase, setPhase] = useState<RevealPhase>('back');
  const [isFakeout, setIsFakeout] = useState(false);
  const [fakeoutBroken, setFakeoutBroken] = useState(false);
  const [burst, setBurst] = useState<{
    key: number;
    color: string;
    intensity: 'low' | 'medium' | 'high' | 'mythic';
    rainbow: boolean;
  }>({ key: 0, color: '#f5c84c', intensity: 'low', rainbow: false });
  const [flashKey, setFlashKey] = useState(0);
  const [showFlash, setShowFlash] = useState(false);
  const [shakeActive, setShakeActive] = useState(false);
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(() => new Set());

  const revealedRef = useRef<Set<number>>(revealedIndices);
  revealedRef.current = revealedIndices;
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const bestIndex = useMemo(() => {
    if (items.length === 0) return 0;
    let best = 0;
    for (let i = 1; i < items.length; i++) {
      const a = items[i].card;
      const b = items[best].card;
      const diff = RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity];
      if (diff > 0 || (diff === 0 && a.rating > b.rating)) best = i;
    }
    return best;
  }, [items]);

  const isHighlightAt = useCallback(
    (idx: number) => {
      const it = items[idx];
      if (!it) return false;
      return idx === bestIndex || RARITY_ORDER[it.card.rarity] >= RARITY_ORDER.SSR || it.upgradedCraft;
    },
    [items, bestIndex],
  );

  const findNextHighlight = useCallback(
    (fromIdx: number) => {
      for (let i = fromIdx; i < items.length; i++) {
        if (isHighlightAt(i)) return i;
      }
      return -1;
    },
    [items.length, isHighlightAt],
  );

  if (activeSeq !== pullSeq) {
    setActiveSeq(pullSeq);
    setShowSummary(false);
    setShowFlash(false);
    setShakeActive(false);
    setIsFakeout(false);
    setFakeoutBroken(false);
    setPhase('back');
    const fresh = new Set<number>();
    if (items.length > 1 && revealMode === 'highlights') {
      const firstHl = findNextHighlight(0);
      if (firstHl > 0) {
        for (let i = 0; i < firstHl; i++) fresh.add(i);
        setIndex(firstHl);
      } else {
        setIndex(0);
      }
    } else {
      setIndex(0);
    }
    setRevealedIndices(fresh);
  }

  // 预加载当前包全部选手头像
  useEffect(() => {
    items.forEach((it) => {
      const url = getPortraitUrl(it.card);
      if (!url) return;
      const img = new Image();
      img.onload = () => markPortraitLoaded(url);
      img.src = url;
      if (img.complete && img.naturalWidth > 0) markPortraitLoaded(url);
    });
  }, [items]);

  const completeReveal = useCallback(
    (targetIdx: number, outcome: PulledCardOutcome) => {
      clearTimers();
      setPhase('flipped');
      setFakeoutBroken(true);
      setRevealedIndices((prev) => {
        if (prev.has(targetIdx)) return prev;
        const next = new Set(prev);
        next.add(targetIdx);
        revealedRef.current = next;
        return next;
      });

      const card = outcome.card;
      sound.playFlip();
      sound.playReveal(card.rarity);
      if (outcome.upgradedCraft) {
        schedule(() => sound.playCraftUpgrade(), 220);
      }

      const ord = RARITY_ORDER[card.rarity];
      if (ord >= RARITY_ORDER.UC) {
        const meta = RARITY_META[card.rarity];
        const intensity =
          ord >= RARITY_ORDER.SP ? 'mythic' : ord >= RARITY_ORDER.SSR ? 'high' : ord >= RARITY_ORDER.R ? 'medium' : 'low';
        const rainbow = ord >= RARITY_ORDER.UR || outcome.craftTier >= 2;
        setBurst((prev) => ({
          key: prev.key + 1,
          color: meta.color,
          intensity,
          rainbow,
        }));
      }
      if (ord >= RARITY_ORDER.SR) {
        setFlashKey((k) => k + 1);
        setShowFlash(true);
        schedule(() => setShowFlash(false), 540);
      }
      if (ord >= RARITY_ORDER.SSR) {
        setShakeActive(true);
        schedule(() => setShakeActive(false), 480);
      }
    },
    [clearTimers, schedule],
  );

  // 每张卡进入舞台时的初始编排
  useEffect(() => {
    if (activeSeq !== pullSeq || showSummary) return;
    const item = items[index];
    if (!item) return;

    clearTimers();
    if (revealedRef.current.has(index)) {
      setPhase('flipped');
      setShowFlash(false);
      setShakeActive(false);
      return;
    }

    setPhase('back');
    setShowFlash(false);
    setShakeActive(false);

    const rarity = item.card.rarity;
    if (rarity === 'N' || rarity === 'UC') {
      setIsFakeout(false);
      setFakeoutBroken(false);
      schedule(() => completeReveal(index, item), 70);
    } else if (rarity === 'R' || rarity === 'SR') {
      setIsFakeout(false);
      setFakeoutBroken(false);
      sound.playSuspense(rarity);
      schedule(() => completeReveal(index, item), 260);
    } else {
      // SSR+ 触发 FIFA Walkout 演出待机；UR / SP / SSP 有 55% 概率假金光反转！
      const fake = (rarity === 'UR' || rarity === 'SP' || rarity === 'SSP') && Math.random() < 0.55;
      setIsFakeout(fake);
      setFakeoutBroken(!fake);
      sound.playSuspense(fake ? 'SSR' : rarity);
    }

    return () => clearTimers();
  }, [activeSeq, pullSeq, index, showSummary, items, clearTimers, schedule, completeReveal]);

  const current = items[index];
  const displayPackName = isDemo ? `${packSpec.name} · 演出预览` : packSpec.name;
  const isLast = index >= items.length - 1;

  /** 开始或快进 Walkout 逐层线索揭晓 */
  const handleTriggerOrSkip = useCallback(() => {
    if (!current || showSummary || phase === 'flipped') return;

    const rarity = current.card.rarity;
    const ord = RARITY_ORDER[rarity];

    // 如果已经在 Walkout 动画中，点击/空格直接跳过剩余线索、立刻揭晓真身！
    if (phase !== 'back') {
      completeReveal(index, current);
      return;
    }

    if (ord < RARITY_ORDER.SSR) {
      completeReveal(index, current);
      return;
    }

    const isMythic = ord >= RARITY_ORDER.SP;
    const runWalkoutClues = () => {
      setPhase('clue1');
      sound.playWalkoutStep(1, isMythic);

      schedule(() => {
        setPhase('clue2');
        sound.playWalkoutStep(2, isMythic);

        schedule(() => {
          setPhase('clue3');
          sound.playWalkoutStep(3, isMythic);

          schedule(() => {
            completeReveal(index, current);
          }, 680);
        }, 620);
      }, 620);
    };

    clearTimers();
    if (isFakeout && !fakeoutBroken) {
      setPhase('fakeout');
      sound.playFakeoutShift();
      schedule(() => {
        setFakeoutBroken(true);
        runWalkoutClues();
      }, 420);
    } else {
      runWalkoutClues();
    }
  }, [current, showSummary, phase, index, isFakeout, fakeoutBroken, clearTimers, schedule, completeReveal]);

  const jumpToSummary = useCallback(() => {
    clearTimers();
    setShowSummary(true);
  }, [clearTimers]);

  const handleNext = useCallback(() => {
    if (!current) return;
    if (isLast) {
      if (items.length > 1) jumpToSummary();
      else onFinish();
      return;
    }
    clearTimers();
    if (revealMode === 'highlights' && items.length > 1) {
      const nextHl = findNextHighlight(index + 1);
      if (nextHl === -1) {
        jumpToSummary();
        return;
      }
      setRevealedIndices((prev) => {
        const next = new Set(prev);
        for (let i = index + 1; i < nextHl; i++) next.add(i);
        revealedRef.current = next;
        return next;
      });
      setPhase(revealedRef.current.has(nextHl) ? 'flipped' : 'back');
      setIndex(nextHl);
      return;
    }
    const nextIdx = index + 1;
    setPhase(revealedRef.current.has(nextIdx) ? 'flipped' : 'back');
    setIndex(nextIdx);
  }, [current, isLast, items.length, jumpToSummary, onFinish, clearTimers, revealMode, findNextHighlight, index]);

  const handlePrev = useCallback(() => {
    if (index <= 0 || showSummary) return;
    clearTimers();
    const prevIdx = index - 1;
    setRevealedIndices((prev) => {
      if (prev.has(prevIdx)) return prev;
      const next = new Set(prev);
      next.add(prevIdx);
      revealedRef.current = next;
      return next;
    });
    setPhase('flipped');
    setIndex(prevIdx);
  }, [index, showSummary, clearTimers]);

  useEffect(() => {
    if (modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (e.code === 'Space' || e.key === 'ArrowRight') {
        if (showSummary) return;
        e.preventDefault();
        if (phase !== 'flipped') handleTriggerOrSkip();
        else if (items.length > 1) handleNext();
      } else if (e.key === 'ArrowLeft') {
        if (!showSummary && index > 0) {
          e.preventDefault();
          handlePrev();
        }
      } else if (e.code === 'KeyA' || e.key === 'Escape') {
        if (!showSummary && items.length > 1) {
          e.preventDefault();
          jumpToSummary();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          onFinish();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen, showSummary, phase, items.length, index, handleTriggerOrSkip, handleNext, handlePrev, jumpToSummary, onFinish]);

  const summaryOrdered = useMemo(() => {
    return items
      .map((item, origIndex) => ({ item, origIndex, isBest: origIndex === bestIndex }))
      .sort((a, b) => {
        if (a.isBest) return -1;
        if (b.isBest) return 1;
        const rDiff = RARITY_ORDER[b.item.card.rarity] - RARITY_ORDER[a.item.card.rarity];
        if (rDiff !== 0) return rDiff;
        return b.item.card.rating - a.item.card.rating;
      });
  }, [items, bestIndex]);

  const availableSwitchPacks = useMemo(() => {
    const out: { key: PackSelectionKey; name: string; count: number }[] = [];
    for (const pid of PACK_ORDER) {
      const cnt = inventory[pid] ?? 0;
      if (cnt > 0) out.push({ key: `std:${pid}`, name: PACK_META[pid].name, count: cnt });
    }
    for (const [tid, cnt] of Object.entries(themeInventory)) {
      if (cnt > 0) {
        const meta = themeById.get(tid);
        if (meta) out.push({ key: `theme:${tid}`, name: meta.name, count: cnt });
      }
    }
    return out.slice(0, 6);
  }, [inventory, themeInventory, themeById]);

  if (!current) return null;

  // ======================== 多卡结算墙 ========================
  if (showSummary) {
    const totalXp = items.reduce((acc, it) => acc + it.xpGained, 0);
    const newCount = items.filter((it) => it.isNew).length;
    const upgradeCount = items.filter((it) => it.upgradedCraft).length;

    return (
      <div className="reveal-summary">
        <div className="reveal-summary-head">
          <div>
            <span className="reveal-pack-chip">{displayPackName}</span>
            <h2>获得 {items.length} 张</h2>
          </div>
          <div className="summary-inline-badges">
            <span className="summary-badge">新增 <strong>{newCount}</strong> 位</span>
            <span className="summary-badge"><strong>+{totalXp}</strong> 经验</span>
            {upgradeCount > 0 && (
              <span className="summary-badge is-craft">
                ✦ <strong>{upgradeCount}</strong> 张工艺升阶
              </span>
            )}
            {chestsGained > 0 && (
              <button type="button" className="summary-badge is-chest is-clickable" onClick={onOpenChests}>
                <PackageOpen size={13} />
                {levelsGained > 0 ? `Lv.+${levelsGained} · ` : ''}开启宝箱 ×{chestsGained}
              </button>
            )}
          </div>
        </div>

        {clue && (
          <div className={`summary-clue-bar clue-${clue.kind}`}>
            <div className="summary-clue-main">
              <span className="summary-clue-badge">{clue.badge}</span>
              <div className="summary-clue-text">
                <strong>{clue.title}</strong>
                <span>{clue.detail}</span>
              </div>
            </div>
            <button type="button" className="summary-clue-btn" onClick={() => onExploreClue(clue.filterQuery || '')}>
              去图鉴查看 →
            </button>
          </div>
        )}

        <div className="reveal-grid">
          {summaryOrdered.map(({ item, origIndex, isBest }) => (
            <div key={`${pullSeq}-${item.card.id}-${origIndex}`} className={`reveal-grid-item ${isBest ? 'is-best' : ''}`}>
              {isBest && (
                <div className="best-pull-crown">
                  <Crown size={11} /> 本包 MVP
                </div>
              )}
              {item.upgradedCraft && (
                <div className="craft-up-ribbon">
                  ✦ {getCraftMeta(item.craftTier).label}
                </div>
              )}
              <TradingCard
                card={item.card}
                compact
                isNew={item.isNew}
                count={item.newCount}
                onClick={() => onInspect(item.card)}
              />
            </div>
          ))}
        </div>

        <div className="summary-action-bar">
          {!isDemo && remainingOfPack > 0 ? (
            <button type="button" className="btn-gold" onClick={() => onOpenAnother(packSpec.key)}>
              <Repeat size={15} /> 再拆{packSpec.name}（剩 {remainingOfPack}）
            </button>
          ) : (
            !isDemo &&
            availableSwitchPacks.length > 0 && (
              <div className="summary-switch-pills">
                {availableSwitchPacks.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => onOpenAnother(p.key)}
                  >
                    换拆 {p.name} ×{p.count}
                  </button>
                ))}
              </div>
            )
          )}
          <button type="button" className="btn-secondary" onClick={onFinish}>
            返回卡包台
          </button>
        </div>
      </div>
    );
  }

  // ======================== 单卡翻牌 + FIFA Walkout 逐层揭晓 ========================
  const card = current.card;
  const rMeta = RARITY_META[card.rarity];
  const gMeta = GAME_META[card.game];
  const ord = RARITY_ORDER[card.rarity];
  const isSSRPlus = ord >= RARITY_ORDER.SSR;
  const isRainbowTier = ord >= RARITY_ORDER.UR;
  const isMythic = ord >= RARITY_ORDER.SP;
  const isFlipped = phase === 'flipped';
  const isWalkingOut = phase === 'clue1' || phase === 'clue2' || phase === 'clue3';

  const packBestRarity = items[bestIndex]?.card.rarity ?? 'N';
  const packBestMeta = RARITY_META[packBestRarity];
  const packBestIsRainbow = RARITY_ORDER[packBestRarity] >= RARITY_ORDER.UR;

  // 若正在假金光状态，故意先渲染 SSR 香槟金色！
  const showFakeGold = isFakeout && !fakeoutBroken && !isFlipped;
  const stageColor = showFakeGold ? RARITY_META.SSR.color : rMeta.color;
  const stageGlow = showFakeGold ? RARITY_META.SSR.glow : rMeta.glow;
  const stageRainbow = isRainbowTier && !showFakeGold;

  const backPrompt =
    phase === 'fakeout' ? 'SIGNAL SHIFT' : '点击或按 Space 揭晓';

  const stageClasses = [
    'reveal-stage',
    isFlipped && isSSRPlus ? 'is-ssr-plus' : '',
    isFlipped && isMythic ? 'is-mythic' : '',
    stageRainbow ? 'is-rainbow' : '',
    isWalkingOut ? 'is-walkout' : '',
    phase === 'fakeout' ? 'is-fakeout' : '',
    shakeActive ? 'reveal-shake' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={stageClasses}
      style={
        {
          '--reveal-color': stageColor,
          '--reveal-glow': stageGlow,
          '--pack-best-color': packBestMeta.color,
          '--walkout-team': card.teamColor || stageColor,
          '--walkout-game': gMeta.color,
        } as React.CSSProperties
      }
    >
      <div className="reveal-aura" key={`aura-${pullSeq}-${index}`} />
      <div
        key={`open-flare-${pullSeq}`}
        className={`pack-open-flare ${
          packBestIsRainbow
            ? 'is-rainbow'
            : RARITY_ORDER[packBestRarity] >= RARITY_ORDER.SSR
              ? 'is-gold'
              : RARITY_ORDER[packBestRarity] >= RARITY_ORDER.SR
                ? 'is-purple'
                : RARITY_ORDER[packBestRarity] <= RARITY_ORDER.UC
                  ? 'is-subtle'
                  : ''
        }`}
        aria-hidden="true"
      />
      {showFlash && <div key={`flash-${flashKey}`} className={`reveal-flash ${isRainbowTier ? 'is-rainbow' : ''}`} />}

      <ParticleBurst
        triggerKey={burst.key}
        color={burst.color}
        intensity={burst.intensity}
        rainbow={burst.rainbow}
      />

      {/* 顶部进度与控制 */}
      <div className="reveal-topbar">
        <div className="reveal-progress-pill">
          <span>{displayPackName}</span>
          <strong>
            {index + 1} / {items.length}
          </strong>
        </div>

        <div className="reveal-topbar-actions">
          {items.length > 1 && (
            <>
              <button
                type="button"
                className={`btn-ghost-sm ${revealMode === 'highlights' ? 'is-active' : ''}`}
                onClick={() => setRevealMode((m) => (m === 'step' ? 'highlights' : 'step'))}
                title="仅停留在 SSR+ 或工艺升阶高光卡"
              >
                <Zap size={13} /> {revealMode === 'highlights' ? '高光模式: 开' : '仅看高光'}
              </button>
              <button type="button" className="btn-ghost-sm" onClick={jumpToSummary}>
                <Layers size={13} /> 全部展开
              </button>
            </>
          )}
        </div>
      </div>

      {/* 舞台核心区域 */}
      <div className="reveal-center-arena">
        {!isFlipped ? (
          isWalkingOut ? (
            /* ========== FIFA Walkout 三步逐层线索舞台 ========== */
            <div
              className={`walkout-arena walkout-${phase}`}
              onClick={handleTriggerOrSkip}
              role="button"
              tabIndex={0}
              title="点击可立即跳过线索揭晓真身"
            >
              <div className="walkout-beams" aria-hidden="true" />
              <div className="walkout-tier-banner" style={{ color: stageColor }}>
                <span>
                  {card.edition === 'prime' && card.editionLabel
                    ? card.editionLabel
                    : card.edition === 'easter'
                      ? `EASTER EGG · ${card.editionLabel ?? 'SECRET'}`
                      : 'WALKOUT'}
                </span>
                <strong>{rMeta.label} · {rMeta.enTitle}</strong>
              </div>

              <div className="walkout-clues-track">
                {/* 线索 1：游戏项目 */}
                <div className="walkout-clue-card is-visible">
                  <span className="walkout-step-idx">01 / DISCIPLINE</span>
                  <div className="walkout-game-crest" style={{ background: gMeta.accentBg }}>
                    {gMeta.short}
                  </div>
                  <strong>{gMeta.name}</strong>
                </div>

                {/* 线索 2：国籍 + 位置 */}
                <div className={`walkout-clue-card ${phase === 'clue2' || phase === 'clue3' ? 'is-visible' : ''}`}>
                  <span className="walkout-step-idx">02 / NATION & ROLE</span>
                  <div className="walkout-flag-big">
                    <CountryFlag code={card.countryCode} size="lg" title={card.countryName} />
                  </div>
                  <strong>
                    {card.countryCode === 'TW'
                      ? '中国台湾地区'
                      : card.countryCode === 'HK'
                        ? '中国香港地区'
                        : card.countryCode === 'MO'
                          ? '中国澳门地区'
                          : card.countryName}{' '}
                    · {card.role}
                  </strong>
                </div>

                {/* 线索 3：代表战队 */}
                <div className={`walkout-clue-card ${phase === 'clue3' ? 'is-visible' : ''}`}>
                  <span className="walkout-step-idx">03 / FRANCHISE</span>
                  <div className="walkout-team-crest" style={{ borderColor: card.teamColor, color: card.teamColor }}>
                    <Shield size={22} />
                    <span>{card.teamShort}</span>
                  </div>
                  <strong>{card.team}</strong>
                </div>
              </div>

              <p className="walkout-skip-hint">点击或按 Space 跳过</p>
            </div>
          ) : (
            /* ========== 卡背感应态（点击触发 Walkout） ========== */
            <button
              type="button"
              className={`reveal-card-back ${isSSRPlus ? 'is-dramatic' : ''} ${stageRainbow ? 'is-rainbow' : ''} ${phase === 'fakeout' ? 'is-shifting' : ''}`}
              onClick={handleTriggerOrSkip}
            >
              <div className="card-back-inner">
                <div className="card-back-crest">
                  <Crown size={44} />
                </div>
                <div className="card-back-brand">ESPORTSCARDS</div>
                <div className="card-back-sub">HALL OF FAME EDITION</div>
                {isSSRPlus && <div className="card-back-prompt">{backPrompt}</div>}
              </div>
            </button>
          )
        ) : (
          /* ========== 揭晓后的正式大卡面 ========== */
          <div className="reveal-card-showcase">
            {current.upgradedCraft && (
              <div className="craft-upgrade-banner">
                <Sparkles size={14} />
                <span>
                  工艺进阶 · {getCraftMeta(current.craftTier).label} (×{current.newCount})
                </span>
              </div>
            )}

            <div className="reveal-card-pop">
              <TradingCard
                card={card}
                isNew={current.isNew}
                count={current.newCount}
                onClick={() => onInspect(card)}
              />
            </div>

            <div className="reveal-card-meta-bar">
              <span className="meta-pill">+{current.xpGained} XP</span>
              {current.isNew ? (
                <span className="meta-pill is-new">图鉴新收录</span>
              ) : (
                <span className="meta-pill is-dup">
                  重复加成 · 现持有 ×{current.newCount}（{getCraftMeta(current.craftTier).label}）
                </span>
              )}
              <button type="button" className="meta-pill is-btn" onClick={() => onInspect(card)}>
                <Eye size={13} /> 查看完整档案
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 底部翻页控制 */}
      <div className="reveal-footer-controls">
        {items.length > 1 && (
          <button type="button" className="btn-secondary" disabled={index <= 0} onClick={handlePrev}>
            <ChevronLeft size={16} /> 上一张
          </button>
        )}

        {!isFlipped ? (
          <button type="button" className="btn-gold" onClick={handleTriggerOrSkip}>
            {isWalkingOut ? '立刻揭晓 (Space)' : '揭晓选手 (Space)'}
          </button>
        ) : items.length > 1 ? (
          <button type="button" className="btn-gold" onClick={handleNext}>
            {isLast ? '查看本包结算' : '下一张 (Space)'} <ChevronRight size={16} />
          </button>
        ) : remainingOfPack > 0 && !isDemo ? (
          <>
            <button type="button" className="btn-gold" onClick={() => onOpenAnother(packSpec.key)}>
              <Repeat size={15} /> 再拆 1 包（剩 {remainingOfPack}）
            </button>
            <button type="button" className="btn-secondary" onClick={onFinish}>
              返回卡包台
            </button>
          </>
        ) : (
          <button type="button" className="btn-gold" onClick={onFinish}>
            完成收卡
          </button>
        )}
      </div>
    </div>
  );
};
