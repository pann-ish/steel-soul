// 钢魂烈斗 构建脚本：把仓库里的游戏文件整理成要上线的 _site/ 文件夹。
//
//   node tools/build.mjs
//
// 做三件事：
//   1. 复制玩家需要的文件到 _site/（测试、工具、node_modules 等不复制）
//   2. 把 src/*.js 代码模块填回 index.html 的 /*__SRC__("名字")*/ 位置，再把 data/*.json 里的数据表（关卡、章节、敌人、皮肤、英文翻译、音乐…）填回 index.html 的 __DATA__("名字") 位置
//   3. 从 index.html 自动生成全解锁版 all.html —— 以后只改 index.html，不用改两遍
//   4. 给 sw.js 盖上版本号（package.json 的 version + 提交号），玩家每次都能拿到最新版
//
// 只用 Node 自带的模块，不需要 npm install。
import { readFile, writeFile, rm, mkdir, cp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '_site');
// 不上线的文件和文件夹
const SKIP = new Set(['data', '.git', '.github', '.gitignore', '_site', 'node_modules', 'tests', 'tools', 'test-videos',
  'package.json', 'package-lock.json', 'CLAUDE.md', 'src']);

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

// 2. 读 index.html，填入代码模块和数据表
let html = await readFile(path.join(ROOT, 'index.html'), 'utf8');

// 2a. 先把 src/*.js（新的独立代码模块）按 index.html 里的 /*__SRC__("名字")*/ 位置填回去（代码里也可以用 __DATA__）
const srcDir = path.join(ROOT, 'src');
const srcFiles = existsSync(srcDir) ? new Set((await readdir(srcDir)).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3))) : new Set();
const usedSrc = new Set();
for (const m of [...html.matchAll(/\/\*__SRC__\("([a-z0-9-]+)"\)\*\//g)].reverse()) {
  const name = m[1];
  if (!srcFiles.has(name)) fail(`index.html 需要 src/${name}.js，但这个文件不存在`);
  if (usedSrc.has(name)) fail(`src/${name}.js 在 index.html 里被引用了两次`);
  const code = await readFile(path.join(srcDir, name + '.js'), 'utf8');
  if (code.includes('</script')) fail(`src/${name}.js 里不能出现 </script`);
  html = html.slice(0, m.index) + `// ---- src/${name}.js ----\n` + code + `\n// ---- end src/${name}.js ----` + html.slice(m.index + m[0].length);
  usedSrc.add(name);
}
const unusedSrc = [...srcFiles].filter(n => !usedSrc.has(n));
if (unusedSrc.length) fail(`这些代码文件没有被 index.html 用到：${unusedSrc.map(n => 'src/' + n + '.js').join('、')}`);

// 2b. 把 data/*.json 填回 index.html
const dataDir = path.join(ROOT, 'data');
const dataFiles = new Set((await readdir(dataDir)).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)));
const used = new Set();
const parts = [];
let last = 0;
for (const m of html.matchAll(/__DATA__\("([a-z0-9-]+)"\)/g)) {
  const name = m[1];
  if (!dataFiles.has(name)) fail(`index.html 需要 data/${name}.json，但这个文件不存在`);
  const text = await readFile(path.join(dataDir, name + '.json'), 'utf8');
  let value;
  try { value = JSON.parse(text); } catch (e) { fail(`data/${name}.json 格式不对（${e.message}）。常见原因：少了逗号、多了逗号、引号没配对。`); }
  parts.push(html.slice(last, m.index), JSON.stringify(value));
  last = m.index + m[0].length;
  used.add(name);
}
parts.push(html.slice(last));
html = parts.join('');
const unused = [...dataFiles].filter(n => !used.has(n));
if (unused.length) fail(`这些数据文件没有被 index.html 用到：${unused.map(n => 'data/' + n + '.json').join('、')}`);

await writeFile(path.join(OUT, 'index.html'), html);

// 3. 生成 all.html
for (const [from, to] of ALL_EDITS) {
  const n = count(html, from);
  if (n !== 1) fail(`index.html 里「${from}」应该正好出现 1 次，实际 ${n} 次。改了这一行的话，记得同步修改 tools/build.mjs 里的 ALL_EDITS。`);
  html = html.replace(from, to);
}
await writeFile(path.join(OUT, 'all.html'), html);

// 4. sw.js 版本号
let sw = await readFile(path.join(ROOT, 'sw.js'), 'utf8');
const VER_RE = /const VERSION = '[^']*';/;
if (!VER_RE.test(sw)) fail("sw.js 里找不到 const VERSION = '...'; 这一行");
sw = sw.replace(VER_RE, `const VERSION = '${stamp}';`);
// 把 assets/ 里的文件清单写进 sw.js，安装成 App 后离线也能玩（音乐、海报都会预先缓存）
async function listFiles(dir, rel = '') { const out = []; for (const e of await readdir(path.join(dir, rel), { withFileTypes: true })) {
  const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) out.push(...await listFiles(dir, r)); else out.push(r); } return out; }
const assetList = existsSync(path.join(ROOT, 'assets')) ? (await listFiles(path.join(ROOT, 'assets'))).sort().map(f => './assets/' + f) : [];
if (!/const ASSETS = \[\];/.test(sw)) fail("sw.js 里找不到 const ASSETS = []; 这一行");
sw = sw.replace(/const ASSETS = \[\];/, `const ASSETS = ${JSON.stringify(assetList)};`);
await writeFile(path.join(OUT, 'sw.js'), sw);

console.log(`✓ 构建完成 → _site/   版本 ${stamp}`);
console.log(`  data/ 里 ${used.size} 个数据表已填入 index.html`);
console.log(`  src/ 里 ${usedSrc.size} 个代码模块已填入 index.html`);
console.log(`  index.html → all.html（全解锁版）已自动生成`);
console.log(`  assets/ 里 ${assetList.length} 个资源文件已加入离线缓存清单`);
