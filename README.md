# EsportsCards · PC 电竞全史球星卡包

基于 **React 19 + TypeScript 5.8 + Vite 6** 构建的零后端纯前端 PC 电竞选手球星卡开包与图鉴收藏应用，专为桌面与手机浏览器双端打磨。

## 核心特性

- **17,051 张全史职业选手卡池**：覆盖 10 大 PC 电竞项目（CS2、LoL、Dota 2、VALORANT、StarCraft I/II、Warcraft III、PUBG、Apex Legends、Overwatch、FGC），按需分片懒加载（单片 ≤ 1,200 人）。
- **8 档稀有度 + 纪念巅峰年份卡**：`N → UC → R → SR → SSR → UR → SP`（生涯卡）+ **`SSP`**（顶级传奇历史性夺冠/名场面纪念年份卡，如 Faker 2025 WORLDS、NiKo 2026 COLOGNE 等）。
- **暗黑烫金球星卡与三档重复升阶工艺**：六维雷达（荣誉 · 巅峰 · 战力 · 外战 · 统治 · 声望），重复抽取自动解锁 `经典哑光 (×1) → 永久全息 (×2) → 棱镜彩闪 (×4+)`。
- **实体卡店横版滑动柜台 + 物理铝箔手撕 + FIFA Walkout 演出**：支持横向手势/滚轮切包、双向滑动撕开铝箔封口、`SSR+` 三步逐层线索揭晓与金转彩反转。
- **7 大类 63 款专项主题包 & 防掏空成长曲线**：涵盖游戏项目、世界冠军、20 大主流电竞国家、26 家顶级俱乐部（含历史效力名宿）、赛场职责、现役与退役名宿，按等级逐步解锁。
- **零后端架构**：本地 `localStorage` 存档、礼物码（`ESC1.xxxx.xxxx`）分享与兑换、Web Audio API 程序化音效，一键部署至 Vercel / Cloudflare Pages。

## 本地开发

```bash
npm install
npm run dev
```

打开浏览器访问：`http://127.0.0.1:5180`

## 部署

- **Vercel**：导入本仓库即可自动构建，内置 `vercel.json` 与 `/api/lp-img`（30 天边缘缓存）。
- **Cloudflare Pages**：连接仓库并设置构建命令 `npm run build`、输出目录 `dist`，内置 `functions/api/lp-img.js` 边缘缓存代理。

## 数据归属

选手资料与肖像数据来源于 [Liquipedia](https://liquipedia.net/)（遵循 CC-BY-SA 3.0 协议），仅作非商业收藏展示。
