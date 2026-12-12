import React, { useEffect } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { PackVisualSpec } from '../types';
import { CountryFlag } from './CountryFlag';

export interface ClaimedPackItem {
  spec: PackVisualSpec;
  count: number;
}

export interface ClaimBurstEvent {
  seq: number;
  title: string;
  items: ClaimedPackItem[];
}

interface PackClaimOverlayProps {
  event: ClaimBurstEvent | null;
  onDone: (seq: number) => void;
}

/**
 * 轻量非阻塞式「领取卡包入库动画」浮层：
 * 支持常规包与 7 大类专项主题包，弹出扇形展开的迷你金属箔袋 + 流金光波 + +N 数量徽章，1.65s 自动消散
 */
export const PackClaimOverlay: React.FC<PackClaimOverlayProps> = ({ event, onDone }) => {
  useEffect(() => {
    if (!event) return;
    const id = window.setTimeout(() => onDone(event.seq), 1650);
    return () => window.clearTimeout(id);
  }, [event, onDone]);

  if (!event || event.items.length === 0) return null;

  return (
    <div key={event.seq} className="pack-claim-overlay" aria-live="polite" aria-atomic="true">
      <div className="pack-claim-burst-ring" />
      <div className="pack-claim-tray">
        <div className="pack-claim-fan">
          {event.items.map((item, idx) => {
            const { spec } = item;
            const mid = (event.items.length - 1) / 2;
            const offset = idx - mid;
            return (
              <div
                key={`${spec.key}-${idx}`}
                className="claim-mini-pack"
                style={
                  {
                    '--pack-from': spec.accentFrom,
                    '--pack-to': spec.accentTo,
                    '--pack-foil': spec.foilHighlight,
                    '--fan-rot': `${(offset * 9).toFixed(1)}deg`,
                    '--fan-x': `${(offset * 10).toFixed(0)}px`,
                    '--fan-delay': `${idx * 75}ms`,
                  } as React.CSSProperties
                }
              >
                <div className="claim-mini-crimp" />
                <div className="claim-mini-body">
                  {spec.countryCode ? (
                    <CountryFlag code={spec.countryCode} size="sm" title={spec.name} />
                  ) : (
                    <Crown size={18} />
                  )}
                  <span className="claim-mini-badge">{spec.badge}</span>
                </div>
                <span className="claim-mini-qty">+{item.count}</span>
              </div>
            );
          })}
        </div>
        <div className="pack-claim-caption">
          <Sparkles size={13} />
          <span>{event.title}</span>
        </div>
      </div>
    </div>
  );
};
