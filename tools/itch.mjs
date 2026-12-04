// 生成 itch.io 上架包：npm run build:itch → _itch/steel-soul-itch-v<版本>.zip
// 和网页版的差别：
//   - three.js 打包进 zip（vendor/three/），不靠 CDN，玩家网络不好也能开
//   - 去掉离线缓存（service worker）、“安装到手机”按钮和 manifest（itch.io 用不到）
//   - 不放全解锁版 all.html、文档图、反馈页等网站专用文件
import { readFile, writeFile, mkdir, rm, cp } from 'fs/promises';
import { existsSync } from 'fs';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, '_site');
const OUT = path.join(ROOT, '_itch');
const GAME = path.join(OUT, 'game');
const fail = m => { console.error('✗ ' + m); process.exit(1); };

execFileSync('node', [path.join(ROOT, 'tools/build.mjs')], { stdio: 'inherit' });
const { version } = JSON.parse(await readFile(path.join(ROOT, 'package.json'), 'utf8'));
const THREE_DIR = path.join(ROOT, 'node_modules/three');
if (!existsSync(THREE_DIR)) fail('先运行 npm install（需要 node_modules/three）');

await rm(OUT, { recursive: true, force: true });
await mkdir(GAME, { recursive: true });

let html = await readFile(path.join(SITE, 'index.html'), 'utf8');
const edit = (from, to, what) => { if (!html.includes(from)) fail('找不到要修改的地方：' + what); html = html.split(from).join(to); };

// three.js 改成本地文件
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.128.0/';
const threeFiles = [...html.matchAll(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.128\.0\/([^"']+)/g)].map(m => m[1]);
if (!threeFiles.length) fail('index.html 里找不到 three.js');
for (const f of new Set(threeFiles)) {
  const src = path.join(THREE_DIR, f);
  if (!existsSync(src)) fail('node_modules/three 里没有 ' + f);
  await mkdir(path.dirname(path.join(GAME, 'vendor/three', f)), { recursive: true });
  await cp(src, path.join(GAME, 'vendor/three', f));
}
edit(CDN, 'vendor/three/', 'three.js CDN 地址');
// itch.io 用不到的网页功能
edit('<link rel="manifest" href="manifest.webmanifest">', '', 'manifest');
edit("if(!('serviceWorker' in navigator)||location.protocol==='file:') return;", 'return;', '离线缓存注册');
edit("if(matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches||navigator.standalone) return;", 'return;', '安装到手机按钮');
await writeFile(path.join(GAME, 'index.html'), html);

await cp(path.join(SITE, 'assets'), path.join(GAME, 'assets'), { recursive: true });
for (const f of ['LICENSE', 'icon-512.png']) await cp(path.join(SITE, f), path.join(GAME, f));

const zipName = `steel-soul-itch-v${version}.zip`;
execFileSync('zip', ['-qr9', path.join(OUT, zipName), '.'], { cwd: GAME });
const files = execFileSync('zip', ['-sf', path.join(OUT, zipName)]).toString().split('\n').filter(l => /^\s+\S/.test(l)).length;
console.log(`✓ itch.io 上架包：_itch/${zipName}（${files} 个文件）`);
