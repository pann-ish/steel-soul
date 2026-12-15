# 钢魂烈斗 开发说明

- 游戏代码在 `index.html`（three.js r128，从 CDN 加载），数据表在 `data/*.json`（关卡、章节、敌人、皮肤、翻译、音乐等，说明见 `data/README.md`）。
  `index.html` 里用 `__DATA__("文件名")` 占位，构建时填回去，所以 **`index.html` 不能直接打开玩**，要先 `npm run build` 再打开 `_site/index.html`。
- 背景音乐 `assets/music/*.m4a`（文件名=曲目名，`title` 是封面/选人曲）和载入海报 `assets/loading/*.jpg` 是独立文件，游戏用到时才下载；`sw.js` 的离线缓存清单由构建自动填写。
- 改数值、文字优先改 `data/`；数据表里不能放函数（含函数的表仍留在 `index.html`）。
- 新写的大块代码放 `src/*.js`，在 `index.html` 里用 `/*__SRC__("文件名")*/` 占位，构建时填回去（先填代码再填数据，所以 `src/` 里也能用 `__DATA__`）。
  `src/render.js`：渲染光影（高度雾、装甲刻线材质、反射环境、关卡光照、远景光束），关卡光照数值在 `data/stage-looks.json`。
  `src/mechs.js`：机体外装甲（胸甲、肩甲、背部、膝甲、比例、新头饰），每台的设定在文件里的 `STYLE` 表。
  `src/stages.js`：10 大战场的远景布景、场内掩体（会挡人挡镜头）、补给整备点；名字、掩体摆放、补给点位置在 `data/arenas.json`。
  `src/vfx.js`：战斗特效（拉丝火花、硝烟、枪口闪光、冲击波球壳、地面焦痕、受伤红屏、冲刺音爆环、落地扬尘、觉醒光柱、低血量冒烟），用对象池，手机减量。
  `src/ammo.js`：射击武器 + 残弹（G 键 / 手机「射击」），自动装填，补给点补满，子弹会被掩体挡住；武器数值在 `data/weapons.json`。
  `src/hud.js`：关卡里的全息 HUD（血条、能量、推进、觉醒、残弹表、锁定准星、画面外敌人箭头、雷达）。
- **不要创建或修改 `all.html`**：全解锁版由 `tools/build.mjs` 从 `index.html` 自动生成（只改 manifest、标题和 `UNLOCK_ALL`）。
  如果改了 index.html 里这三行，要同步修改 `tools/build.mjs` 里的 `ALL_EDITS`。
- **版本号只写在 `package.json` 的 `version`**。`sw.js` 的 `VERSION` 由构建自动填写，不要手改。发新版本时改 `package.json` 的 version，并更新 README 的版本徽章。
- 构建：`npm run build` → 输出到 `_site/`（这就是上线的内容）。
- 测试：`npm install` 后 `npm test`（先构建，再打开游戏跑教学战 + 9 台机体各 3 个必杀；任何报错即失败）。
  `npm run test:quick` 只测能打开和教学战，约 1 分钟。
- 上线：推送到 `main` 后 GitHub Actions 自动构建 + 测试，测试通过才部署到 GitHub Pages。
