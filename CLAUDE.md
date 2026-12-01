# 钢魂烈斗 开发说明

- 游戏就是 `index.html` 一个文件（three.js r128，从 CDN 加载）。改游戏只改 `index.html`。
- **不要创建或修改 `all.html`**：全解锁版由 `tools/build.mjs` 从 `index.html` 自动生成（只改 manifest、标题和 `UNLOCK_ALL`）。
  如果改了 index.html 里这三行，要同步修改 `tools/build.mjs` 里的 `ALL_EDITS`。
- **版本号只写在 `package.json` 的 `version`**。`sw.js` 的 `VERSION` 由构建自动填写，不要手改。发新版本时改 `package.json` 的 version，并更新 README 的版本徽章。
- 构建：`npm run build` → 输出到 `_site/`（这就是上线的内容）。
- 测试：`npm install` 后 `npm test`（先构建，再打开游戏跑教学战 + 8 台机体各 3 个必杀；任何报错即失败）。
  `npm run test:quick` 只测能打开和教学战，约 1 分钟。
- 上线：推送到 `main` 后 GitHub Actions 自动构建 + 测试，测试通过才部署到 GitHub Pages。
