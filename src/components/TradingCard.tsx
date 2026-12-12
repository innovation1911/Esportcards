import React, { useEffect, useRef, useState } from 'react';
import { Crown, Heart, Shield, Sparkles, Trophy } from 'lucide-react';
import {
  formatEarnings,
  GAME_META,
  getCraftMeta,
  getCraftTier,
  getProxyPortraitUrl,
  getStaticPortraitUrl,
  RARITY_META,
  STAT_LABELS,
} from '../game/constants';
import type { CraftTier, PlayerCard, StatKey } from '../types';
import { CountryFlag } from './CountryFlag';

export interface TradingCardProps {
  card: PlayerCard;
  compact?: boolean;
  isNew?: boolean;
  count?: number;
  /** 允许打样室强制指定工艺等级（默认由 count 自动推导） */
  craftTierOverride?: CraftTier;
  favorite?: boolean;
  interactive?: boolean;
  onClick?: () => void;
}

const loadedPortraits = new Set<string>();

export function markPortraitLoaded(url: string): void {
  loadedPortraits.add(url);
}

function HexRadar({ stats, color }: { stats: Record<StatKey, number>; color: string }) {
  const keys: StatKey[] = ['trophy', 'peak', 'skill', 'intl', 'dominance', 'fame'];
  const cx = 48;
  const cy = 48;
  const radius = 34;

  const ringPoints = (scale: number) =>
    keys
      .map((_, i) => {
        const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
        const x = cx + Math.cos(angle) * radius * scale;
        const y = cy + Math.sin(angle) * radius * scale;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const coords = keys.map((k, i) => {
    const val = Math.max(0.18, (stats[k] ?? 50) / 100);
    const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    return {
      x: cx + Math.cos(angle) * radius * val,
      y: cy + Math.sin(angle) * radius * val,
    };
  });

  const dataPoints = coords.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg className="ec-radar" viewBox="0 0 96 96" aria-hidden="true">
      <polygon points={ringPoints(1)} fill="rgba(255,255,255,0.03)" stroke="rgba(245,200,76,0.18)" strokeWidth="1" />
      <polygon points={ringPoints(0.66)} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.75" />
      <polygon points={ringPoints(0.33)} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="0.65" />
      {keys.map((_, i) => {
        const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
        return (
          <line
            key={i}
            x1={cx}
            y1={cy}
            x2={(cx + Math.cos(angle) * radius).toFixed(1)}
            y2={(cy + Math.sin(angle) * radius).toFixed(1)}
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="0.7"
          />
        );
      })}
      <polygon points={dataPoints} fill={color} fillOpacity="0.32" stroke={color} strokeWidth="1.9" />
      {coords.map((p, i) => (
        <circle key={i} cx={p.x.toFixed(1)} cy={p.y.toFixed(1)} r="2.2" fill={color} />
      ))}
    </svg>
  );
}

/** 无本地头像时的顶级暗黑烫金球星卡肖像兜底 */
function PortraitFallback({ card, compact }: { card: PlayerCard; compact: boolean }) {
  const gMeta = GAME_META[card.game];
  const initials = card.handle.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '').slice(0, 2).toUpperCase() || 'GG';
  return (
    <div
      className={`ec-portrait-fallback ${compact ? 'is-compact' : ''}`}
      style={
        {
          '--team-color': card.teamColor || gMeta.color,
        } as React.CSSProperties
      }
    >
      <div className="ec-fallback-spotlight" />
      <div className="ec-fallback-watermark">{card.teamShort}</div>
      <div className="ec-fallback-emblem">
        <span className="ec-fallback-initials">{initials}</span>
      </div>
    </div>
  );
}

export const TradingCard: React.FC<TradingCardProps> = ({
  card,
  compact = false,
  isNew = false,
  count,
  craftTierOverride,
  favorite = false,
  interactive = true,
  onClick,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const rafRef = useRef<number | null>(null);

  const staticUrl = getStaticPortraitUrl(card);
  const proxyUrl = getProxyPortraitUrl(card);
  const initialStage: 'static' | 'proxy' | 'failed' = staticUrl
    ? 'static'
    : proxyUrl
      ? 'proxy'
      : 'failed';
  const initialUrl = initialStage === 'static' ? staticUrl : initialStage === 'proxy' ? proxyUrl : null;

  const [imgStage, setImgStage] = useState<'static' | 'proxy' | 'failed'>(initialStage);
  const [imgLoaded, setImgLoaded] = useState<boolean>(() => Boolean(initialUrl && loadedPortraits.has(initialUrl)));

  useEffect(() => {
    const nextStage: 'static' | 'proxy' | 'failed' = staticUrl
      ? 'static'
      : proxyUrl
        ? 'proxy'
        : 'failed';
    const nextUrl = nextStage === 'static' ? staticUrl : nextStage === 'proxy' ? proxyUrl : null;
    setImgStage(nextStage);
    setImgLoaded(Boolean(nextUrl && loadedPortraits.has(nextUrl)));
  }, [card.id, staticUrl, proxyUrl]);

  const activeUrl = imgStage === 'static' ? staticUrl : imgStage === 'proxy' ? proxyUrl : null;

  useEffect(() => {
    const img = imgRef.current;
    if (activeUrl && img && img.complete && img.naturalWidth > 0) {
      loadedPortraits.add(activeUrl);
      setImgLoaded(true);
    }
  }, [card.id, imgStage, activeUrl]);

  const handleImgError = () => {
    if (imgStage === 'static' && proxyUrl) {
      setImgStage('proxy');
      setImgLoaded(loadedPortraits.has(proxyUrl));
    } else {
      setImgStage('failed');
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
    el.style.setProperty('--hyp', '0');
    el.style.setProperty('--holo-angle', '128deg');
  }, [card.id, interactive]);

  const rMeta = RARITY_META[card.rarity];
  const gMeta = GAME_META[card.game];
  const craftTier: CraftTier = craftTierOverride ?? getCraftTier(count ?? 1);
  const craftMeta = getCraftMeta(craftTier);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !interactive || compact || !cardRef.current) return;
    const cx = e.clientX;
    const cy = e.clientY;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = Math.max(0, Math.min(1, (cx - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (cy - rect.top) / rect.height));
      const rx = (0.5 - py) * 16;
      const ry = (px - 0.5) * 18;
      const hyp = Math.min(1, Math.hypot(px - 0.5, py - 0.5) * 1.65);
      el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
      el.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
      el.style.setProperty('--hyp', hyp.toFixed(3));
      el.style.setProperty('--holo-angle', `${(104 + px * 56).toFixed(1)}deg`);
    });
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !interactive || compact || !cardRef.current) return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = cardRef.current;
      if (!el) return;
      el.style.setProperty('--rx', '0deg');
      el.style.setProperty('--ry', '0deg');
      el.style.setProperty('--mx', '50%');
      el.style.setProperty('--my', '50%');
      el.style.setProperty('--hyp', '0');
      el.style.setProperty('--holo-angle', '128deg');
    });
  };

  const rarityClass = `rarity-${card.rarity.toLowerCase()}`;
  const isPrimeMoment = card.edition === 'prime' && Boolean(card.editionLabel);
  const isEasterEgg = card.edition === 'easter';
  const craftClass = `craft-${craftTier}`;
  const cardStyle = {
    '--rarity-color': rMeta.color,
    '--rarity-secondary': rMeta.secondaryColor,
    '--rarity-glow': rMeta.glow,
    '--border-grad': rMeta.borderGradient,
    '--game-color': gMeta.color,
    '--team-color': card.teamColor || rMeta.color,
  } as React.CSSProperties;

  if (compact) {
    return (
      <button
        type="button"
        className={`ec-card ec-compact ${rarityClass} ${craftClass} ${isPrimeMoment ? 'is-prime-moment' : ''} ${isEasterEgg ? 'is-easter-egg' : ''}`}
        style={cardStyle}
        onClick={onClick}
      >
        <div className="ec-metal-frame" aria-hidden="true" />
        {craftTier >= 1 && <div className="ec-craft-sheen" aria-hidden="true" />}
        {craftTier >= 1 && <div className="ec-holo-grating" aria-hidden="true" />}
        {craftTier >= 2 && <div className="ec-prism-mesh" aria-hidden="true" />}

        <div className="ec-compact-top">
          <div className="ec-compact-left-meta">
            <span className="ec-ovr-mini" style={{ color: rMeta.color }}>{card.rating}</span>
            <span className="ec-game-chip-mini" style={{ background: gMeta.accentBg }}>{gMeta.short}</span>
            {isNew && <span className="ec-new-pill">NEW</span>}
          </div>
          <span className="ec-rarity-pill" style={{ background: rMeta.badgeBg }}>{card.rarity}</span>
        </div>

        <div className="ec-portrait-stage is-compact">
          {imgStage !== 'failed' && activeUrl ? (
            <>
              {!imgLoaded && <div className="ec-portrait-shimmer" />}
              <img
                key={`${card.id}-${imgStage}`}
                ref={imgRef}
                src={activeUrl}
                alt={card.handle}
                loading="lazy"
                className={`ec-portrait-img ${imgLoaded ? 'is-loaded' : ''}`}
                onLoad={() => {
                  loadedPortraits.add(activeUrl);
                  setImgLoaded(true);
                }}
                onError={handleImgError}
              />
            </>
          ) : (
            <PortraitFallback card={card} compact />
          )}
          <div className="ec-portrait-vignette" />
          <span className="ec-team-tag-mini">
            <CountryFlag code={card.countryCode} size="sm" title={card.countryName} />
            <span>{card.teamShort}</span>
          </span>
          {favorite && (
            <span className="ec-fav-pip" aria-label="最爱">
              <Heart size={11} fill="#fb7185" color="#fb7185" />
            </span>
          )}
          {count && count > 1 && <span className="ec-count-pip">×{count}</span>}
          {isPrimeMoment && <span className="ec-moment-pill-mini">★ {card.editionLabel}</span>}
          {isEasterEgg && <span className="ec-easter-pill-mini">★ {card.editionLabel || '彩蛋'}</span>}
        </div>

        <div className="ec-compact-footer">
          <div className="ec-compact-handle" title={card.handle}>{card.handle}</div>
          <div className="ec-compact-sub">
            <span>{card.role}</span>
            {craftTier > 0 ? (
              <span className="ec-craft-badge-mini" style={{ color: craftMeta.color }}>
                {craftMeta.shortBadge}
              </span>
            ) : (
              <span className="ec-rank-mini">{isEasterEgg ? `★${card.rank}` : `#${card.rank}`}</span>
            )}
          </div>
        </div>
      </button>
    );
  }

  return (
    <div
      ref={cardRef}
      className={`ec-card ec-full ${rarityClass} ${craftClass} ${isPrimeMoment ? 'is-prime-moment' : ''} ${isEasterEgg ? 'is-easter-egg' : ''} ${interactive ? 'is-tiltable' : ''}`}
      style={cardStyle}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      {/* 暗黑烫金边框与三档工艺光效层（严格按工艺等级分层，拉开视觉差距） */}
      <div className="ec-metal-frame" aria-hidden="true" />
      <div className="ec-carbon-texture" aria-hidden="true" />
      {craftTier >= 1 && <div className="ec-craft-sheen" aria-hidden="true" />}
      {craftTier >= 1 && <div className="ec-holo-grating" aria-hidden="true" />}
      {craftTier >= 2 && <div className="ec-prism-mesh" aria-hidden="true" />}
      <div className="ec-glare" aria-hidden="true" />
      {craftTier >= 1 && <div className="ec-sparkles" aria-hidden="true" />}

      {/* 球星卡顶栏：品牌铭文 / SSP 纪念年份标 / 彩蛋标 + 工艺徽记 + 项目编号 */}
      <div className="ec-top-bar">
        {isPrimeMoment ? (
          <span className="ec-brand-mark is-prime-moment">
            <Trophy size={11} /> {card.editionLabel}
          </span>
        ) : isEasterEgg ? (
          <span className="ec-brand-mark is-easter-egg">
            <Sparkles size={11} /> {card.editionLabel || 'EASTER EGG'}
          </span>
        ) : (
          <span className="ec-brand-mark">
            <Crown size={11} /> HALL OF FAME
          </span>
        )}
        <div className="ec-top-right">
          {isNew && <span className="ec-new-pill">NEW</span>}
          {craftTier > 0 && (
            <span className="ec-craft-pill" style={{ color: craftMeta.color, borderColor: `${craftMeta.color}55` }}>
              {craftMeta.shortBadge}
            </span>
          )}
          <span className="ec-serial-num">
            {isEasterEgg
              ? `${gMeta.short} ★${card.rank}`
              : `${gMeta.short} #${String(card.rank).padStart(3, '0')}`}
          </span>
        </div>
      </div>

      {/* 球星卡视觉核心区：左侧 OVR/属性立柱 + 右侧肖像大舞台 */}
      <div className="ec-hero-band">
        <div className="ec-ovr-rail">
          <div className="ec-ovr-num" style={{ color: rMeta.color }}>
            {card.rating}
          </div>
          <div className="ec-rarity-stamp" style={{ background: rMeta.badgeBg }}>
            {card.rarity}
          </div>
          <div className="ec-rarity-en">{rMeta.enTitle}</div>

          <div className="ec-rail-divider" />

          <div className="ec-game-badge" style={{ background: gMeta.accentBg }}>
            {gMeta.short}
          </div>
          <div className="ec-flag-row" title={card.countryName}>
            <CountryFlag code={card.countryCode} size="sm" title={card.countryName} />
            <span className="ec-country-code">
              {card.countryCode === 'TW'
                ? 'CN-TW'
                : card.countryCode === 'HK'
                  ? 'CN-HK'
                  : card.countryCode === 'MO'
                    ? 'CN-MO'
                    : card.countryCode}
            </span>
          </div>
          <div className="ec-team-pill" title={card.team}>
            <Shield size={10} />
            <span>{card.teamShort}</span>
          </div>
        </div>

        <div className="ec-portrait-stage">
          {imgStage !== 'failed' && activeUrl ? (
            <>
              {!imgLoaded && <div className="ec-portrait-shimmer" />}
              <img
                key={`${card.id}-${imgStage}`}
                ref={imgRef}
                src={activeUrl}
                alt={card.handle}
                className={`ec-portrait-img ${imgLoaded ? 'is-loaded' : ''}`}
                onLoad={() => {
                  loadedPortraits.add(activeUrl);
                  setImgLoaded(true);
                }}
                onError={handleImgError}
              />
            </>
          ) : (
            <PortraitFallback card={card} compact={false} />
          )}
          <div className="ec-portrait-vignette" />
          {isPrimeMoment && (
            <div className="ec-prime-year-ribbon">
              <Sparkles size={10} /> {card.editionYear} 纪念巅峰
            </div>
          )}
          {isEasterEgg && (
            <div className="ec-easter-ribbon">
              <Sparkles size={10} /> 特别收录 · 彩蛋卡
            </div>
          )}
          <div className="ec-portrait-corner-role">
            <span>{card.role}</span>
            <span className={`ec-status-dot ${card.active ? 'is-active' : 'is-retired'}`}>
              {card.active ? '现役' : '名宿'}
            </span>
          </div>
        </div>
      </div>

      {/* 选手镀金名牌区 */}
      <div className="ec-nameplate">
        <div className="ec-nameplate-main">
          <h3 className="ec-handle" title={card.handle}>{card.handle}</h3>
          <span className="ec-realname" title={card.realName}>{card.realName}</span>
        </div>
        <div className="ec-nameplate-meta">
          <span className="ec-team-full" title={card.team}>{card.team}</span>
          <span className="ec-dot">·</span>
          <span>{card.debutYear} 出道</span>
          <span className="ec-dot">·</span>
          <span className="ec-earnings">{formatEarnings(card.earningsUsd)}</span>
        </div>
      </div>

      {/* 六维竞技雷达（荣誉 · 巅峰 · 战力 · 外战 · 统治 · 声望） */}
      <div className="ec-stats-section">
        <HexRadar stats={card.stats} color={rMeta.color} />
        <div className="ec-stats-grid">
          {STAT_LABELS.map(({ key, label }) => {
            const val = card.stats[key];
            return (
              <div key={key} className="ec-stat-cell">
                <span className="ec-stat-label">{label}</span>
                <span className={`ec-stat-val ${val >= 92 ? 'is-elite' : val >= 84 ? 'is-high' : ''}`}>
                  {val}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 标志词条 */}
      <div className="ec-traits-strip">
        {card.majorTitles > 0 && (
          <span className="ec-trait-chip tone-gold">
            <Trophy size={10} /> {card.majorTitles}× 世界赛冠军
          </span>
        )}
        {card.traits.slice(0, card.majorTitles > 0 ? 2 : 3).map((tr) => (
          <span key={tr.label} className={`ec-trait-chip tone-${tr.tone ?? 'neutral'}`}>
            <Sparkles size={9} /> {tr.label}
          </span>
        ))}
      </div>

      {/* 底栏铭文 */}
      <div className="ec-bottom-bar">
        <span className="ec-honor-line" title={card.signatureHonor}>
          {card.signatureHonor}
        </span>
        <span className="ec-edition-tag">
          {isPrimeMoment ? `MOMENT ${card.editionYear}` : isEasterEgg ? 'EASTER EGG' : craftMeta.enLabel}
        </span>
      </div>
    </div>
  );
};
