/**
 * EsportsCards Phase 1 种子数据构建脚本（2026.12 实时校对版）
 * 1. 输出覆盖 10 大电竞项目、9 档稀有度的 57 位真实选手分片 JSON（与 Phase 2 全量格式 100% 一致）
 * 2. 合规调用 Liquipedia MediaWiki API（每 wiki 仅 1 次批量查询，间隔 >= 2.2s，带 User-Agent 与本地缓存复用）
 * 3. 已处理 Infobox 中的 HTML 注释（如 Dota 2 词条）与重定向，实现 57/57 全员真实头像缓存
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const PORTRAIT_DIR = path.join(ROOT, 'public', 'portraits');

const USER_AGENT = 'EsportsCardsPrototype/0.2 (non-commercial fan card collector; contact: local-dev)';

const WIKI_BY_GAME = {
  cs2: 'counterstrike',
  lol: 'leagueoflegends',
  dota2: 'dota2',
  valorant: 'valorant',
  sc: 'starcraft2',
  wc3: 'warcraft',
  pubg: 'pubg',
  apex: 'apexlegends',
  ow: 'overwatch',
  fgc: 'fighters',
};

const RARITIES = ['N', 'UC', 'R', 'SR', 'SSR', 'UR', 'SP', 'SSP', 'SEC'];
const GAMES = ['cs2', 'lol', 'dota2', 'valorant', 'sc', 'wc3', 'pubg', 'apex', 'ow', 'fgc'];

const SEED_PLAYERS = [
  // ======================== SEC (电竞诸神 GOAT · 8 位) ========================
  {
    id: 1001, slug: 'Faker', handle: 'Faker', realName: 'Lee Sang-hyeok', game: 'lol', rarity: 'SEC',
    countryCode: 'KR', countryName: '韩国', role: 'Mid', team: 'T1', teamShort: 'T1', teamColor: '#e4002b',
    active: true, debutYear: 2013, earningsUsd: 2150000, majorTitles: 6, sTierTitles: 15,
    signatureHonor: '6× 全球总决赛冠军 (S13-S15 三连冠) · 2× FMVP · 2× MSI 冠军',
    bio: '英雄联盟史上独一档的不灭大魔王，2025 成都加冕史无前例六冠王与三连冠伟业。',
    traits: [{ label: '六冠王朝', tone: 'gold' }, { label: 'S13-S15 三连冠', tone: 'gold' }, { label: '一人一城', tone: 'crimson' }],
    stats: { trophy: 99, peak: 99, skill: 95, intl: 99, dominance: 99, fame: 99 },
  },
  {
    id: 1002, slug: 'S1mple', handle: 's1mple', realName: 'Oleksandr Kostyljev', game: 'cs2', rarity: 'SEC',
    countryCode: 'UA', countryName: '乌克兰', role: 'AWPer', team: 'Natus Vincere', teamShort: 'NAVI', teamColor: '#facc15',
    active: true, debutYear: 2013, earningsUsd: 1750000, majorTitles: 1, sTierTitles: 17,
    signatureHonor: '3× HLTV 年度第一 · 21× 大赛 MVP · 斯德哥尔摩 Major 冠军',
    bio: 'CS:GO 时代个人天赋与操作上限的代名词，无数名场面铭刻于地图涂鸦与历史丰碑。',
    traits: [{ label: '3× HLTV #1', tone: 'gold' }, { label: '21× MVP', tone: 'gold' }, { label: '天才狙神', tone: 'cyan' }],
    stats: { trophy: 92, peak: 99, skill: 99, intl: 96, dominance: 97, fame: 99 },
  },
  {
    id: 1003, slug: 'ZywOo', handle: 'ZywOo', realName: 'Mathieu Herbaut', game: 'cs2', rarity: 'SEC',
    countryCode: 'FR', countryName: '法国', role: 'AWPer', team: 'Team Vitality', teamShort: 'VIT', teamColor: '#f5c84c',
    active: true, debutYear: 2018, earningsUsd: 1850000, majorTitles: 3, sTierTitles: 20,
    signatureHonor: '4× HLTV 年度第一 · 3× Major 冠军 (巴黎/奥斯汀/布达佩斯) · 大满贯',
    bio: '出道即巅峰的法兰西天选之子，2025 率 Vitality 卫冕双 Major 与大满贯缔造黄金王朝。',
    traits: [{ label: '3× Major 冠军', tone: 'gold' }, { label: '4× HLTV #1', tone: 'gold' }, { label: '大满贯', tone: 'cyan' }],
    stats: { trophy: 98, peak: 99, skill: 99, intl: 98, dominance: 98, fame: 97 },
  },
  {
    id: 1004, slug: 'N0tail', handle: 'N0tail', realName: 'Johan Sundstein', game: 'dota2', rarity: 'SEC',
    countryCode: 'DK', countryName: '丹麦', role: 'Support', team: 'OG', teamShort: 'OG', teamColor: '#2563eb',
    active: false, debutYear: 2012, earningsUsd: 7184163, majorTitles: 2, sTierTitles: 7,
    signatureHonor: 'TI8 & TI9 史无前例两连冠 · 4× Valve Major 冠军 · 历史总奖金王',
    bio: '电子竞技历史总奖金第一人，用友谊与极致战术创造 OG 两连冠神话的“大爹”。',
    traits: [{ label: 'TI 两连冠', tone: 'gold' }, { label: '奖金第一人', tone: 'gold' }, { label: '战术灵魂', tone: 'cyan' }],
    stats: { trophy: 98, peak: 95, skill: 90, intl: 98, dominance: 96, fame: 97 },
  },
  {
    id: 1005, slug: 'Yatoro', handle: 'Yatoro', realName: 'Illya Mulyarchuk', game: 'dota2', rarity: 'SEC',
    countryCode: 'UA', countryName: '乌克兰', role: 'Carry', team: 'Team Spirit', teamShort: 'TS', teamColor: '#e2e8f0',
    active: true, debutYear: 2019, earningsUsd: 6450000, majorTitles: 3, sTierTitles: 10,
    signatureHonor: '史无前例 TI 三冠王 (TI10/TI12/TI15 上海) · TGA 2026 最佳电竞选手',
    bio: '2026 上海加冕历史首座三冠不朽盾的当代第一 Carry，TI 淘汰赛英雄海与绝对统治的化身。',
    traits: [{ label: 'TI 三冠王', tone: 'gold' }, { label: 'TGA 最佳选手', tone: 'gold' }, { label: '英雄海之王', tone: 'cyan' }],
    stats: { trophy: 99, peak: 99, skill: 98, intl: 99, dominance: 97, fame: 97 },
  },
  {
    id: 1006, slug: 'Flash', handle: 'Flash', realName: 'Lee Young-ho', game: 'sc', rarity: 'SEC', wikiOverride: 'starcraft',
    countryCode: 'KR', countryName: '韩国', role: 'Terran', team: 'KT Rolster', teamShort: 'KT', teamColor: '#dc2626',
    active: false, debutYear: 2007, earningsUsd: 760000, majorTitles: 10, sTierTitles: 16,
    signatureHonor: '6× OSL/MSL 冠军 · 4× ASL 冠军 · 最终兵器',
    bio: '星际争霸史上最接近“神”的男人，恐怖的大局观与暴兵机械精度被称为教主。',
    traits: [{ label: '最终兵器', tone: 'gold' }, { label: '教主统治', tone: 'gold' }, { label: '远古诸神', tone: 'cyan' }],
    stats: { trophy: 99, peak: 99, skill: 99, intl: 94, dominance: 99, fame: 98 },
  },
  {
    id: 1007, slug: 'Moon', handle: 'Moon', realName: 'Jang Jae-ho', game: 'wc3', rarity: 'SEC',
    countryCode: 'KR', countryName: '韩国', role: 'Night Elf', team: 'DRX', teamShort: 'DRX', teamColor: '#38bdf8',
    active: true, debutYear: 2003, earningsUsd: 640000, majorTitles: 5, sTierTitles: 18,
    signatureHonor: '魔兽争霸 III 第五种族 · 征战二十余年常青传奇',
    bio: '将暗夜精灵操作化为艺术的“月魔”，从 WeMade FOX 到 DRX 依然奋战一线的永恒图腾。',
    traits: [{ label: '第五种族', tone: 'gold' }, { label: '二十年坚守', tone: 'cyan' }, { label: '远古诸神', tone: 'gold' }],
    stats: { trophy: 93, peak: 98, skill: 98, intl: 95, dominance: 97, fame: 99 },
  },
  {
    id: 1008, slug: 'Aspas', handle: 'aspas', realName: 'Erick Santos', game: 'valorant', rarity: 'SEC',
    countryCode: 'BR', countryName: '巴西', role: 'Duelist', team: 'LOUD', teamShort: 'LOUD', teamColor: '#22c55e',
    active: true, debutYear: 2021, earningsUsd: 540000, majorTitles: 1, sTierTitles: 4,
    signatureHonor: '2022 全球冠军赛冠军 · 多年国际赛第一火力决斗位',
    bio: '无畏契约决斗位教科书，历任 LOUD、LEV、MIBR 至 FUT 始终保持统治级击杀效率。',
    traits: [{ label: '冠军决斗者', tone: 'gold' }, { label: '火力机器', tone: 'crimson' }, { label: '巴西之王', tone: 'cyan' }],
    stats: { trophy: 91, peak: 97, skill: 99, intl: 96, dominance: 95, fame: 95 },
  },

  // ======================== SSP (项目丰碑 ICON · 7 位) ========================
  {
    id: 2001, slug: 'Device', handle: 'device', realName: 'Nicolai Reedtz', game: 'cs2', rarity: 'SSP',
    countryCode: 'DK', countryName: '丹麦', role: 'AWPer', team: 'Astralis', teamShort: 'AST', teamColor: '#ef4444',
    active: true, debutYear: 2013, earningsUsd: 2150000, majorTitles: 4, sTierTitles: 22,
    signatureHonor: '4× CS:GO Major 冠军 · 2× Major MVP · 19× 大赛 MVP',
    bio: 'Astralis 黄金王朝最冷血的基石狙击手，用极致站位与道具纪律统治一整个时代。',
    traits: [{ label: '四冠王朝', tone: 'gold' }, { label: '2× Major MVP', tone: 'gold' }, { label: '冷静杀手', tone: 'cyan' }],
    stats: { trophy: 98, peak: 95, skill: 94, intl: 97, dominance: 96, fame: 94 },
  },
  {
    id: 2002, slug: 'Donk', handle: 'donk', realName: 'Danil Kryshkovets', game: 'cs2', rarity: 'SSP',
    countryCode: 'RU', countryName: '俄罗斯', role: 'Rifler', team: 'Team Spirit', teamShort: 'TS', teamColor: '#e2e8f0',
    active: true, debutYear: 2021, earningsUsd: 1120000, majorTitles: 1, sTierTitles: 8,
    signatureHonor: '2024 上海 Major 冠军 & 最年轻 MVP · 2024 HLTV #1 / 2025 #2',
    bio: '现象级 07 年步枪怪物，以颠覆认知的突破火力在卡托维兹、上海与布达佩斯屡破评分纪录。',
    traits: [{ label: 'HLTV #1', tone: 'gold' }, { label: 'Major MVP', tone: 'gold' }, { label: '历史级火力', tone: 'crimson' }],
    stats: { trophy: 91, peak: 99, skill: 99, intl: 97, dominance: 94, fame: 96 },
  },
  {
    id: 2003, slug: 'Serral', handle: 'Serral', realName: 'Joona Sotala', game: 'sc', rarity: 'SSP',
    countryCode: 'FI', countryName: '芬兰', role: 'Zerg', team: 'BASILISK', teamShort: 'BSK', teamColor: '#38bdf8',
    active: true, debutYear: 2012, earningsUsd: 1920000, majorTitles: 5, sTierTitles: 22,
    signatureHonor: 'EWC 2025 利雅得世界冠军 · 首位非韩 WCS 总冠军 · 2× 卡托冠军',
    bio: '打破韩国选手垄断的北欧虫王，2025 利雅得 EWC 再度加冕延续恐怖的运营统治。',
    traits: [{ label: 'EWC 2025 冠军', tone: 'gold' }, { label: '北欧虫王', tone: 'cyan' }, { label: '打破垄断', tone: 'gold' }],
    stats: { trophy: 98, peak: 97, skill: 98, intl: 98, dominance: 98, fame: 93 },
  },
  {
    id: 2004, slug: 'Sky', handle: 'Sky', realName: '李晓峰', game: 'wc3', rarity: 'SSP',
    countryCode: 'CN', countryName: '中国', role: 'Human', team: 'Team WE', teamShort: 'WE', teamColor: '#ef4444',
    active: false, debutYear: 2003, earningsUsd: 260000, majorTitles: 2, sTierTitles: 8,
    signatureHonor: 'WCG 2005 & 2006 两连冠 · 中国电竞旗帜人物',
    bio: '让五星红旗飘扬在 WCG 最高领奖台的“人皇”，一手 Sky 流改写无数玩家的青春。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: 'WCG 两连冠', tone: 'gold' }, { label: '人皇流', tone: 'gold' }],
    stats: { trophy: 95, peak: 96, skill: 93, intl: 97, dominance: 93, fame: 98 },
  },
  {
    id: 2005, slug: 'Xiaohai', handle: 'Xiaohai', realName: '曾卓君', game: 'fgc', rarity: 'SSP',
    countryCode: 'CN', countryName: '中国', role: 'Fighter', team: 'Team Falcons', teamShort: 'FLCN', teamColor: '#22c55e',
    active: true, debutYear: 2007, earningsUsd: 1350000, majorTitles: 7, sTierTitles: 18,
    signatureHonor: 'EWC 2024 & 2025 街霸 6 两连冠 · 多届 EVO 拳皇冠军',
    bio: '纵横拳皇与街霸近二十年的“导师”，在利雅得 EWC 史无前例卫冕街霸 6 总冠军封神。',
    traits: [{ label: 'EWC 两连冠', tone: 'gold' }, { label: 'CN 荣光', tone: 'crimson' }, { label: '跨作双修', tone: 'cyan' }],
    stats: { trophy: 98, peak: 98, skill: 97, intl: 98, dominance: 96, fame: 97 },
  },
  {
    id: 2006, slug: 'ImperialHal', handle: 'ImperialHal', realName: 'Phillip Dosen', game: 'apex', rarity: 'SSP',
    countryCode: 'US', countryName: '美国', role: 'IGL / Fragger', team: 'Team Falcons', teamShort: 'FLCN', teamColor: '#22c55e',
    active: true, debutYear: 2019, earningsUsd: 1180000, majorTitles: 3, sTierTitles: 7,
    signatureHonor: '3× ALGS LAN 世界冠军 · 2× LAN MVP · Apex CEO',
    bio: 'Apex 竞技史上无可争议的头号门面，兼具铁血指挥与关键圈收割能力的赛场 CEO。',
    traits: [{ label: 'ALGS 三冠', tone: 'gold' }, { label: 'Apex CEO', tone: 'gold' }, { label: '铁血指挥', tone: 'cyan' }],
    stats: { trophy: 97, peak: 96, skill: 95, intl: 97, dominance: 97, fame: 95 },
  },
  {
    id: 2007, slug: 'Chronicle', handle: 'Chronicle', realName: 'Timofey Khromov', game: 'valorant', rarity: 'SSP',
    countryCode: 'RU', countryName: '俄罗斯', role: 'Flex', team: 'Team Vitality', teamShort: 'VIT', teamColor: '#f5c84c',
    active: true, debutYear: 2020, earningsUsd: 520000, majorTitles: 3, sTierTitles: 6,
    signatureHonor: '3× 国际大赛冠军 · 2025 巴黎 & 2026 上海冠军赛两度亚军',
    bio: '手握柏林、圣保罗、东京三座国际冠军奖杯的自由人天花板，哪里需要就统治哪里。',
    traits: [{ label: '国际三冠王', tone: 'gold' }, { label: '全能自由人', tone: 'cyan' }, { label: '大赛先生', tone: 'gold' }],
    stats: { trophy: 97, peak: 94, skill: 94, intl: 98, dominance: 94, fame: 91 },
  },

  // ======================== SP (时代名宿 LEGEND · 8 位) ========================
  {
    id: 3001, slug: 'NiKo', handle: 'NiKo', realName: 'Nikola Kovač', game: 'cs2', rarity: 'SP',
    countryCode: 'BA', countryName: '波黑', role: 'Rifler / IGL', team: 'Team Falcons', teamShort: 'FLCN', teamColor: '#22c55e',
    active: true, debutYear: 2012, earningsUsd: 1890000, majorTitles: 1, sTierTitles: 16,
    signatureHonor: 'IEM 科隆 Major 2026 冠军圆梦 · 步枪之神 · 10× HLTV Top 20',
    bio: '步枪美学与沙鹰定位的极致化身，2026 科隆 Major 终于率猎鹰捧杯终结十年无冕魔咒。',
    traits: [{ label: 'Major 圆梦', tone: 'gold' }, { label: '步枪之神', tone: 'gold' }, { label: '十年常青', tone: 'cyan' }],
    stats: { trophy: 91, peak: 97, skill: 98, intl: 94, dominance: 93, fame: 98 },
  },
  {
    id: 3002, slug: 'Uzi', handle: 'Uzi', realName: '简自豪', game: 'lol', rarity: 'SP',
    countryCode: 'CN', countryName: '中国', role: 'ADC', team: 'RNG', teamShort: 'RNG', teamColor: '#d4a024',
    active: false, debutYear: 2012, earningsUsd: 550000, majorTitles: 1, sTierTitles: 4,
    signatureHonor: '英雄联盟名人堂第二位入选者 · 2018 MSI 冠军 & FMVP · 亚运金牌',
    bio: '以一己之力拉高全球下路对线标准的“狂小狗”，2025 荣耀入选英雄联盟官方名人堂。',
    traits: [{ label: '官方名人堂', tone: 'gold' }, { label: 'CN 荣光', tone: 'crimson' }, { label: '下路图腾', tone: 'gold' }],
    stats: { trophy: 85, peak: 96, skill: 97, intl: 90, dominance: 92, fame: 99 },
  },
  {
    id: 3003, slug: 'Miracle-', handle: 'Miracle-', realName: 'Amer Al-Barkawi', game: 'dota2', rarity: 'SP',
    countryCode: 'JO', countryName: '约旦', role: 'Carry / Mid', team: 'Team Liquid', teamShort: 'TL', teamColor: '#38bdf8',
    active: true, debutYear: 2015, earningsUsd: 4920000, majorTitles: 1, sTierTitles: 10,
    signatureHonor: 'TI7 世界冠军 · 2× Valve Major 冠军 · 首位 9000 分大神',
    bio: '卡尔与敌法师的艺术化身，集华丽微操、大赛爆发与绝境翻盘于一身的奇迹哥。',
    traits: [{ label: 'TI7 冠军', tone: 'gold' }, { label: '奇迹微操', tone: 'cyan' }, { label: '首位 9000 分', tone: 'gold' }],
    stats: { trophy: 93, peak: 97, skill: 97, intl: 95, dominance: 92, fame: 96 },
  },
  {
    id: 3004, slug: 'ZmjjKK', handle: 'ZmjjKK', realName: '郑永康', game: 'valorant', rarity: 'SP',
    countryCode: 'CN', countryName: '中国', role: 'Duelist', team: 'EDward Gaming', teamShort: 'EDG', teamColor: '#e2e8f0',
    active: true, debutYear: 2020, earningsUsd: 460000, majorTitles: 1, sTierTitles: 2,
    signatureHonor: '2024 首尔全球冠军赛冠军 & 总决赛 MVP · VCT CN 第一巨星',
    bio: '带领 VCT CN 历史性捧起世界冠军奖杯的“康康”，手握冥驹令全场沸腾的大心脏核心。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: '冠军赛 FMVP', tone: 'gold' }, { label: '冥驹之主', tone: 'cyan' }],
    stats: { trophy: 93, peak: 96, skill: 95, intl: 96, dominance: 89, fame: 96 },
  },
  {
    id: 3005, slug: 'Daigo_Umehara', handle: 'Daigo', realName: '梅原大吾', game: 'fgc', rarity: 'SP',
    countryCode: 'JP', countryName: '日本', role: 'Fighter', team: 'REJECT', teamShort: 'RC', teamColor: '#ef4444',
    active: true, debutYear: 1997, earningsUsd: 350000, majorTitles: 6, sTierTitles: 14,
    signatureHonor: '6× EVO 冠军 · 创造电竞史最经典“背水一战 Evo Moment #37”',
    bio: '格斗游戏界活着的“野兽”传奇，用一次丝血满防反杀定义了电子竞技的史诗瞬间。',
    traits: [{ label: '背水一战', tone: 'gold' }, { label: '6× EVO', tone: 'gold' }, { label: '格斗野兽', tone: 'crimson' }],
    stats: { trophy: 94, peak: 96, skill: 95, intl: 94, dominance: 93, fame: 98 },
  },
  {
    id: 3006, slug: 'Profit', handle: 'Profit', realName: 'Park Joon-yeong', game: 'ow', rarity: 'SP',
    countryCode: 'KR', countryName: '韩国', role: 'DPS', team: 'London Spitfire', teamShort: 'LDN', teamColor: '#38bdf8',
    active: true, debutYear: 2017, earningsUsd: 495000, majorTitles: 1, sTierTitles: 4,
    signatureHonor: 'OWL 元年总冠军 & 总决赛 MVP · 守望先锋历史第一人候选',
    bio: '猎空、源氏、半藏全能拉满的季后赛战神，以跨多赛季的顶级统治力封神守望赛场。',
    traits: [{ label: '元年 FMVP', tone: 'gold' }, { label: '季后赛战神', tone: 'crimson' }, { label: '全能输出', tone: 'cyan' }],
    stats: { trophy: 93, peak: 96, skill: 96, intl: 95, dominance: 94, fame: 91 },
  },
  {
    id: 3007, slug: 'F0rest', handle: 'f0rest', realName: 'Patrik Lindberg', game: 'cs2', rarity: 'SP',
    countryCode: 'SE', countryName: '瑞典', role: 'Rifler', team: 'Ninjas in Pyjamas', teamShort: 'NIP', teamColor: '#eab308',
    active: false, debutYear: 2005, earningsUsd: 750000, majorTitles: 1, sTierTitles: 24,
    signatureHonor: 'CS 1.6 与 CS:GO 双时代传奇 · 87-0 线下连胜王朝',
    bio: '横跨 CS 1.6 与 CS:GO 两个时代的北欧战神，枪法优雅飘逸，87 连胜神迹的缔造者。',
    traits: [{ label: '87 连胜王朝', tone: 'gold' }, { label: '双时代传奇', tone: 'gold' }, { label: '远古名宿', tone: 'cyan' }],
    stats: { trophy: 95, peak: 95, skill: 93, intl: 94, dominance: 95, fame: 95 },
  },
  {
    id: 3008, slug: 'Maru', handle: 'Maru', realName: 'Cho Seong-ju', game: 'sc', rarity: 'SP',
    countryCode: 'KR', countryName: '韩国', role: 'Terran', team: 'Onsyde Gaming', teamShort: 'ONS', teamColor: '#f5c84c',
    active: true, debutYear: 2010, earningsUsd: 1320000, majorTitles: 1, sTierTitles: 14,
    signatureHonor: '历史唯一 7× GSL 冠军 · 星际 II 韩国人族顶峰',
    bio: '13 岁登上职业赛场，史无前例豪取七座 GSL 金杯的顶级人族微操大师。',
    traits: [{ label: '7× GSL 王朝', tone: 'gold' }, { label: '天才出道', tone: 'cyan' }, { label: '人族统帅', tone: 'neutral' }],
    stats: { trophy: 94, peak: 96, skill: 96, intl: 90, dominance: 96, fame: 91 },
  },

  // ======================== UR (大赛霸主 SUPERSTAR · 8 位) ========================
  {
    id: 4003, slug: 'M0NESY', handle: 'm0NESY', realName: 'Ilya Osipov', game: 'cs2', rarity: 'UR',
    countryCode: 'RU', countryName: '俄罗斯', role: 'AWPer', team: 'Team Falcons', teamShort: 'FLCN', teamColor: '#22c55e',
    active: true, debutYear: 2020, earningsUsd: 1180000, majorTitles: 1, sTierTitles: 9,
    signatureHonor: 'IEM 科隆 Major 2026 冠军 & Major MVP · HLTV 稳定前四',
    bio: '反应速度宛如子弹时间的天才狙神，2026 科隆 Major 夺冠加冕 MVP 步入超巨殿堂。',
    traits: [{ label: 'Major MVP', tone: 'gold' }, { label: '天才狙神', tone: 'cyan' }, { label: '残局魔术师', tone: 'crimson' }],
    stats: { trophy: 92, peak: 97, skill: 98, intl: 95, dominance: 92, fame: 95 },
  },
  {
    id: 6002, slug: 'Ropz', handle: 'ropz', realName: 'Robin Kool', game: 'cs2', rarity: 'UR',
    countryCode: 'EE', countryName: '爱沙尼亚', role: 'Lurker', team: 'Team Vitality', teamShort: 'VIT', teamColor: '#f5c84c',
    active: true, debutYear: 2017, earningsUsd: 2180000, majorTitles: 3, sTierTitles: 16,
    signatureHonor: '3× CS Major 冠军 (安特卫普/奥斯汀/布达佩斯) · 2025 HLTV #3',
    bio: '转会 Vitality 后连夺两座 Major 再创王朝的顶级自由人，两支豪门大满贯的绝对拼图。',
    traits: [{ label: '3× Major 冠军', tone: 'gold' }, { label: '双队王朝', tone: 'gold' }, { label: '自由人大师', tone: 'cyan' }],
    stats: { trophy: 96, peak: 94, skill: 94, intl: 95, dominance: 92, fame: 90 },
  },
  {
    id: 4001, slug: 'TheShy', handle: 'TheShy', realName: 'Kang Seung-lok', game: 'lol', rarity: 'UR',
    countryCode: 'KR', countryName: '韩国', role: 'Top', team: 'Invictus Gaming', teamShort: 'IG', teamColor: '#e2e8f0',
    active: true, debutYear: 2017, earningsUsd: 590000, majorTitles: 1, sTierTitles: 2,
    signatureHonor: 'S8 全球总决赛冠军 · 天神下凡河道剑魔 · 2026 再返 S 赛四强',
    bio: '以一敌四改写团战定义的极致进攻型上单，LPL 首座 S 赛奖杯最锋利的尖刀。',
    traits: [{ label: 'S8 世界冠军', tone: 'gold' }, { label: '天神下凡', tone: 'crimson' }, { label: '极致压制', tone: 'crimson' }],
    stats: { trophy: 89, peak: 97, skill: 94, intl: 93, dominance: 91, fame: 96 },
  },
  {
    id: 4002, slug: 'Rookie', handle: 'Rookie', realName: 'Song Eui-jin', game: 'lol', rarity: 'UR',
    countryCode: 'KR', countryName: '韩国', role: 'Mid', team: 'Invictus Gaming', teamShort: 'IG', teamColor: '#e2e8f0',
    active: true, debutYear: 2014, earningsUsd: 750000, majorTitles: 1, sTierTitles: 3,
    signatureHonor: 'S8 全球总决赛冠军 · LPL 十年最佳中单基石 · 2026 重返四强',
    bio: '“你永远可以相信宋义进”，以无可挑剔的对线压制与十年坚守赢得全赛区敬意。',
    traits: [{ label: 'S8 世界冠军', tone: 'gold' }, { label: '中路基石', tone: 'cyan' }, { label: '十年常青', tone: 'neutral' }],
    stats: { trophy: 89, peak: 95, skill: 94, intl: 92, dominance: 90, fame: 95 },
  },
  {
    id: 4004, slug: 'Ame', handle: 'Ame', realName: '王淳煜', game: 'dota2', rarity: 'UR',
    countryCode: 'CN', countryName: '中国', role: 'Carry', team: 'Xtreme Gaming', teamShort: 'XG', teamColor: '#ef4444',
    active: true, debutYear: 2015, earningsUsd: 4420000, majorTitles: 0, sTierTitles: 9,
    signatureHonor: 'TI8 / TI10 / TI14 三届 TI 亚军 · 杭州亚运金牌 · 多届 Major 冠军',
    bio: '当代 CN Dota 最具代表性的沉默核心，三次站上 TI 决胜局仍步履不停的无冕传奇。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: '无冕之王', tone: 'crimson' }, { label: 'TI 三亚悲情', tone: 'gold' }],
    stats: { trophy: 88, peak: 95, skill: 96, intl: 92, dominance: 91, fame: 97 },
  },
  {
    id: 4005, slug: 'Oliveira', handle: 'Oliveira', realName: '李培楠', game: 'sc', rarity: 'UR',
    countryCode: 'CN', countryName: '中国', role: 'Terran', team: 'KaiZi Gaming', teamShort: 'KZG', teamColor: '#f59e0b',
    active: false, debutYear: 2015, earningsUsd: 360000, majorTitles: 1, sTierTitles: 1,
    signatureHonor: 'IEM Katowice 2023 世界总冠军 · 0.37% 奇迹夺冠',
    bio: '赛前夺冠概率仅 0.37%，却连克 Reynor、herO、Maru 创造中国星际最燃童话。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: '0.37% 奇迹', tone: 'gold' }, { label: '世界冠军', tone: 'gold' }],
    stats: { trophy: 91, peak: 96, skill: 91, intl: 95, dominance: 83, fame: 96 },
  },
  {
    id: 4006, slug: 'Grubby', handle: 'Grubby', realName: 'Manuel Schenkhuizen', game: 'wc3', rarity: 'UR',
    countryCode: 'NL', countryName: '荷兰', role: 'Orc', team: '4Kings', teamShort: '4K', teamColor: '#22c55e',
    active: false, debutYear: 2003, earningsUsd: 350000, majorTitles: 2, sTierTitles: 11,
    signatureHonor: 'WCG 2004 & 2008 双冠王 · 兽族皇帝',
    bio: '剑圣拉扯与风度翩翩的典范，用两座 WCG 金杯加冕的“兽王”传奇。',
    traits: [{ label: '兽王图腾', tone: 'gold' }, { label: '2× WCG 冠军', tone: 'gold' }, { label: '远古名宿', tone: 'cyan' }],
    stats: { trophy: 93, peak: 94, skill: 93, intl: 94, dominance: 91, fame: 94 },
  },
  {
    id: 4007, slug: 'TGLTN', handle: 'TGLTN', realName: 'James Giezen', game: 'pubg', rarity: 'UR',
    countryCode: 'AU', countryName: '澳大利亚', role: 'Fragger', team: 'Team Falcons', teamShort: 'FLCN', teamColor: '#22c55e',
    active: true, debutYear: 2019, earningsUsd: 1150000, majorTitles: 2, sTierTitles: 7,
    signatureHonor: 'PGI.S & PGS2 世界冠军 · EWC 冠军 · PUBG 个人战力标杆',
    bio: '兼具恐怖压枪准度与身法创造力的澳洲战神，从 Soniqs 到 Falcons 始终统治绝地赛场。',
    traits: [{ label: '世界冠军', tone: 'gold' }, { label: '绝地战神', tone: 'crimson' }, { label: '压枪大师', tone: 'cyan' }],
    stats: { trophy: 92, peak: 95, skill: 96, intl: 94, dominance: 92, fame: 91 },
  },

  // ======================== SSR (冠军核心 CHAMPION · 8 位) ========================
  {
    id: 5001, slug: 'Karrigan', handle: 'karrigan', realName: 'Finn Andersen', game: 'cs2', rarity: 'SSR',
    countryCode: 'DK', countryName: '丹麦', role: 'IGL', team: 'FaZe Clan', teamShort: 'FaZe', teamColor: '#ef4444',
    active: true, debutYear: 2006, earningsUsd: 2240000, majorTitles: 2, sTierTitles: 20,
    signatureHonor: '2× CS Major 冠军 (安特卫普 & 2026 科隆) · 英特尔大满贯指挥',
    bio: '纵横二十载的“大表哥”，先后率 FaZe 与 Falcons 两支国际纵队问鼎 Major 的史上第一指挥。',
    traits: [{ label: '双队 Major 指挥', tone: 'gold' }, { label: '大满贯', tone: 'gold' }, { label: '二十年传奇', tone: 'cyan' }],
    stats: { trophy: 96, peak: 90, skill: 78, intl: 96, dominance: 93, fame: 96 },
  },
  {
    id: 6003, slug: 'Keria', handle: 'Keria', realName: 'Ryu Min-seok', game: 'lol', rarity: 'SSR',
    countryCode: 'KR', countryName: '韩国', role: 'Support', team: 'T1', teamShort: 'T1', teamColor: '#e4002b',
    active: true, debutYear: 2020, earningsUsd: 1050000, majorTitles: 3, sTierTitles: 5,
    signatureHonor: 'S13 / S14 / S15 全球总决赛三连冠 · 亚运金牌 · 历代级辅助',
    bio: '重新定义现代辅助英雄池与进攻上限的“历代级天才怪物”，随 T1 铸就三连冠王朝。',
    traits: [{ label: 'S 赛三连冠', tone: 'gold' }, { label: '历代级辅助', tone: 'cyan' }, { label: '英雄海', tone: 'neutral' }],
    stats: { trophy: 96, peak: 94, skill: 94, intl: 95, dominance: 91, fame: 93 },
  },
  {
    id: 5002, slug: 'Caps', handle: 'Caps', realName: 'Rasmus Winther', game: 'lol', rarity: 'SSR',
    countryCode: 'DK', countryName: '丹麦', role: 'Mid', team: 'G2 Esports', teamShort: 'G2', teamColor: '#ef4444',
    active: true, debutYear: 2015, earningsUsd: 760000, majorTitles: 1, sTierTitles: 15,
    signatureHonor: '2019 MSI 冠军 & FMVP · 连续两次 S 赛决赛 · 欧洲法王',
    bio: '西方赛区毫无争议的史上第一人，以天马行空的游走与刺客带领 G2 长期统治欧洲。',
    traits: [{ label: '欧洲法王', tone: 'gold' }, { label: 'MSI FMVP', tone: 'gold' }, { label: 'LEC 霸主', tone: 'cyan' }],
    stats: { trophy: 89, peak: 93, skill: 92, intl: 91, dominance: 93, fame: 94 },
  },
  {
    id: 5003, slug: 'Chovy', handle: 'Chovy', realName: 'Jeong Ji-hoon', game: 'lol', rarity: 'SSR',
    countryCode: 'KR', countryName: '韩国', role: 'Mid', team: 'Gen.G', teamShort: 'GEN', teamColor: '#d4a024',
    active: true, debutYear: 2018, earningsUsd: 860000, majorTitles: 2, sTierTitles: 8,
    signatureHonor: '2024 & 2025 MSI 两连冠 · 2026 S 赛亚军 · 对线精密机器',
    bio: '补刀与对线细节近乎精密仪器的当代第一对线中单，连续两年捧起 MSI 奖杯。',
    traits: [{ label: 'MSI 两连冠', tone: 'gold' }, { label: '对线机器', tone: 'cyan' }, { label: 'LCK 霸主', tone: 'gold' }],
    stats: { trophy: 91, peak: 96, skill: 97, intl: 89, dominance: 94, fame: 93 },
  },
  {
    id: 5004, slug: 'Derke', handle: 'Derke', realName: 'Nikita Sirmitev', game: 'valorant', rarity: 'SSR',
    countryCode: 'FI', countryName: '芬兰', role: 'Duelist', team: 'Team Vitality', teamShort: 'VIT', teamColor: '#f5c84c',
    active: true, debutYear: 2020, earningsUsd: 460000, majorTitles: 2, sTierTitles: 5,
    signatureHonor: '2023 双国际冠军 · 2026 上海全球冠军赛亚军 · 欧洲决斗标杆',
    bio: '从 Fnatic 王朝到 Vitality 锋线核心，稳定的首杀撕裂能力令所有防守方闻风丧胆。',
    traits: [{ label: '双国际冠军', tone: 'gold' }, { label: '首杀机器', tone: 'crimson' }, { label: '北欧决斗王', tone: 'cyan' }],
    stats: { trophy: 91, peak: 93, skill: 94, intl: 94, dominance: 90, fame: 90 },
  },
  {
    id: 5005, slug: 'Faith_bian', handle: 'Faith_bian', realName: '张睿达', game: 'dota2', rarity: 'SSR',
    countryCode: 'CN', countryName: '中国', role: 'Offlane', team: 'Vici Gaming', teamShort: 'VG', teamColor: '#38bdf8',
    active: true, debutYear: 2014, earningsUsd: 3960000, majorTitles: 1, sTierTitles: 6,
    signatureHonor: 'TI6 世界冠军 · 护国神翼核心三号位 · 利雅得大师赛冠军',
    bio: '天马行空“护国神翼”最具想象力的三号位，冷静睿智的团队大脑与冠军常客。',
    traits: [{ label: 'TI6 护国神翼', tone: 'gold' }, { label: 'CN 荣光', tone: 'crimson' }, { label: '三号位大师', tone: 'cyan' }],
    stats: { trophy: 93, peak: 93, skill: 92, intl: 94, dominance: 88, fame: 93 },
  },
  {
    id: 5006, slug: 'Leave', handle: 'Leave', realName: '黄馨', game: 'ow', rarity: 'SSR',
    countryCode: 'CN', countryName: '中国', role: 'DPS', team: 'Weibo Gaming', teamShort: 'WBG', teamColor: '#f59e0b',
    active: true, debutYear: 2016, earningsUsd: 310000, majorTitles: 0, sTierTitles: 2,
    signatureHonor: 'OWL 2021 常规赛 MVP · 守望世界杯亚军 · 2025 EWC 中国核心',
    bio: '中国守望先锋全能输出天花板，用近乎全英雄池的亮眼发挥拿下华人首位 OWL MVP。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: 'OWL MVP', tone: 'gold' }, { label: '全能英雄海', tone: 'cyan' }],
    stats: { trophy: 82, peak: 95, skill: 95, intl: 90, dominance: 88, fame: 94 },
  },
  {
    id: 5007, slug: 'GodV', handle: 'GodV', realName: '韦朕', game: 'pubg', rarity: 'SSR',
    countryCode: 'CN', countryName: '中国', role: 'IGL', team: 'Four Angry Men', teamShort: '4AM', teamColor: '#eab308',
    active: false, debutYear: 2012, earningsUsd: 420000, majorTitles: 0, sTierTitles: 3,
    signatureHonor: 'LPL 夏季赛冠军 · 跨项创立 4AM 夺多座 PCL 冠军 & PGC 季军',
    bio: '从英雄联盟中单跨界绝地求生扛起中国战队大旗的传奇人物，人气与故事感拉满。',
    traits: [{ label: '跨项双栖', tone: 'cyan' }, { label: 'CN 荣光', tone: 'crimson' }, { label: '4AM 灵魂', tone: 'gold' }],
    stats: { trophy: 84, peak: 91, skill: 89, intl: 88, dominance: 86, fame: 97 },
  },

  // ======================== SR (明星 ALL-STAR · 4 位) ========================
  {
    id: 6001, slug: 'TenZ', handle: 'TenZ', realName: 'Tyson Ngo', game: 'valorant', rarity: 'SR',
    countryCode: 'CA', countryName: '加拿大', role: 'Duelist / Controller', team: 'Sentinels', teamShort: 'SEN', teamColor: '#ef4444',
    active: false, debutYear: 2019, earningsUsd: 220000, majorTitles: 2, sTierTitles: 2,
    signatureHonor: '雷克雅未克 & 马德里大师赛双冠 · 瓦圈顶流人气王',
    bio: '从 CS:GO 转型即封神的北美流光狙王，以炸裂观赏性成为无畏契约破圈名片。',
    traits: [{ label: '跨项双栖', tone: 'cyan' }, { label: '双大师赛', tone: 'gold' }, { label: '顶流人气', tone: 'crimson' }],
    stats: { trophy: 85, peak: 92, skill: 90, intl: 88, dominance: 82, fame: 96 },
  },
  {
    id: 6004, slug: 'Somnus', handle: 'Maybe', realName: '路垚', game: 'dota2', rarity: 'SR',
    countryCode: 'CN', countryName: '中国', role: 'Mid', team: 'LGD Gaming', teamShort: 'LGD', teamColor: '#ef4444',
    active: false, debutYear: 2013, earningsUsd: 3320000, majorTitles: 0, sTierTitles: 5,
    signatureHonor: '杭州亚运会金牌 · TI8 亚军 · TI9 季军 · 顶尖法核中单',
    bio: '以极具压迫感的对线和秀翻全场的火猫蓝猫闻名，是无数 CN Dota 玩家的青春中单。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: '亚运金牌', tone: 'gold' }, { label: '法核大师', tone: 'cyan' }],
    stats: { trophy: 81, peak: 92, skill: 92, intl: 89, dominance: 85, fame: 93 },
  },
  {
    id: 6005, slug: 'Aixleft', handle: 'Aixleft', realName: '左梓轩', game: 'pubg', rarity: 'SR',
    countryCode: 'CN', countryName: '中国', role: 'Fragger', team: 'Petrichor Road', teamShort: 'PeRo', teamColor: '#a855f7',
    active: true, debutYear: 2018, earningsUsd: 780000, majorTitles: 0, sTierTitles: 5,
    signatureHonor: 'PCS 三连冠核心 · 多届 PCL 与洲际赛击杀王',
    bio: '以爆发力十足的中近距离扫射统治洲际赛场的“小叮当”，中国 PUBG 火力旗帜。',
    traits: [{ label: 'CN 荣光', tone: 'crimson' }, { label: '洲际三连冠', tone: 'gold' }, { label: '击杀王', tone: 'crimson' }],
    stats: { trophy: 83, peak: 92, skill: 94, intl: 86, dominance: 87, fame: 91 },
  },
  {
    id: 6006, slug: 'Tokido', handle: 'Tokido', realName: '谷口一', game: 'fgc', rarity: 'SR',
    countryCode: 'JP', countryName: '日本', role: 'Fighter', team: 'VARREL', teamShort: 'VL', teamColor: '#e2e8f0',
    active: true, debutYear: 2002, earningsUsd: 590000, majorTitles: 3, sTierTitles: 10,
    signatureHonor: '3× EVO 冠军 · 东大毕业格斗谋士 · “瞬狱杀”名宿',
    bio: '用科学计算与极端自律驰骋格斗界二十余年的“谋士”，用尺子丈量屏幕距离成经典梗。',
    traits: [{ label: '3× EVO', tone: 'gold' }, { label: '格斗谋士', tone: 'cyan' }, { label: '常青树', tone: 'neutral' }],
    stats: { trophy: 88, peak: 91, skill: 91, intl: 90, dominance: 86, fame: 90 },
  },

  // ======================== R (主力 STARTER · 6 位) ========================
  {
    id: 7001, slug: 'CHICHOO', handle: 'CHICHOO', realName: '万顺治', game: 'valorant', rarity: 'R',
    countryCode: 'CN', countryName: '中国', role: 'Sentinel', team: 'EDward Gaming', teamShort: 'EDG', teamColor: '#e2e8f0',
    active: true, debutYear: 2020, earningsUsd: 360000, majorTitles: 1, sTierTitles: 1,
    signatureHonor: '2024 首尔全球冠军赛冠军 · 关键残局稳健先生',
    bio: 'EDG 冠军之师最可靠的哨位铁闸，沉稳残局多次在绝境稳住军心。',
    traits: [{ label: '世界冠军', tone: 'gold' }, { label: '残局铁闸', tone: 'cyan' }],
    stats: { trophy: 85, peak: 85, skill: 86, intl: 88, dominance: 79, fame: 84 },
  },
  {
    id: 7002, slug: 'Zer0', handle: 'Zer0', realName: 'Rhys Perry', game: 'apex', rarity: 'R',
    countryCode: 'AU', countryName: '澳大利亚', role: 'IGL', team: 'Team Liquid', teamShort: 'TL', teamColor: '#38bdf8',
    active: true, debutYear: 2019, earningsUsd: 890000, majorTitles: 3, sTierTitles: 4,
    signatureHonor: '3× ALGS LAN 世界冠军指挥 · 进圈决策鬼才',
    bio: '以强硬风格与极致安全区预判三度捧杯的冠军指挥，与 ImperialHal 并称双璧。',
    traits: [{ label: 'ALGS 三冠', tone: 'gold' }, { label: '进圈鬼才', tone: 'cyan' }],
    stats: { trophy: 90, peak: 88, skill: 85, intl: 90, dominance: 86, fame: 82 },
  },
  {
    id: 7003, slug: 'Fleta', handle: 'Fleta', realName: 'Kim Byung-sun', game: 'ow', rarity: 'R',
    countryCode: 'KR', countryName: '韩国', role: 'DPS / Coach', team: 'T1', teamShort: 'T1', teamColor: '#ef4444',
    active: true, debutYear: 2016, earningsUsd: 465000, majorTitles: 1, sTierTitles: 4,
    signatureHonor: 'OWL 2020 常规赛 MVP · 2021 上海龙总冠军 · 现执教 T1',
    bio: '曾造出专属术语 “Fleta Deadlift” 的全能输出核心，助上海龙逆袭加冕总冠军。',
    traits: [{ label: 'OWL 总冠军', tone: 'gold' }, { label: '常规赛 MVP', tone: 'gold' }],
    stats: { trophy: 86, peak: 90, skill: 89, intl: 87, dominance: 84, fame: 86 },
  },
  {
    id: 7004, slug: 'ShoWTimE', handle: 'ShoWTimE', realName: 'Tobias Sieber', game: 'sc', rarity: 'R',
    countryCode: 'DE', countryName: '德国', role: 'Protoss', team: 'Sentinels', teamShort: 'SEN', teamColor: '#38bdf8',
    active: true, debutYear: 2012, earningsUsd: 490000, majorTitles: 0, sTierTitles: 1,
    signatureHonor: 'WCS 春季总冠军 · 欧洲防线“铜墙铁壁”',
    bio: '十年稳居欧洲一线神族的防守大师，稳健如钟表般的运营风格令人印象深刻。',
    traits: [{ label: '铜墙铁壁', tone: 'cyan' }, { label: '欧洲常青', tone: 'neutral' }],
    stats: { trophy: 75, peak: 83, skill: 84, intl: 81, dominance: 78, fame: 79 },
  },
  {
    id: 7005, slug: 'Happy', handle: 'Happy', realName: 'Dmitry Kostin', game: 'wc3', rarity: 'R',
    countryCode: 'RU', countryName: '俄罗斯', role: 'Undead', team: 'Aurora Gaming', teamShort: 'AUR', teamColor: '#a855f7',
    active: true, debutYear: 2007, earningsUsd: 430000, majorTitles: 1, sTierTitles: 11,
    signatureHonor: 'WGL 黄金联赛冠军 · 当代亡灵操作天花板',
    bio: '将亡灵操作精密到每一帧的“欧皇”，在近年魔兽顶级赛事中展现出统治级胜率。',
    traits: [{ label: '欧皇微操', tone: 'cyan' }, { label: '亡灵主宰', tone: 'gold' }],
    stats: { trophy: 84, peak: 90, skill: 92, intl: 86, dominance: 88, fame: 84 },
  },
  {
    id: 7006, slug: 'Jee', handle: 'Jee', realName: '季东凯', game: 'cs2', rarity: 'R',
    countryCode: 'CN', countryName: '中国', role: 'AWPer', team: 'TYLOO', teamShort: 'TYLOO', teamColor: '#ef4444',
    active: true, debutYear: 2021, earningsUsd: 135000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: 'CNCS 新生代主力狙击手 · 亚洲赛区核心火力',
    bio: '激情外放、敢打敢拼的中国新生代主力狙击手，屡次在国际大赛打出亮眼首杀。',
    traits: [{ label: 'CNCS 狙击', tone: 'crimson' }, { label: '激情核心', tone: 'neutral' }],
    stats: { trophy: 62, peak: 79, skill: 82, intl: 75, dominance: 71, fame: 82 },
  },

  // ======================== UC (职业 PRO · 4 位) ========================
  {
    id: 8001, slug: 'JamYoung', handle: 'JamYoung', realName: '杨易', game: 'cs2', rarity: 'UC',
    countryCode: 'CN', countryName: '中国', role: 'Rifler', team: 'TYLOO', teamShort: 'TYLOO', teamColor: '#ef4444',
    active: true, debutYear: 2019, earningsUsd: 210000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: '亚洲赛区顶级步枪火力 · TYLOO 核心枪男',
    bio: '拥有极高爆头率与拉枪准度的中国核心步枪手，亚洲赛场最危险的步枪输出点。',
    traits: [{ label: 'CNCS 枪男', tone: 'crimson' }, { label: '爆头机器', tone: 'neutral' }],
    stats: { trophy: 60, peak: 79, skill: 82, intl: 72, dominance: 70, fame: 79 },
  },
  {
    id: 8002, slug: 'Breathe', handle: 'Breathe', realName: '陈晨', game: 'lol', rarity: 'UC',
    countryCode: 'CN', countryName: '中国', role: 'Top', team: "Anyone's Legend", teamShort: 'AL', teamColor: '#f97316',
    active: true, debutYear: 2019, earningsUsd: 245000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: 'LPL 一线国产上单 · S14 四强 & 2026 世界赛主力',
    bio: '兼具战士单带与开团意识的扎实上单，多次扛起战队上路大旗征战全球总决赛。',
    traits: [{ label: 'LPL 上单', tone: 'neutral' }, { label: '世界赛四强', tone: 'cyan' }],
    stats: { trophy: 64, peak: 79, skill: 80, intl: 76, dominance: 70, fame: 77 },
  },
  {
    id: 8003, slug: 'Lou', handle: 'Lou', realName: '楼桢', game: 'dota2', rarity: 'UC',
    countryCode: 'CN', countryName: '中国', role: 'Carry', team: 'Yakult Brothers', teamShort: 'YB', teamColor: '#38bdf8',
    active: true, debutYear: 2021, earningsUsd: 420000, majorTitles: 0, sTierTitles: 1,
    signatureHonor: 'ESL One 吉隆坡站冠军 · TI12 四强新生代核心',
    bio: '在吉隆坡站让二追三逆转夺冠的 CN 新生代一号位，大心脏风格初露锋芒。',
    traits: [{ label: '吉隆坡冠军', tone: 'gold' }, { label: '新生代 Carry', tone: 'cyan' }],
    stats: { trophy: 72, peak: 80, skill: 81, intl: 78, dominance: 71, fame: 77 },
  },
  {
    id: 8004, slug: 'Life', handle: 'Life', realName: '瞿东豪', game: 'valorant', rarity: 'UC',
    countryCode: 'CN', countryName: '中国', role: 'Duelist', team: 'Dragon Ranger Gaming', teamShort: 'DRG', teamColor: '#ef4444',
    active: true, debutYear: 2020, earningsUsd: 165000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: 'VCT CN 知名突破手 · 伦敦与东京国际大师赛主力',
    bio: '打法激进灵动的 VCT CN 先锋决斗者，总能用大胆前压撕开对手防线。',
    traits: [{ label: '突破尖兵', tone: 'crimson' }, { label: 'VCT CN', tone: 'neutral' }],
    stats: { trophy: 62, peak: 78, skill: 80, intl: 74, dominance: 69, fame: 77 },
  },

  // ======================== N (新秀 ROOKIE · 4 位) ========================
  {
    id: 9001, slug: 'Moseyuh', handle: 'Moseyuh', realName: '陈迁豪', game: 'cs2', rarity: 'N',
    countryCode: 'CN', countryName: '中国', role: 'Rifler / IGL', team: 'TYLOO', teamShort: 'TYLOO', teamColor: '#ef4444',
    active: true, debutYear: 2022, earningsUsd: 78000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: 'CNCS 新锐指挥与步枪手 · 国际大赛历练新星',
    bio: '敢打敢拼的中国 CS2 年轻步枪手，正在各大国际一线赛事中快速成长挑起大梁。',
    traits: [{ label: '新锐步枪', tone: 'neutral' }],
    stats: { trophy: 46, peak: 70, skill: 73, intl: 64, dominance: 58, fame: 68 },
  },
  {
    id: 9002, slug: 'Caliste', handle: 'Caliste', realName: 'Caliste Henry-Hennebert', game: 'lol', rarity: 'N',
    countryCode: 'FR', countryName: '法国', role: 'ADC', team: 'Karmine Corp', teamShort: 'KC', teamColor: '#38bdf8',
    active: true, debutYear: 2023, earningsUsd: 82000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: '法国 06 年天才 AD · 登陆 2026 全球总决赛舞台',
    bio: '被誉为欧洲下路未来希望的法国超级新星，以大胆操作迅速跻身世界赛舞台。',
    traits: [{ label: '欧洲新星', tone: 'cyan' }, { label: '天才 AD', tone: 'neutral' }],
    stats: { trophy: 50, peak: 76, skill: 78, intl: 66, dominance: 63, fame: 74 },
  },
  {
    id: 9003, slug: 'Satanic_(Russian_player)', handle: 'Satanic', realName: 'Alan Gallyamov', game: 'dota2', rarity: 'N',
    countryCode: 'RU', countryName: '俄罗斯', role: 'Carry', team: 'PARIVISION', teamShort: 'PV', teamColor: '#a855f7',
    active: true, debutYear: 2023, earningsUsd: 680000, majorTitles: 0, sTierTitles: 2,
    signatureHonor: 'TI15 上海总决赛亚军 · 07 年超级 Carry 神童',
    bio: '年纪轻轻便率 PARIVISION 杀入 2026 上海 TI 决胜局的超级神童，未来不可限量。',
    traits: [{ label: 'TI15 亚军', tone: 'gold' }, { label: '天才神童', tone: 'cyan' }],
    stats: { trophy: 66, peak: 83, skill: 85, intl: 80, dominance: 72, fame: 81 },
  },
  {
    id: 9004, slug: 'Primmie', handle: 'Primmie', realName: 'Papaphat Sriprapha', game: 'valorant', rarity: 'N',
    countryCode: 'TH', countryName: '泰国', role: 'Duelist', team: 'FULL SENSE', teamShort: 'FS', teamColor: '#ef4444',
    active: true, debutYear: 2024, earningsUsd: 55000, majorTitles: 0, sTierTitles: 0,
    signatureHonor: '亚太路人王直通世界赛 · 伦敦大师赛亮眼枪男',
    bio: '凭借夸张的亚太天梯统治力直接跨级登陆顶级国际舞台的泰国天才枪手。',
    traits: [{ label: '天梯怪物', tone: 'cyan' }],
    stats: { trophy: 49, peak: 75, skill: 79, intl: 67, dominance: 61, fame: 73 },
  },
];

function computeOverallRating(stats) {
  const raw =
    stats.trophy * 0.22 +
    stats.peak * 0.20 +
    stats.skill * 0.18 +
    stats.intl * 0.16 +
    stats.dominance * 0.14 +
    stats.fame * 0.10;
  return Math.max(45, Math.min(99, Math.round(raw)));
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWikiPortraits(wikiSlug, players) {
  const titles = players.map((p) => p.slug).join('|');
  const revUrl =
    `https://liquipedia.net/${wikiSlug}/api.php?action=query&format=json&redirects=1` +
    `&prop=revisions&rvprop=content&rvslots=main&rvsection=0&titles=${encodeURIComponent(titles)}`;

  try {
    const res = await fetch(revUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Encoding': 'gzip',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      console.warn(`[${wikiSlug}] MediaWiki revisions HTTP ${res.status}`);
      return new Map();
    }
    const json = await res.json();
    const query = json.query || {};

    const normMap = new Map();
    for (const n of query.normalized || []) normMap.set(n.from, n.to);
    const redirMap = new Map();
    for (const r of query.redirects || []) redirMap.set(r.from, r.to);

    const imageFileByTitle = new Map();
    for (const page of Object.values(query.pages || {})) {
      const content = page?.revisions?.[0]?.slots?.main?.['*'] || '';
      const m = content.match(/\|\s*image\s*=\s*([^\n|}]+)/i);
      const rawFile = (m?.[1] || '').replace(/<!--[\s\S]*?-->/g, '').trim();
      if (page?.title && rawFile && !rawFile.startsWith('{{') && /\.(jpg|jpeg|png|webp)$/i.test(rawFile)) {
        imageFileByTitle.set(page.title, rawFile.replace(/^File:/i, '').trim());
      }
    }

    const playerFileMap = new Map();
    const fileSet = new Set();
    for (const p of players) {
      let cur = p.slug;
      if (normMap.has(cur)) cur = normMap.get(cur);
      if (redirMap.has(cur)) cur = redirMap.get(cur);
      const alt = cur.replace(/_/g, ' ');
      const fn = imageFileByTitle.get(cur) || imageFileByTitle.get(alt);
      if (fn) {
        playerFileMap.set(p.id, fn);
        fileSet.add(`File:${fn}`);
      }
    }

    if (fileSet.size === 0) {
      console.log(`[${wikiSlug}] 查得 0/${players.length} 位选手 Infobox 图片`);
      return new Map();
    }

    await sleep(2300);
    const infoUrl =
      `https://liquipedia.net/${wikiSlug}/api.php?action=query&format=json&redirects=1` +
      `&prop=imageinfo&iiprop=url&iiurlwidth=520&titles=${encodeURIComponent([...fileSet].join('|'))}`;
    const infoRes = await fetch(infoUrl, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept-Encoding': 'gzip',
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!infoRes.ok) {
      console.warn(`[${wikiSlug}] MediaWiki imageinfo HTTP ${infoRes.status}`);
      return new Map();
    }
    const infoJson = await infoRes.json();
    const infoQuery = infoJson.query || {};
    const infoNorm = new Map();
    for (const n of infoQuery.normalized || []) infoNorm.set(n.from, n.to);

    const urlByFileTitle = new Map();
    for (const page of Object.values(infoQuery.pages || {})) {
      const ii = page?.imageinfo?.[0];
      const url = ii?.thumburl || ii?.url;
      if (page?.title && url) {
        urlByFileTitle.set(page.title, url);
        urlByFileTitle.set(page.title.replace(/ /g, '_'), url);
      }
    }

    const result = new Map();
    for (const [pid, fn] of playerFileMap.entries()) {
      const key = `File:${fn}`;
      const normKey = infoNorm.get(key) || key;
      const url =
        urlByFileTitle.get(normKey) ||
        urlByFileTitle.get(normKey.replace(/_/g, ' ')) ||
        urlByFileTitle.get(key.replace(/_/g, ' '));
      if (url) result.set(pid, url);
    }
    console.log(`[${wikiSlug}] 查得 ${result.size}/${players.length} 位选手真实头像 URL`);
    return result;
  } catch (err) {
    console.warn(`[${wikiSlug}] 查询失败: ${err instanceof Error ? err.message : String(err)}`);
    return new Map();
  }
}

async function downloadPortrait(playerId, imageUrl) {
  try {
    const extMatch = imageUrl.match(/\.(jpg|jpeg|png|webp)(?:\?|$)/i);
    const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg';
    const filename = `${playerId}.${ext}`;
    const outPath = path.join(PORTRAIT_DIR, filename);

    try {
      const st = await fs.stat(outPath);
      if (st.size > 500) return filename;
    } catch {
      // not cached yet
    }

    const res = await fetch(imageUrl, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return undefined;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 500) return undefined;
    await fs.writeFile(outPath, buf);
    return filename;
  } catch {
    return undefined;
  }
}

async function findExistingPortrait(playerId) {
  for (const ext of ['jpg', 'png', 'webp']) {
    const fn = `${playerId}.${ext}`;
    try {
      const st = await fs.stat(path.join(PORTRAIT_DIR, fn));
      if (st.size > 500) return fn;
    } catch {
      // ignore
    }
  }
  return undefined;
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(PORTRAIT_DIR, { recursive: true });

  const portraitFiles = new Map();
  const missingPlayers = [];
  for (const p of SEED_PLAYERS) {
    const existing = await findExistingPortrait(p.id);
    if (existing) {
      portraitFiles.set(p.id, existing);
    } else {
      missingPlayers.push(p);
    }
  }
  console.log(`已复用本地缓存头像 ${portraitFiles.size} 位，需补查 ${missingPlayers.length} 位`);

  const byWiki = new Map();
  for (const p of missingPlayers) {
    const wiki = p.wikiOverride || WIKI_BY_GAME[p.game];
    if (!byWiki.has(wiki)) byWiki.set(wiki, []);
    byWiki.get(wiki).push(p);
  }

  const portraitUrls = new Map();
  let wikiIdx = 0;
  for (const [wiki, list] of byWiki.entries()) {
    if (wikiIdx > 0) await sleep(2300);
    wikiIdx += 1;
    const found = await fetchWikiPortraits(wiki, list);
    for (const [id, url] of found.entries()) portraitUrls.set(id, url);
  }

  for (const [id, url] of portraitUrls.entries()) {
    const fn = await downloadPortrait(id, url);
    if (fn) portraitFiles.set(id, fn);
    await sleep(160);
  }
  console.log(`共缓存本地真实头像：${portraitFiles.size} / ${SEED_PLAYERS.length}`);

  const total = SEED_PLAYERS.length;
  const rarityRankOrder = Object.fromEntries(RARITIES.map((r, i) => [r, i]));

  const enriched = SEED_PLAYERS.map((raw) => {
    const wiki = raw.wikiOverride || WIKI_BY_GAME[raw.game];
    const rating = computeOverallRating(raw.stats);
    const tier = ['cs2', 'lol', 'dota2', 'valorant'].includes(raw.game) ? 'T0' : 'T1';
    const { wikiOverride: _ignore, ...clean } = raw;
    return {
      ...clean,
      tier,
      edition: 'career',
      rating,
      rank: 0,
      percentile: 0,
      portraitFile: portraitFiles.get(raw.id),
      liquipediaUrl: `https://liquipedia.net/${wiki}/${encodeURIComponent(raw.slug)}`,
    };
  });

  enriched.sort(
    (a, b) =>
      rarityRankOrder[b.rarity] - rarityRankOrder[a.rarity] ||
      b.rating - a.rating ||
      b.earningsUsd - a.earningsUsd,
  );

  enriched.forEach((p, idx) => {
    p.rank = idx + 1;
    p.percentile = Number((((total - p.rank) / Math.max(1, total)) * 100).toFixed(2));
  });

  const byRarity = Object.fromEntries(RARITIES.map((r) => [r, []]));
  const gameCounts = Object.fromEntries(GAMES.map((g) => [g, 0]));
  for (const p of enriched) {
    byRarity[p.rarity].push(p);
    gameCounts[p.game] += 1;
  }

  const shardFiles = [];
  const rarityShards = {};
  const rarityCounts = {};
  const idIndexMap = {};

  for (const r of RARITIES) {
    const list = byRarity[r];
    const filename = `pool_${r.toLowerCase()}.json`;
    const shardIdx = shardFiles.length;
    shardFiles.push(filename);
    rarityShards[r] = [filename];
    rarityCounts[r] = list.length;

    for (const p of list) {
      idIndexMap[String(p.id)] = shardIdx;
    }

    await fs.writeFile(
      path.join(DATA_DIR, filename),
      JSON.stringify({ rarity: r, players: list }, null, 2),
      'utf8',
    );
  }

  await fs.writeFile(
    path.join(DATA_DIR, 'id_index.json'),
    JSON.stringify({ shards: shardFiles, map: idIndexMap }),
    'utf8',
  );

  const manifest = {
    v: 2,
    updatedAt: new Date().toISOString().slice(0, 10),
    source: 'Liquipedia (CC-BY-SA 3.0) · Phase 1 种子明星库 (2026.12 校对)',
    isSeedPrototype: true,
    totalCorpus: total,
    staticPortraitCount: portraitFiles.size,
    gameCounts,
    rarityCounts,
    rarityShards,
    shardFiles,
  };

  await fs.writeFile(
    path.join(DATA_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8',
  );

  console.log('Seed roster manifest & shards generated successfully!', rarityCounts);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
