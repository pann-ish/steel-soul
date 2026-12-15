// 钢魂烈斗 冒烟测试：打开游戏 → 新手教学 → 9 台机体各放一遍 3 个必杀，有任何报错就失败。
// 用法：node tests/smoke.mjs            （测 index.html 和 all.html）
//       node tests/smoke.mjs --quick         （快速模式，只测能打开、能进教学）
//       node tests/smoke.mjs --video out/  （顺便录下全过程，每个页面一段 webm）
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 用 require 加载，这样本地全局安装的 playwright 和 npm 安装的都能找到
const { chromium } = createRequire(import.meta.url)('playwright');
// 测试的是构建好的 _site/（也就是真正上线的那份）。npm test 会先自动构建。
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '_site');
if (!existsSync(path.join(ROOT, 'all.html'))) { console.error('找不到 _site/，请先运行 npm run build（npm test 会自动构建）'); process.exit(1); }
const BASE = 'http://steel-soul.test/';
// all.html 只比 index.html 多一个「全解锁」开关，所以完整的必杀测试只在 index.html 上跑，
// all.html 检查能打开、能进教学、并且确实全解锁。
const PAGES = [{ file: 'index.html', moves: true, unlockAll: false }, { file: 'all.html', moves: false, unlockAll: true }];
const SIZE = { width: 640, height: 300 }; // 画面小一点，没显卡的机器上帧率更高
const args = process.argv.slice(2);
const quick = args.includes('--quick'); // 快速模式：只测能打开、能进教学，不放必杀（约 1 分钟）
const videoDir = args.includes('--video') ? args[args.indexOf('--video') + 1] : null;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
// 第三方统计/字体加载失败与游戏无关，不算错误
const IGNORE = [/goatcounter|gc\.zgo\.at/i, /fonts\.(googleapis|gstatic)/i, /Failed to load resource/i, /ServiceWorker|service worker/i];

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});

let failed = 0;
for (const { file: page, moves, unlockAll } of PAGES) {
  const ctx = await browser.newContext({
    viewport: SIZE, isMobile: false, ignoreHTTPSErrors: true,
    ...(videoDir ? { recordVideo: { dir: videoDir, size: SIZE } } : {}),
  });
  // 本地文件直接从仓库读，不需要起服务器
  await ctx.route(BASE + '**', async route => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html';
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: await readFile(file) });
  });
  // three.js 从 npm 安装的同版本本地提供（不依赖 CDN，测试更稳定）
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.128.0/**', async route => {
    const rel = new URL(route.request().url()).pathname.replace('/npm/three@0.128.0/', '');
    const file = path.join(ROOT, '..', 'node_modules/three', rel);
    if (!existsSync(file)) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, contentType: 'text/javascript', body: await readFile(file) });
  });
  // 其他外部请求（统计、字体）直接挡掉，避免测试被网络拖慢
  await ctx.route(u => !u.href.startsWith(BASE) && !u.href.startsWith('https://cdn.jsdelivr.net/npm/three@'), r => r.abort());
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', e => errors.push('[pageerror] ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !IGNORE.some(r => r.test(m.text()))) errors.push('[console] ' + m.text().slice(0, 300)); });
  const log = s => console.log(`  [${page}] ${s}`);
  const step = async (name, fn) => {
    const before = errors.length;
    try { await fn(); } catch (e) { errors.push(`[${name}] ${e.message.split('\n')[0]}`); }
    log((errors.length > before ? '✗ ' : '✓ ') + name);
  };
  const waitIdle = (ms = 90000) => p.waitForFunction(() => !busy(), null, { timeout: ms, polling: 200 });
  const caption = (t) => p.evaluate(t => { let d = document.getElementById('__smoke'); if (!d) { d = document.createElement('div'); d.id = '__smoke';
    d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;background:rgba(0,0,0,.75);color:#7f7;font:bold 14px monospace;padding:4px 8px;border-radius:4px;pointer-events:none';
    document.body.appendChild(d); } d.textContent = '🧪 SMOKE TEST · ' + t; }, t).catch(() => {});

  console.log(`▶ ${page}`);
  await step('打开页面并载入完成', async () => {
    await p.goto(BASE + page, { waitUntil: 'load', timeout: 90000 });
    await p.waitForFunction(() => typeof HEROES === 'object' && typeof THREE === 'object' && APP.state === 'cover', null, { timeout: 60000 });
    // 云端/CI 没有显卡，用最低画质让测试跑得快一些
    await p.evaluate(() => applyQuality('low'));
    await caption(page + ' 载入完成'); await p.waitForTimeout(1500);
  });
  await step('背景音乐能下载并播放', async () => {
    await p.evaluate(() => { initAudio(); playTrack('space'); });
    // 关卡 space 用的是 cosmos（宇宙空域）这首歌
    await p.waitForFunction(() => MUS.cache.cosmos && MUS.cache.cosmos.duration > 60 && MUS.cur === 'cosmos', null, { timeout: 30000, polling: 200 });
  });
  await step('新手教学战开打', async () => {
    await caption('新手教学');
    await p.evaluate(() => startTutorial());
    await p.waitForFunction(() => MODE === 'level', null, { timeout: 15000 });
    await p.waitForTimeout(3000);
    for (const k of ['j', 'j', 'j', 'j']) { await p.keyboard.press(k); await p.waitForTimeout(350); }
    await p.waitForTimeout(1500);
    await p.evaluate(() => endTutorial(false));
  });
  const heroes = await p.evaluate(() => ALLH.slice()).catch(() => []);
  if (heroes.length !== 9) errors.push(`[机体数量] 预期 9 台，实际 ${heroes.length}`);
  await step('推进冲刺 + 空中悬停 + 觉醒', async () => {
    await caption('推进 / 觉醒');
    await p.evaluate(() => { FLOW.mode = 'single'; FLOW.stage = 'space'; setHero('blaze'); startCampaign(); });
    await p.waitForFunction(() => MODE === 'level' && ENTRY.t < 0 && LV.state === 'fight', null, { timeout: 30000, polling: 200 });
    // 只检查冲刺有没有启动（场上随机位置的训练机器人可能挡住冲刺距离，不能用移动距离判断）
    await p.evaluate(() => { window.__dashSeen = false; if (!window.__bdWrapped) { window.__bdWrapped = true; const o = boostDash; boostDash = function () { window.__bdWhy = JSON.stringify({ on: v28On(), busy: busy(), dash: BST.dash, cd: BST.cd, g: BST.g, awk: AWK.t, HM: typeof HM !== 'undefined' && HM.on, ULT: ULT.on, BASIC: BASIC.t, atkT, supT, gT, kickT, comboT }); const r = o.apply(this, arguments); if (BST.dash >= 0) window.__dashSeen = true; return r; }; } });
    await p.waitForFunction(() => !busy(), null, { timeout: 60000, polling: 100 });   // 等上一个招式（例如教学里的千钻爆发）放完
    await p.keyboard.press('e');
    const wait = (what, fn, ms) => p.waitForFunction(fn, null, { timeout: ms, polling: 100 }).catch(async () => { throw new Error(what + ' 超时：' + await p.evaluate(() => JSON.stringify({ dash: BST.dash, cd: BST.cd, g: Math.round(BST.g), busy: busy(), y: +rig.position.y.toFixed(2), hover: BST.hover, state: LV.state, entry: ENTRY.t, why: window.__bdWhy }))); });
    await wait('冲刺没有启动', () => window.__dashSeen, 20000);
    await wait('冲刺没有结束', () => BST.dash < 0, 20000);
    await p.evaluate(() => { rig.position.y = 3; PL.vy = 0; KEYS[' '] = true; });
    await wait('悬停没有启动', () => BST.hover && THR.grp.visible, 15000);
    await p.evaluate(() => { KEYS[' '] = false; AWK.g = AWK.max; });
    await p.keyboard.press('r');
    const ok = await p.evaluate(() => AWK.t >= 0);
    if (!ok) throw new Error('觉醒没有启动');
    await p.evaluate(() => toMenu());
  });
  await step('赤焰魂四段徒手普攻', async () => {
    await caption('赤焰魂普攻');
    await p.evaluate(() => { FLOW.mode = 'single'; FLOW.stage = 'space'; setHero('blaze'); startCampaign(); });
    await p.waitForFunction(() => MODE === 'level' && ENTRY.t < 0 && LV.state === 'fight', null, { timeout: 30000, polling: 200 });
    for (let i = 0; i < 4; i++) {
      await p.evaluate(i => { BASIC.step = (i + 3) % 4; BASIC.last = clock.elapsedTime; tryBasic(); }, i);
      const ok = await p.evaluate(i => BASIC.t >= 0 && BASIC.step === i, i);
      if (!ok) throw new Error(`第 ${i + 1} 段普攻没有打出来`);
      await p.waitForFunction(() => BASIC.t < 0, null, { timeout: 60000, polling: 100 });
    }
    await p.evaluate(() => toMenu());
  });
  await step('10 大战场都能载入 + 补给点能回血 + 射击残弹', async () => {
    await caption('战场 / 补给点');
    const keys = await p.evaluate(() => Object.keys(STAGES));
    for (const k of keys) {
      const r = await p.evaluate(k => { applyStage(k); return { obst: OBST.length, dep: !!(ARENA.DEP.g && ARENA.DEP.g.visible !== false) }; }, k);
      if (!r.obst) throw new Error(`战场 ${k} 没有掩体`);
      if (!r.dep) throw new Error(`战场 ${k} 没有补给点`);
    }
    if (keys.length < 10) throw new Error(`战场只有 ${keys.length} 个`);
    await p.evaluate(() => { FLOW.mode = 'single'; FLOW.stage = 'bulwark'; setHero('blaze'); startCampaign(); });
    await p.waitForFunction(() => MODE === 'level' && ENTRY.t < 0 && LV.state === 'fight', null, { timeout: 30000, polling: 200 });
    await p.evaluate(() => { PL.hp = PL.max * .3; PL.inv = 99; rig.position.x = ARENA.DEP.x; rig.position.z = ARENA.DEP.z; });
    await p.waitForFunction(() => PL.hp > PL.max * .5 && ARENA.DEP.cd > 0, null, { timeout: 30000, polling: 100 })
      .catch(async () => { throw new Error('补给点没有回血：' + await p.evaluate(() => JSON.stringify({ hp: PL.hp, cd: ARENA.DEP.cd, x: rig.position.x, z: rig.position.z, dx: ARENA.DEP.x, dz: ARENA.DEP.z }))); });
    // 射击 + 残弹：打一发少一发，补给点补满，9 台机体都有武器
    const sh = await p.evaluate(() => { ARENA.DEP.cd = 0; rig.position.x = ARENA.DEP.x + 20; rig.position.z = ARENA.DEP.z; AMMO.refill(); const n0 = AMMO.st.n; AMMO.st.cd = 0; const ok = AMMO.fire(); return { n0, n1: AMMO.st.n, ok, missing: Object.keys(HEROES).filter(k => !AMMO.W[k]) }; });
    if (!sh.ok || sh.n1 !== sh.n0 - 1) throw new Error('射击没有消耗弹药：' + JSON.stringify(sh));
    if (sh.missing.length) throw new Error('这些机体没有射击武器：' + sh.missing.join(','));
    await p.evaluate(() => { AMMO.st.n = 0; rig.position.x = ARENA.DEP.x; rig.position.z = ARENA.DEP.z; });
    await p.waitForFunction(() => AMMO.st.n === AMMO.st.max && ARENA.DEP.cd > 0, null, { timeout: 30000, polling: 100 })
      .catch(async () => { throw new Error('补给点没有补满弹药：' + await p.evaluate(() => JSON.stringify(AMMO.st))); });
    await p.evaluate(() => { PL.inv = 0; toMenu(); });
  });
  await step(`全解锁开关 = ${unlockAll}`, async () => {
    const v = await p.evaluate(() => UNLOCK_ALL);
    if (v !== unlockAll) throw new Error(`UNLOCK_ALL 应为 ${unlockAll}，实际 ${v}`);
  });
  for (const h of moves && !quick ? heroes : []) {
    await step(`机体 ${h}：进训练场，放 3 个必杀`, async () => {
      const name = await p.evaluate(h => { FLOW.mode = 'single'; FLOW.stage = 'space'; FLOW.hero = h; setHero(h); startCampaign(); return HEROES[h].name; }, h);
      await p.waitForFunction(() => MODE === 'level' && ENTRY.t < 0 && LV.state === 'fight', null, { timeout: 30000, polling: 200 });
      for (let i = 0; i < 3; i++) {
        await caption(`${page} · ${name} · 必杀 ${i + 1}/3`);
        const prog0 = await p.evaluate(() => renderer.info.programs.length);
        const started = await p.evaluate(i => { OV.en = 9999; PL.hp = PL.max; trySlot(i); return busy(); }, i);
        if (!started) throw new Error(`必杀 ${i + 1} 没有放出来`);
        await p.waitForTimeout(400);
        await waitIdle();
        // 防卡顿：放招时现场编译的着色器不能太多（灯光数量一变会一次编译十几个，手机上会卡）
        const compiled = await p.evaluate(p0 => renderer.info.programs.length - p0, prog0);
        if (compiled > 4) throw new Error(`必杀 ${i + 1} 放招时现场编译了 ${compiled} 个着色器，会卡顿`);
      }
      await p.evaluate(() => toMenu());
    });
  }
  await ctx.close();
  if (errors.length) { failed++; console.log(`✗ ${page}: ${errors.length} 个错误`); errors.slice(0, 20).forEach(e => console.log('    ' + e)); }
  else console.log(`✓ ${page}: 全部通过`);
}
await browser.close();
process.exit(failed ? 1 : 0);
