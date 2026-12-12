import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, Heart, Shield, Sparkles, Trophy, X } from 'lucide-react';
import {
  CRAFT_TIERS,
  formatEarnings,
  GAME_META,
  getCraftTier,
  RARITY_META,
  STAT_LABELS,
} from '../game/constants';
import { encodeGiftCode } from '../game/roster';
import type { CraftTier, OwnedCardRecord, PlayerCard } from '../types';
import { CountryFlag } from './CountryFlag';
import { TradingCard } from './TradingCard';

interface CardDetailModalProps {
  card: PlayerCard;
  owned?: OwnedCardRecord;
  onClose: () => void;
  onToggleFavorite?: (cardId: number) => void;
  onShareCopied?: () => void;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  owned,
  onClose,
  onToggleFavorite,
  onShareCopied,
}) => {
  const actualCount = owned?.count ?? 1;
  const actualCraft = getCraftTier(actualCount);
  const [previewCraft, setPreviewCraft] = useState<CraftTier>(actualCraft);
  const [copied, setCopied] = useState(false);

  const gMeta = GAME_META[card.game];
  const rMeta = RARITY_META[card.rarity];
  const giftCode = encodeGiftCode(card.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(giftCode).catch(() => {
      window.prompt('复制选手礼物码：', giftCode);
    });
    setCopied(true);
    onShareCopied?.();
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-sheet detail-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>

        <div className="detail-layout">
          <div className="detail-card-col">
            <TradingCard
              card={card}
              count={actualCount}
              craftTierOverride={previewCraft}
              favorite={Boolean(owned?.favorite)}
            />

            <div className="detail-craft-switcher">
              <span className="detail-craft-label">工艺预览</span>
              <div className="craft-pill-row">
                {CRAFT_TIERS.map((c) => {
                  const unlocked = actualCount >= c.minCount;
                  return (
                    <button
                      key={c.tier}
                      type="button"
                      className={`craft-switch-btn ${previewCraft === c.tier ? 'active' : ''} ${unlocked ? 'is-unlocked' : ''}`}
                      onClick={() => setPreviewCraft(c.tier)}
                      title={c.desc}
                    >
                      {c.label}
                      <small>×{c.minCount}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="detail-info-col">
            <div className="detail-badges-row">
              <span className="ec-rarity-pill" style={{ background: rMeta.badgeBg }}>
                {card.rarity} · {rMeta.title}
              </span>
              {card.edition === 'prime' && card.editionLabel && (
                <span className="ec-moment-pill-detail">
                  <Sparkles size={11} /> {card.editionLabel}
                </span>
              )}
              {card.edition === 'easter' && (
                <span className="ec-easter-pill-detail">
                  <Sparkles size={11} /> 彩蛋卡{card.editionLabel ? ` · ${card.editionLabel}` : ''}
                </span>
              )}
              <span className="ec-game-chip-mini" style={{ background: gMeta.accentBg }}>
                {gMeta.name}
              </span>
              <span className="detail-rank-tag">
                {card.edition === 'easter' ? `${gMeta.short} ★${card.rank}` : `${gMeta.short} #${card.rank}`}
              </span>
            </div>

            <h2 className="detail-title">
              {card.handle}
              <small>{card.realName}</small>
            </h2>

            <p className="detail-bio">{card.bio}</p>

            <div className="detail-honor-box">
              <Trophy size={15} />
              <span>{card.signatureHonor}</span>
            </div>

            <div className="detail-facts-grid">
              <div>
                <label>国家 / 地区</label>
                <strong>
                  <CountryFlag code={card.countryCode} size="md" title={card.countryName} />{' '}
                  {card.countryCode === 'TW'
                    ? '中国台湾地区'
                    : card.countryCode === 'HK'
                      ? '中国香港地区'
                      : card.countryCode === 'MO'
                        ? '中国澳门地区'
                        : card.countryName}
                </strong>
              </div>
              <div>
                <label>代表战队</label>
                <strong><Shield size={12} /> {card.team}</strong>
              </div>
              <div>
                <label>位置 / 职业</label>
                <strong>{card.role}</strong>
              </div>
              <div>
                <label>状态与出道</label>
                <strong>{card.debutYear} · {card.active ? '现役' : '退役名宿'}</strong>
              </div>
              <div>
                <label>生涯总奖金</label>
                <strong className="text-gold">{formatEarnings(card.earningsUsd)}</strong>
              </div>
              <div>
                <label>当前持有</label>
                <strong>{owned ? `×${owned.count} 张` : '未收录（打样预览）'}</strong>
              </div>
            </div>

            <div className="detail-stats-bars">
              {STAT_LABELS.map(({ key, label }) => {
                const v = card.stats[key];
                return (
                  <div key={key} className="stat-bar-row">
                    <span>{label}</span>
                    <div className="stat-bar-track">
                      <div
                        className="stat-bar-fill"
                        style={{ width: `${v}%`, background: v >= 92 ? '#f5c84c' : rMeta.color }}
                      />
                    </div>
                    <strong>{v}</strong>
                  </div>
                );
              })}
            </div>

            <div className="detail-actions-row">
              {owned && onToggleFavorite && (
                <button
                  type="button"
                  className={`btn-secondary ${owned.favorite ? 'is-fav' : ''}`}
                  onClick={() => onToggleFavorite(card.id)}
                >
                  <Heart size={15} fill={owned.favorite ? '#fb7185' : 'none'} color={owned.favorite ? '#fb7185' : 'currentColor'} />
                  {owned.favorite ? '已锁定最爱' : '设为最爱'}
                </button>
              )}

              <button type="button" className="btn-secondary" onClick={handleCopyCode}>
                <Copy size={14} /> {copied ? '礼物码已复制' : `分享礼物码 (${giftCode})`}
              </button>

              <a
                href={card.liquipediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost-sm detail-wiki-link"
              >
                <ExternalLink size={13} /> Liquipedia 词条
              </a>
            </div>

            {owned && actualCraft < 2 && (
              <div className="detail-next-craft-tip">
                <Sparkles size={13} />
                <span>
                  再获 {CRAFT_TIERS[actualCraft + 1].minCount - actualCount} 张进阶「
                  {CRAFT_TIERS[actualCraft + 1].label}」
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
