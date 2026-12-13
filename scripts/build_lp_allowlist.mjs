/**
 * 生成 Liquipedia 头像代理白名单（shared/lp-allowlist.js）
 *
 * 只有卡库中真实存在的 wiki + lpImageFile 组合才允许经 /api/lp-img 回源，
 * 防止有人用随机文件名刷接口、消耗 Serverless 额度或导致 Liquipedia 封禁代理 IP。
 *
 * 用法：node scripts/build_lp_allowlist.mjs（已包含在 npm run build:data 中）
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'public', 'data');
const OUT_FILE = path.join(ROOT, 'shared', 'lp-allowlist.js');

/** 必须与 shared/lp-proxy-core.js 中的 normalizeLpKey 保持一致 */
function normalizeLpKey(wiki, file) {
  return `${String(wiki).trim().toLowerCase()}|${String(file).replace(/_/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()}`;
}

const files = (await fs.readdir(DATA_DIR)).filter((f) => /^pool_.*\.json$/.test(f));
const keys = new Set();
for (const f of files) {
  const payload = JSON.parse(await fs.readFile(path.join(DATA_DIR, f), 'utf8'));
  for (const p of payload.players || []) {
    if (p.wiki && p.lpImageFile) keys.add(normalizeLpKey(p.wiki, p.lpImageFile));
  }
}

const sorted = [...keys].sort();
const body =
  '// 自动生成文件，请勿手改：node scripts/build_lp_allowlist.mjs\n' +
  `// 共 ${sorted.length} 条（wiki|文件名，已小写并统一空格）\n` +
  `export const LP_ALLOWLIST = new Set(${JSON.stringify(sorted)});\n`;

await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
await fs.writeFile(OUT_FILE, body, 'utf8');
console.log(`LP allowlist written: ${sorted.length} entries -> ${path.relative(ROOT, OUT_FILE)} (${(Buffer.byteLength(body) / 1024).toFixed(0)} KB)`);
