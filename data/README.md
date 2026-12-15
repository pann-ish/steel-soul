# 游戏数据表

这里的每个 `.json` 文件都是一张数据表，原来直接写在 `index.html` 里。
构建时（`npm run build`）会把它们原样填回 `index.html` 的 `__DATA__("文件名")` 位置，玩家玩到的仍是一个完整页面。

改数值、改文字只改这里，不用在 `index.html` 里翻找。

| 文件 | 内容 | 在 index.html 里的名字 |
| --- | --- | --- |
| `chapters.json` | 10 章战役：章节名、场地、Boss、杂兵波次（`waves`：`["敌人类型", 数量]`）、剧情对白、通关文字 | `CHAPTERS` |
| `stages.json` | 关卡场地（太空、熔岩、竞技场…）的外观设定 | `STAGES` |
| `arenas.json` | 10 大战场：关卡选择顺序、每关名字 / 英文名 / 说明、远景布景、场内掩体摆放、补给整备点名字和位置；新关卡（铁壁宇宙防线、星海舰队会战区、黄金沙海遗迹）的完整设定 | `DATA`（在 `src/stages.js` 里） |
| `stage-looks.json` | 每个关卡的光照和大气：反射环境颜色、天光 / 主光 / 轮廓光、曝光、高度雾、远景光束（字段说明写在文件里的 `_说明`） | `LOOKS`（在 `src/render.js` 里） |
| `weapons.json` | 每台机体的射击武器（G 键）：名字、弹数 `max`、每发装填秒数 `reload`、伤害、弹速、弹种 `kind`（光束弹 / 炮弹 / 导弹 / 光针 / 狙击）、一次几发、爆炸范围、颜色 | `W`（在 `src/ammo.js` 里） |
| `enemies.json` | 杂兵类型：名字、体型 `sc`、血量 `hp`、速度 `spd`、伤害 `dmg`、出手前摇 `wind`、攻击间隔 `cd`、碰撞半径 `r` | `ETYPE` |
| `blaze-move-cost.json` | 赤焰魂各招式的能量消耗 | `COST` |
| `ult-price.json` | 极必杀 / 奥义的解锁价格（币） | `ULT_PRICE` |
| `dodge-rating.json` | 闪避反击评价（PERFECT / GREAT…）的颜色、反击伤害、文字 | `RATE` |
| `skins.json` | 涂装列表 | `SKINS` |
| `rarity.json` | 收藏品稀有度：名字、颜色、滤镜 | `RAR` |
| `hero-slots.json` | 每台机体在关卡里用哪 3 个招式 | `SLOTS` |
| `hero-shouts.json` | 每台机体出场喊的话 | `SHOUT` |
| `hero-home-stage.json` | 每台机体的主场场地 | `HERO_STAGE` |
| `hero-thrusters.json` | 每台机体推进喷口的位置：身高 `h`、背包喷口离背的距离 `back`（负数=往后）、左右间距 `w` | `THRUST` |
| `hero-faces.json` | 每台机体的脸型和身型：`type` 脸型（主角 / 独角 / 重装 / 单眼 / 护目镜 / 狼 / 屏幕 / 狙击）、头盔宽高深 `w/h/d`、天线样式 `crest` 和长度角度 `finLen/finAng`、眼睛样式 `eyes`、嘴部 `mouth`、眼睛颜色 `eye`、头大小 `headMul`、肩甲大小 `padMul`、`keep` 保留原头上的哪些配件 | `FACES` |
| `elements.json` / `element-colors.json` | 每台机体的属性，以及属性对应的颜色 | `ELEM` / `ELEMCOL` |
| `entrance-info.json` | 出场动画的说明文字 | `ENT_INFO` |
| `loading-tips.json` | 载入画面的小技巧 | `LOAD_TIPS` |
| `changelog.json` | 反馈面板里「你们说，我们改」的更新记录 | `FB_LOG` |
| `feedback-tags.json` / `feedback-tags-en.json` | 反馈问卷的选项（中文 / 英文） | `FB_TAGS` / `FB_TAGS_EN` |
| `i18n-en.json` | 英文版翻译 | `I18N_EN` |
| `tutorial-en.json` | 新手教学的英文提示 | `TUT_EN` |

## 注意

- JSON 格式比较严格：字符串用双引号，最后一项后面不能有逗号，不能写注释。格式写错时 `npm run build` 会提示是哪个文件。
- 新增数据表：在 `index.html` 写 `const 名字=__DATA__("文件名");`，再在这里放 `文件名.json`。
- 背景音乐和载入海报不在这里，而是独立文件，放在 `assets/music/`（`.m4a`）和 `assets/loading/`（`.jpg`），换文件就能换音乐或海报。
- 每个文件都必须被 `index.html` 用到，否则构建会报错，防止留下没人用的旧文件。
