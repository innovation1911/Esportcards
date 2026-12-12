import React, { useEffect } from 'react';
import { Crown, PackageOpen, Shield, Sparkles, Trophy, X } from 'lucide-react';
import { standardPackVisual, themePackVisual } from '../game/constants';
import type { ChestReward } from '../game/engine';
import type { PackSelectionKey, PackVisualSpec, ThemePackMeta } from '../types';
import { CountryFlag } from './CountryFlag';

interface ChestModalProps {
  openedCount: number;
  rewards: ChestReward[];
  themeById: Map<string, ThemePackMeta>;
  onGoOpenPack: (key: PackSelectionKey) => void;
  onClose: () => void;
}

export const ChestModal: React.FC<ChestModalProps> = ({
  openedCount,
  rewards,
  themeById,
  onGoOpenPack,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const resolved = rewards
    .map((r) => {
      let spec: PackVisualSpec | null = null;
      if (r.kind === 'standard' && r.packId) {
        spec = standardPackVisual(r.packId);
      } else if (r.kind === 'theme' && r.themeId) {
        const meta = themeById.get(r.themeId);
        if (meta) spec = themePackVisual(meta);
      }
      return spec ? { ...r, spec } : null;
    })
    .filter((x): x is ChestReward & { spec: PackVisualSpec } => x !== null);

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-sheet chest-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-close-btn" onClick={onClose} aria-label="关闭">
          <X size={18} />
        </button>

        <div className="chest-modal-head">
          <div className="chest-icon-burst">
            <PackageOpen size={30} />
          </div>
          <h2>开启 {openedCount} 个宝箱</h2>
        </div>

        <div className="chest-rewards-row">
          {resolved.map((r, idx) => (
            <button
              key={`${r.spec.key}-${idx}`}
              type="button"
              className="chest-reward-pack"
              style={
                {
                  '--pack-from': r.spec.accentFrom,
                  '--pack-to': r.spec.accentTo,
                  '--pack-foil': r.spec.foilHighlight,
                  '--delay': `${idx * 85}ms`,
                } as React.CSSProperties
              }
              onClick={() => onGoOpenPack(r.spec.key)}
            >
              {r.milestoneTag && <span className="chest-milestone-tag">{r.milestoneTag}</span>}
              <div className="chest-pack-visual">
                {r.spec.countryCode ? (
                  <CountryFlag code={r.spec.countryCode} size="md" title={r.spec.name} />
                ) : r.spec.category === 'champion' ? (
                  <Trophy size={22} />
                ) : r.spec.category === 'club' ? (
                  <Shield size={22} />
                ) : (
                  <Crown size={24} />
                )}
                <span>{r.spec.badge}</span>
              </div>
              <strong>{r.spec.name}</strong>
              <span className="chest-pack-qty">+{r.count}</span>
            </button>
          ))}
        </div>

        <div className="chest-modal-actions">
          {resolved[0] && (
            <button type="button" className="btn-gold" onClick={() => onGoOpenPack(resolved[0].spec.key)}>
              <Sparkles size={15} /> 拆封 {resolved[0].spec.name}
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            收入仓库
          </button>
        </div>
      </div>
    </div>
  );
};
