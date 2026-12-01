// 钢魂烈斗 构建脚本：把仓库里的游戏文件整理成要上线的 _site/ 文件夹。
//
//   node tools/build.mjs
//
// 做三件事：
//   1. 复制玩家需要的文件到 _site/（测试、工具、node_modules 等不复制）
//   2. 从 index.html 自动生成全解锁版 all.html —— 以后只改 index.html，不用改两遍
//   3. 给 sw.js 盖上版本号（package.json 的 version + 提交号），玩家每次都能拿到最新版
//
// 只用 Node 自带的模块，不需要 npm install。
import { readFile, writeFile, rm, mkdir, cp, readdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '_site');
// 不上线的文件和文件夹
const SKIP = new Set(['.git', '.github', '.gitignore', '_site', 'node_modules', 'tests', 'tools', 'test-videos',
  'package.json', 'package-lock.json', 'CLAUDE.md']);

// all.html 与 index.html 只有这三处不同；每处在 index.html 里必须正好出现一次
const ALL_EDITS = [
  ['<link rel="manifest" href="manifest.webmanifest">', '<link rel="manifest" href="manifest-all.webmanifest">'],
  ['<title>钢魂烈斗 STEEL SOUL · 原创热血机甲</title>', '<title>钢魂烈斗 STEEL SOUL 全解锁版</title>'],
  ['const UNLOCK_ALL=false', 'const UNLOCK_ALL=true'],
];

function fail(msg) { console.error('✗ 构建失败：' + msg); process.exit(1); }
const count = (s, sub) => s.split(sub).length - 1;

const pkg = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
let commit = 'local';
try { commit = execSync('git rev-parse --short HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
const stamp = `steel-soul-v${pkg.version}-${commit}`;

// 1. 复制
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT);
for (const name of await readdir(ROOT)) {
  if (SKIP.has(name) || name === 'all.html') continue;
  await cp(path.join(ROOT, name), path.join(OUT, name), { recursive: true });
}

// 2. 生成 all.html
let html = await readFile(path.join(ROOT, 'index.html'), 'utf8');
for (const [from, to] of ALL_EDITS) {
  const n = count(html, from);
  if (n !== 1) fail(`index.html 里「${from}」应该正好出现 1 次，实际 ${n} 次。改了这一行的话，记得同步修改 tools/build.mjs 里的 ALL_EDITS。`);
  html = html.replace(from, to);
}
await writeFile(path.join(OUT, 'all.html'), html);

// 3. sw.js 版本号
let sw = await readFile(path.join(ROOT, 'sw.js'), 'utf8');
const VER_RE = /const VERSION = '[^']*';/;
if (!VER_RE.test(sw)) fail("sw.js 里找不到 const VERSION = '...'; 这一行");
sw = sw.replace(VER_RE, `const VERSION = '${stamp}';`);
await writeFile(path.join(OUT, 'sw.js'), sw);

console.log(`✓ 构建完成 → _site/   版本 ${stamp}`);
console.log(`  index.html → all.html（全解锁版）已自动生成`);
