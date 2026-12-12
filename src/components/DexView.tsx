import React, { useEffect, useMemo, useState } from 'react';
import { Gift, Heart, Search, Trophy, X } from 'lucide-react';
import { GAME_META, GAME_ORDER, RARITIES, RARITY_META, RARITY_ORDER } from '../game/constants';
import type { LoadedRoster } from '../game/roster';
import type { GameId, PlayerCard, Rarity, SaveState } from '../types';
import { TradingCard } from './TradingCard';

interface DexViewProps {
  roster: LoadedRoster;
  save: SaveState;
  initialQuery?: string;
  onSelectCard: (card: PlayerCard) => void;
  onRedeemGiftCode: (code: string) => Promise<void>;
}

type SortKey = 'rank' | 'recent' | 'rating' | 'count';

export const DexView: React.FC<DexViewProps> = ({
  roster,
  save,
  initialQuery,
  onSelectCard,
  onRedeemGiftCode,
}) => {
  const [gameFilter, setGameFilter] = useState<GameId | 'ALL'>('ALL');
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'ALL'>('ALL');
  const [favOnly, setFavOnly] = useState(false);
  const [champOnly, setChampOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'retired'>('all');
  const [query, setQuery] = useState(initialQuery ?? '');
  const [sortBy, setSortBy] = useState<SortKey>('rank');
  const [visibleLimit, setVisibleLimit] = useState(48);
  const [giftCode, setGiftCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    if (initialQuery === undefined) return;
    setQuery(initialQuery);
    setVisibleLimit(48);
    if (initialQuery.trim()) {
      setGameFilter('ALL');
      setRarityFilter('ALL');
      setFavOnly(false);
      setChampOnly(false);
      setStatusFilter('all');
    }
  }, [initialQuery]);

  const ownedList = useMemo(() => {
    const out: { card: PlayerCard; count: number; favorite: boolean; lastAt: number }[] = [];
    for (const rec of Object.values(save.collection)) {
      const card = roster.byId.get(rec.id);
      if (card) out.push({ card, count: rec.count, favorite: rec.favorite, lastAt: rec.lastAt });
    }
    return out;
  }, [save.collection, roster]);

  const countsByRarity = useMemo(() => {
    const counts: Record<Rarity, number> = {
      N: 0, UC: 0, R: 0, SR: 0, SSR: 0, UR: 0, SP: 0, SSP: 0,
    };
    for (const it of ownedList) counts[it.card.rarity] += 1;
    return counts;
  }, [ownedList]);

  const favCount = useMemo(() => ownedList.filter((i) => i.favorite).length, [ownedList]);
  const champCount = useMemo(() => ownedList.filter((i) => i.card.majorTitles > 0).length, [ownedList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = ownedList.filter(({ card, favorite }) => {
      if (favOnly && !favorite) return false;
      if (champOnly && card.majorTitles <= 0) return false;
      if (gameFilter !== 'ALL' && card.game !== gameFilter) return false;
      if (rarityFilter !== 'ALL' && card.rarity !== rarityFilter) return false;
      if (statusFilter === 'active' && !card.active) return false;
      if (statusFilter === 'retired' && card.active) return false;
      if (q) {
        const gMeta = GAME_META[card.game];
        const clubsStr = card.clubs ? card.clubs.join(' ') : '';
        const hay = `${card.handle} ${card.realName} ${card.team} ${card.teamShort} ${clubsStr} ${card.countryName} ${card.role} ${card.roleArchetype ?? ''} ${card.editionLabel ?? ''} ${card.editionYear ?? ''} ${card.edition === 'easter' ? '彩蛋 easter' : ''} ${card.signatureHonor} ${gMeta.short} ${gMeta.name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'recent') return b.lastAt - a.lastAt;
      if (sortBy === 'rating') return b.card.rating - a.card.rating || a.card.rank - b.card.rank;
      if (sortBy === 'count') return b.count - a.count || a.card.rank - b.card.rank;
      return (
        RARITY_ORDER[b.card.rarity] - RARITY_ORDER[a.card.rarity] ||
        b.card.rating - a.card.rating ||
        a.card.rank - b.card.rank
      );
    });
    return list;
  }, [ownedList, favOnly, champOnly, gameFilter, rarityFilter, statusFilter, query, sortBy]);

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!giftCode.trim() || redeeming) return;
    setRedeeming(true);
    try {
      await onRedeemGiftCode(giftCode.trim());
      setGiftCode('');
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="dex-view">
      <div className="section-head">
        <div>
          <h2>图鉴</h2>
          <p className="muted">
            已收录 <strong>{ownedList.length.toLocaleString()}</strong> / {roster.totalCorpus.toLocaleString()}
          </p>
        </div>
        <div className="dex-controls">
          <div className="search-box">
            <Search size={14} />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleLimit(48);
              }}
              placeholder="搜索选手 / 战队 / 国家…"
            />
            {query && (
              <button type="button" className="search-clear-btn" onClick={() => setQuery('')}>
                <X size={13} />
              </button>
            )}
          </div>
          <select className="select-pill" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortKey)}>
            <option value="rank">按稀有度</option>
            <option value="recent">最新获得</option>
            <option value="rating">综合总评</option>
            <option value="count">持有张数</option>
          </select>
        </div>
      </div>

      {/* 礼物码兑换条 */}
      <form className="gift-redeem-bar" onSubmit={handleRedeem}>
        <Gift size={14} />
        <input
          type="text"
          value={giftCode}
          onChange={(e) => setGiftCode(e.target.value)}
          placeholder="输入礼物码（ESC1...）"
        />
        <button type="submit" className="btn-secondary-sm" disabled={!giftCode.trim() || redeeming}>
          {redeeming ? '兑换中…' : '兑换'}
        </button>
      </form>

      <div className="filter-bar">
        <button
          type="button"
          className={`filter-chip ${!favOnly && !champOnly ? 'active' : ''}`}
          onClick={() => {
            setFavOnly(false);
            setChampOnly(false);
            setVisibleLimit(48);
          }}
        >
          全部 ({ownedList.length})
        </button>
        <button
          type="button"
          className={`filter-chip ${favOnly ? 'active' : ''}`}
          onClick={() => {
            setFavOnly((v) => !v);
            setVisibleLimit(48);
          }}
        >
          <Heart size={12} /> 最爱 ({favCount})
        </button>
        <button
          type="button"
          className={`filter-chip ${champOnly ? 'active' : ''}`}
          onClick={() => {
            setChampOnly((v) => !v);
            setVisibleLimit(48);
          }}
        >
          <Trophy size={12} /> 世界冠军 ({champCount})
        </button>
        <span className="filter-divider" />
        <button type="button" className={`filter-chip ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
          现役+名宿
        </button>
        <button type="button" className={`filter-chip ${statusFilter === 'active' ? 'active' : ''}`} onClick={() => setStatusFilter('active')}>
          仅现役
        </button>
        <button type="button" className={`filter-chip ${statusFilter === 'retired' ? 'active' : ''}`} onClick={() => setStatusFilter('retired')}>
          仅名宿
        </button>
      </div>

      <div className="filter-bar">
        <button type="button" className={`filter-chip ${gameFilter === 'ALL' ? 'active' : ''}`} onClick={() => setGameFilter('ALL')}>
          全部项目
        </button>
        {GAME_ORDER.map((gid) => (
          <button
            key={gid}
            type="button"
            className={`filter-chip ${gameFilter === gid ? 'active' : ''}`}
            onClick={() => {
              setGameFilter(gid);
              setVisibleLimit(48);
            }}
          >
            {GAME_META[gid].short}
          </button>
        ))}
      </div>

      <div className="rarity-tabs">
        <button type="button" className={`rarity-tab ${rarityFilter === 'ALL' ? 'active' : ''}`} onClick={() => setRarityFilter('ALL')}>
          全部 <span>{ownedList.length}</span>
        </button>
        {[...RARITIES].reverse().map((r) => (
          <button
            key={r}
            type="button"
            className={`rarity-tab ${rarityFilter === r ? 'active' : ''}`}
            style={{ '--tab-color': RARITY_META[r].color } as React.CSSProperties}
            onClick={() => {
              setRarityFilter(r);
              setVisibleLimit(48);
            }}
          >
            {r} <span>{countsByRarity[r]}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>{ownedList.length === 0 ? '暂无收录选手' : '无匹配结果'}</p>
        </div>
      ) : (
        <>
          <div className="dex-grid">
            {filtered.slice(0, visibleLimit).map(({ card, count, favorite }) => (
              <TradingCard
                key={card.id}
                card={card}
                compact
                count={count}
                favorite={favorite}
                onClick={() => onSelectCard(card)}
              />
            ))}
          </div>
          {filtered.length > visibleLimit && (
            <div style={{ marginTop: 18, textAlign: 'center' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setVisibleLimit((n) => n + 48)}
              >
                加载更多（剩余 {filtered.length - visibleLimit} 位）
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
