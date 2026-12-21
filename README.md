# 音记 · ECHO WORDS

> 先让声音替你记住单词。

「音记」是一款谐音联想式背单词应用，同时提供浏览器 PWA 和可离线使用的 Android 安装包。它把 **“先记声音、再看词义”** 放进第一次学习的固定顺序里：每个词都配一句能连到词义的中文谐音口诀，再补一个小画面，把读音、画面和词义系在一起。学完不算完：每 10 个新词一组，学完立刻用四选一趁热巩固；之后到期复习也用四选一，直到真正变熟。

1.4.0 把词库扩到了 **5491 个考研大纲词**：按考研真题高频排序（核心 → 常用 → 学术 → 大纲 → 基础），每个词取考研常见词性与词义；记忆方法谐音优先、词根兜底——谐音 353 个，词根拆解 5138 个。所有词都配了本地 WAV 发音，离线、断网也能听。

1.2.0 把入口理顺了：底部导航是 **首页 / 词汇 / 设置**，首页只有两张卡片——**学习新词** 和 **复习**。每天学多少个新词在设置里调（10 到 200，每 10 个一档）；想要记得更牢，还可以打开拼写，在当天新词全部学完后，按词性和词义把单词拼出来。

![音记首页](docs/screenshots/home-desktop.png)

## 核心特色

### 1. 第一次见面，先记法，再看义

以 `ambition` 为例：

1. 先看到单词和音标 `/æmˈbɪʃn/`，可以点喇叭听读音；
2. 记忆方法区出现 **“俺必胜”**，并解释：喊着“俺必胜”的人，有雄心，也有野心；
3. 点「看词性与词义」之后，词义出现在上方并自动播放本地 WAV 发音，显示 `n. 雄心；野心；抱负` 和例句；谐音口诀则收紧成下方的小模块，不再抢在词义前面；
4. 记住后自动进入下一个词，并把这张卡安排在 1 天后复习。

`ambition → 俺必胜` 是内置的教程示例；词库里的谐音词都沿用这个顺序。词义出现时，读音也一起到；复习时无论答对答错，进入解释界面后也会自动读一遍当前单词。

### 2. 5491 个考研大纲词，谐音优先、词根兜底

- **谐音优先，不硬凑**：读起来能自然拐到词义的就用一句中文口诀，比如 `issue → 一休 → 问题`、`pest → 拍死它 → 害虫`、`bargain → 拜金 → 讨价还价`；找不到自然谐音的词就改用词根拆解，不勉强硬谐音。
- **词根拆解**：`improve = im（加强）+ prove（好）`、`impact = im（向内）+ pact（紧、固定）`；能拆出真实词根 / 词缀的按前缀、词根、后缀分块展示，拆不出来的整体记。
- **考研词义与词性**：每个词条取考研大纲常见词性和词义，配音标、例句和中文翻译。
- **按真题高频排序**：核心词（真题 ≥3 次，或学术 / 高级词且真题 ≥1 次）排最前，其次常用、学术、大纲、基础；同层内按真题次数和综合得分排序。
- 谐音是记忆的拐杖，不是发音标准；每个词仍保留音标、词义、例句和朗读。

### 3. 每 10 个一组，四选一复习，错词回炉

- **刚学完就复习**：10 个新词学完，立刻进入这一组的四选一巩固，不把“刚见过”拖到第二天。
- **选错就回炉**：巩固时选错了意思，这个词不会就此放过——它会排进下一轮的第一组，重新学一遍再考一次；还错就继续往后排，直到这一轮设置的新词全部答对为止。所以一轮 10 个词可能走成 2 轮、3 轮，完成页上写的是最后一轮的真实结果。
- **到期也四选一**：首页先清到期复习；每道题显示英文单词，下面四个选项里一个是正确词义，三个来自其他词条的干扰词义。
- **选项会尽量混得像真的**：干扰项优先从同一组、同一种词性的词里挑；每道题只保留一个正确项，选项互不重复。
- **答对 / 答错都会反馈**：正确项高亮、所选项标红，并展示这个词的口诀和例句；无论对错都会自动朗读当前单词。答对升一级，答错降一级并安排在 10 分钟后再见。

每张卡有 6 个等级，对应间隔：**1 → 2 → 4 → 7 → 15 → 30 天**。等级到 5 之后，词库和首页会显示「已掌握」；如果以后忘了，还会再回来。首页每天先清到期复习，再按每日目标补新词。

### 4. 每日计划与拼写

- **首页两张卡片**：左边「学习新词」写今天还剩几个新词、学到第几个；右边「复习」写今天到期多少张、已经复习几个。有到期的词时，复习卡片会亮起来提醒先复习。
- **每日计划**：在设置的「词汇计划」里选 10、20、30……一直到 200，每 10 个一档，改完立即生效；当天可学的新词不会超过词库剩余数量。
- **拼写设置**：在设置里打开「拼写设置」后，当天的新词全部学完会多一节拼写——只给词性和词义（以及字母个数），由你拼出完整单词；拼错会显示正确拼写并让你再拼一次。中途关掉不影响已经学过的词。
- **连续学习**：当天完成过任意一张卡就算来过，按自然日累计。
- **词库**：5491 个词，支持搜索，按新词 / 学习中 / 已掌握、核心 / 常用 / 学术 / 大纲 / 基础、谐音 / 词根筛选，每页 60 个词「加载更多」。
- **词卡详情**：音标、朗读、记忆线索（谐音口诀或词根拆解）、词性词义、例句和下次复习时间。
- **本地发音**：5491 个词全部配有本地 WAV，点击喇叭、点开词义、或复习作答后都会自动播放；断网、Android 安装包里也照样能听。
- **移动端**：响应式布局，底部导航；学习弹窗、四选一选项和反馈适配窄屏。
- **PWA**：可离线打开，支持安装到桌面 / 主屏幕；本地发音也进离线缓存。
- **隐私**：所有学习记录只存在当前浏览器的 `localStorage`，不会上传。

## 界面预览

| 先记口诀 | 揭示后：词义在前，口诀收紧 |
| --- | --- |
| ![学习第一步：先记口诀](docs/screenshots/study-method.png) | ![学习第二步：看词性词义](docs/screenshots/study-revealed.png) |

| 到期复习：看英文选词义 | 答完后的反馈 |
| --- | --- |
| ![到期复习四选一](docs/screenshots/study-review.png) | ![复习反馈](docs/screenshots/study-review-back.png) |

| 学完 10 个新词后的巩固 | 答错也能看到正确答案 |
| --- | --- |
| ![刚学完的巩固复习](docs/screenshots/study-quiz.png) | ![巩固复习反馈](docs/screenshots/study-quiz-feedback.png) |

| 设置：词汇计划 + 拼写设置 | 拼写：只给词性和词义 |
| --- | --- |
| ![设置页](docs/screenshots/settings-desktop.png) | ![拼写环节](docs/screenshots/study-spelling.png) |

更多截图在 [`docs/screenshots/`](docs/screenshots/)：首页、词库、设置页、拼写正确 / 拼错 / 完成、完成页、手机端等。

## 现在就能打开

**Windows**：双击 [`start.cmd`](start.cmd)。

**macOS / Linux**：

```sh
./start.sh
```

也可以手动启动：

```sh
node scripts/serve.mjs
# 或者
npm run serve
```

然后访问 **http://127.0.0.1:4173/**。`start.cmd` 会优先寻找系统 Node.js，其次寻找 DSH 运行环境里的 Node.js，再退到 Python 静态服务器。

> 请通过本地服务器访问，不要直接双击 `index.html`：ES Modules、Service Worker 和 PWA 安装都需要 `http://` 环境。

在 Chrome / Edge 中满足安装条件时，地址栏会出现安装图标；安装后可以像普通应用一样全屏打开，断网也能继续学。

## Android 安装包

> **版本状态**：Web 端与源码为 **1.6.0**（新增版本管理与自动 / 主动更新）；Android 安装包仍是 **1.5.0**，本次没有重新打包，更新链路已经就位，重新打包即带上新版本号。

可以立刻发给别人的安卓安装包（1.5.0）：

- **安装包**：[`release/Yinji-1.5.0.apk`](release/Yinji-1.5.0.apk)，建议和 [`release/安装说明.md`](release/安装说明.md) 一起发。
- **压缩包**：[`release/Yinji-1.5.0-android.zip`](release/Yinji-1.5.0-android.zip)（约 102 MB），内含 APK 和安装说明，适合聊天软件传输。
- **应用名 / 包名 / 版本**：音记 / `com.yinji.echowords` / 1.5.0（versionCode 5）
- **系统要求**：Android 8.0 及以上。
- **安装方式**：把 APK 发到安卓手机 → 点开 APK → 允许“安装未知应用” → 安装 → 打开「音记」。
- **不需要电脑、Node 或本地服务器**：Web 资源和 **5491 个 WAV 发音**都内置在安装包里，断网也能学习。
- **安装包较大**：APK 约 131 MB，因为内置了全部 5491 个发音文件，请预留约 132 MB 存储空间。
- **隐私**：学习记录保存在手机应用数据里，卸载或清除应用数据会丢失。
- **签名**：当前是自签名 release 包，适合直接分享侧载，不是 Google Play 上架版本。签名密钥在 `android/keystore/`，密码文件在 `android/keystore.properties`；这两份不随 APK 分发，请单独备份。以后发布更新必须使用同一份签名，才能覆盖安装。

构建与工程说明见 [`android/README.md`](android/README.md)。

## 版本管理与更新

版本号只有一个源头：[`package.json`](package.json) 的 `version`。`npm run version:sync` 把它推到 [`version.json`](version.json)、[`yinji/version.js`](yinji/version.js)、[`sw.js`](sw.js) 的 `CACHE_NAME` 和 [`android/app/build.gradle`](android/app/build.gradle) 的 `versionName` / `versionCode`；`npm run version:check` 负责校验有没有漏同步（CI 里跑的就是它）。

```sh
npm run version:show              # 看当前版本、构建号、更新说明条数
npm run version:bump -- minor     # 升版本号，把 CHANGELOG 的 Unreleased 段落搬进新版本小节
npm run version:check             # 只校验，不改文件
npm run release                   # 跑测试 → 同步版本 → 提交 → 打 v* tag → 推送
```

- **自动更新**：打开应用、切回前台、恢复联网、每隔 30 分钟各检查一次线上 `version.json`，发现新版就换掉 Service Worker 的旧缓存并自动刷新页面。同版本号重新构建（`buildId` 变化）也算新包。
- **主动更新**：设置页「版本与更新」卡片显示当前版本、构建号、渠道和上次检查时间，可随时点「检查更新」，也可以关掉自动检查、跳过某个版本。发现新版时页面顶部还会浮出一条提示条，可直接更新、稍后再说或跳过这一版。
- **Android 更新**：应用内读到新版本后给出安装包地址（Release 里固定名为 `Yinji-android.apk`），下载安装即覆盖升级，需与已装版本同一签名。
- **跳过与偏好**：存在 `localStorage` 的 `yinji.update.settings.v1`，只跳过那一版，出现更高版本会重新提示。

版本规则、发版流程、回滚办法见 [`docs/VERSIONING.md`](docs/VERSIONING.md)；仓库初始化、GitHub Pages 与 Release 的配置步骤见 [`docs/GITHUB.md`](docs/GITHUB.md)。

> 本机当前连不上 github.com（`git push` 会超时），推送这一步需要在能访问 GitHub 的网络下完成；配置项用 `node scripts/configure-github.mjs <用户名> yinji-echo-words` 写一次即可。

## 考研词库

当前词库收录 **5491 个考研大纲词**，按考研真题高频排序：核心 1253、常用 1114、学术 399、大纲 1431、基础 1294。记忆方法：**谐音 353 个、词根拆解 5138 个**——谐音优先，找不到自然谐音就用词根 / 词形拆解，拆不出来就整体记。

> 词义、词性取自考研大纲常见义项；例句优先用真题原句，其次补充例句；5491 个词全部配有本地 WAV 发音。正式上线前，建议请英语教师复核释义、例句和每条记忆线索的适切性。

## 项目结构

| 路径 | 作用 |
| --- | --- |
| [`index.html`](index.html) | 页面壳、首页 / 词汇 / 设置三页、学习 / 词卡 / 确认弹窗 |
| [`yinji/words.js`](yinji/words.js) | 5491 个考研词条：音标、词性词义、谐音口诀或词根拆解、例句（由 `scripts/build-vocab.mjs` 生成） |
| [`yinji/engine.js`](yinji/engine.js) | 每日新词目标、10 词分组、四选一生成、错词回炉、间隔复习、拼写会话、连续学习 |
| [`yinji/store.js`](yinji/store.js) | `localStorage` 读写与损坏数据兜底 |
| [`yinji/audio.js`](yinji/audio.js) | 全量本地 WAV 优先 + Web Speech API 兜底的单词朗读 |
| [`yinji/app.js`](yinji/app.js) | 视图渲染、事件处理、学习 / 问答 / 拼写会话状态机 |
| [`yinji/style.css`](yinji/style.css) | 全部视觉与响应式样式 |
| [`assets/audio/`](assets/audio/) | 5491 个单词的本地 WAV 发音（16 kHz / 16-bit / 单声道，已裁剪静音） |
| [`manifest.webmanifest`](manifest.webmanifest) | PWA 名称、图标、主题色与快捷方式 |
| [`sw.js`](sw.js) | Service Worker，在线优先、离线兜底；发音缓存优先，首次播放即进离线缓存 |
| [`version.json`](version.json) | 线上版本清单：版本号、构建号、更新说明、网页与安装包地址（由脚本生成） |
| [`yinji/version.js`](yinji/version.js) | 应用内版本常量（由脚本生成，不要手改） |
| [`yinji/update.js`](yinji/update.js) | 更新检查控制器：读清单、比版本、跳过某版、触发 Service Worker 更新 |
| [`yinji/semver.js`](yinji/semver.js) | 版本号解析、比较、递增与 `versionCode` 换算 |
| [`scripts/sync-version.mjs`](scripts/sync-version.mjs) | 把 `package.json` 的版本号同步到四处，`--check` 只校验 |
| [`scripts/bump-version.mjs`](scripts/bump-version.mjs) | 升版本号并把 `CHANGELOG.md` 的 Unreleased 段落归档 |
| [`scripts/release.mjs`](scripts/release.mjs) | 一条命令发版：测试 → 同步 → 提交 → 打 tag → 推送 |
| [`CHANGELOG.md`](CHANGELOG.md) | 各版本更新说明，Release 正文由它生成 |
| [`release.config.json`](release.config.json) | GitHub 仓库 owner / repo、更新渠道、是否用 Pages |
| [`.github/workflows/`](.github/workflows/) | `release.yml` 发 Release，`pages.yml` 部署网页版 |
| [`scripts/serve.mjs`](scripts/serve.mjs) | 零依赖本地静态服务器 |
| [`scripts/make_audio.ps1`](scripts/make_audio.ps1) | 用 Windows 本机语音引擎重新生成全量 WAV 发音 |
| [`scripts/compact_audio.py`](scripts/compact_audio.py) | 裁剪首尾静音、降采样到 16 kHz，减小发音体积 |
| [`scripts/build-web.mjs`](scripts/build-web.mjs) | 生成供 Capacitor / Android 打包的静态站点 |
| [`scripts/build-vocab.mjs`](scripts/build-vocab.mjs) | 从大纲词表、音标、例句、词根表和记忆线索生成 `yinji/words.js` |
| [`scripts/morphemes.mjs`](scripts/morphemes.mjs) | 词根 / 词缀词表（供词根拆解使用） |
| [`scripts/make_android_assets.py`](scripts/make_android_assets.py) | 生成 Android 启动图标与启动页 |
| [`scripts/browser-check.mjs`](scripts/browser-check.mjs) | Chrome / Edge DevTools 协议验收脚本 |
| [`android/`](android/) | Capacitor Android 工程、签名配置说明与原生资源 |
| [`release/`](release/) | 可直接分享的 APK 与安装说明 |
| [`capacitor.config.json`](capacitor.config.json) | Capacitor 应用 ID、应用名、Web 目录与 SystemBars 配置 |
| [`tests/`](tests/) | 词库、引擎、存储、发音资产的 Node 测试 |
| [`docs/qa-report.json`](docs/qa-report.json) | 最近一次浏览器验收结果 |
| [`legacy/`](legacy/) | 归档的两个旧示例项目，不参与当前启动与测试 |

## 开发与验收

浏览器版运行时不需要安装任何依赖。重新打包 Android 则需要 Node.js 24、JDK 21 和 Android SDK，具体见 [`android/README.md`](android/README.md)。

```sh
# 启动本地预览（打开浏览器）
npm start

# 只启动服务器
npm run serve

# 运行词库、引擎、存储、发音资产测试
npm test

# 版本号相关（本机没有 npm 时用 pnpm run 或直接 node scripts/xxx.mjs）
npm run version:show
npm run version:bump -- patch
npm run version:check

# 重新生成 PWA 图标（需要 Python + Pillow）
npm run icons
```

重新生成单词发音（Windows + 系统英文语音，例如 Microsoft Zira）：

```powershell
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File scripts\make_audio.ps1
```

脚本会按 `yinji/words.js` 里的词条生成原始 WAV，再调用 `compact_audio.py` 裁剪首尾静音、重采样到 16 kHz，最终写入 `assets/audio/<key>.wav`。词条里的大小写、空格等特殊字符会按 `toAudioKey()` 规范化成安全的文件名（例如 `TV → tv`、`according to → according-to`）。

### 重新打包 Android

在项目根目录安装 Capacitor 依赖（`npm install` 或 `pnpm install`），然后：

```sh
node scripts/build-web.mjs
node node_modules/@capacitor/cli/bin/capacitor sync android
```

接着按 [`android/README.md`](android/README.md) 设置 JDK / Android SDK，进入 `android/` 执行：

```powershell
cd android
.\gradlew.bat assembleRelease
```

最终文件在 `android/app/build/outputs/apk/release/app-release.apk`。仓库里的 [`release/Yinji-1.3.0.apk`](release/Yinji-1.3.0.apk) 就是用这套工程打出来的；再次打包时，把产物另存为 `release/Yinji-<版本号>.apk`，并更新 [`release/SHA256SUMS.txt`](release/SHA256SUMS.txt)。

### 浏览器验收

先启动本地服务器，再执行：

```sh
node scripts/browser-check.mjs
```

脚本会：

- 用真实 Chrome / Edge 走一遍“首页两张卡片 → 新词先记口诀 → 自动朗读 → 揭示词义 → 学完 10 个进入四选一巩固 → 故意答错一个词、看它排进下一轮并重考 → 新词完成页 → 设置里把每日目标从 10 调到 200 再调回 10 → 复习到期单词 → 打开拼写、逐个拼完 → 清空记录”的流程；
- 在 1440、1024、768、390、320 宽度下检查横向溢出、学习弹窗是否超出视口、按钮是否可读；
- 用媒体播放探针确认点击朗读、词义出现和答对答错时的自动朗读：所有词都播本地 WAV，文件缺失时才走系统语音合成；
- 把关键页面截图写入 [`docs/screenshots/`](docs/screenshots/)；
- 把每一步的检查结果写入 [`docs/qa-report.json`](docs/qa-report.json)。

当前仓库的最近一次结果：**42 项单元测试（引擎 25 / 词库 8 / 存储 4 / 发音 5）与 381 项浏览器检查全部通过**，记录见 [`docs/qa-report.json`](docs/qa-report.json)。

它使用 Node.js 22+ 自带的 `WebSocket` 和本机 Chrome / Edge，不需要安装 Playwright。可以用环境变量切换地址或浏览器路径：

```sh
BASE_URL=http://127.0.0.1:4187 node scripts/browser-check.mjs
# CHROME_PATH 可指定 chrome.exe / msedge.exe
```

### 添加新词

所有单词都在 [`yinji/words.js`](yinji/words.js) 的 `WORDS` 数组里（由 `scripts/build-vocab.mjs` 从大纲数据生成）。一个词条的基本结构：

```js
{
  id: 'improve',
  word: 'improve',
  phonetic: '/ɪmˈpruːv/',
  tier: 'core',               // core 核心 / frequent 常用 / academic 学术 / general 大纲 / basic 基础
  method: 'root',             // sound 谐音 / root 词根
  hook: 'im（加强） + prove（好）',
  story: 'im（加强）+ prove（好）——把事情往好里推，就是改善、改进。',
  parts: [
    { text: 'im', kind: '前缀', meaning: '加强' },
    { text: 'prove', kind: '词根', meaning: '好' },
  ],
  senses: [{ pos: 'v.', meaning: '改善,改进,增进；好转,进步' }],
  example: { en: '…', zh: '…' },
}
```

约定：

- `method: 'sound'` 的词必须有含中文的谐音口诀 `hook`；`method: 'root'` 的词要么带 `parts`（至少两段），要么 `hook` 写成 `单词（整体记：词义）` 的形式；
- 词库测试会校验 5491 个词、id 与单词不重复、音标 / 词性词义 / 例句完整、谐音口诀长度与中文、词根拆解段数、层级顺序和 `ambition` 示例；
- 数组顺序就是学习顺序：先按层级（核心 → 常用 → 学术 → 大纲 → 基础），同层再按真题次数与综合得分排序；
- 发音测试要求 `assets/audio/` 里的 WAV 与词库音频键一一对应、每个词都有本地发音，并且 `sw.js` 对 `.wav` 走缓存优先；全量发音用 `make_audio.ps1` 生成，不需要手工补 `sw.js`。

每学完 10 个新词会生成一组四选一，所以新词数量超过 10 时会自动按 10 个一组切分；干扰项会优先取同一组里的其他词义。

## 设计取舍与已知边界

- **谐音不是发音标准**：它是进入记忆的第一根钩子，所以每个词都保留音标，可以随时听朗读；学习弹窗底部也有这条提醒。
- **谐音与词根线索都只是记忆钩子**：谐音词经过一轮复核，只保留能自然拐到词义的口诀，牵强的改用词根拆解；词根拆解来自词根 / 词缀表，部分拆解偏“形似”，只作记忆参考。
- **只在浏览器本机保存**：没有账号系统、云同步和后端；清除站点数据会清掉进度。
- **朗读用合成语音**：全部 5491 个词的发音由 Windows SAPI 的 Microsoft Zira 语音生成，裁剪静音并降到 16 kHz，追求稳定可播而不是真人音质；万一文件缺失才回退到浏览器 / 系统的 Web Speech 语音。正式上线前可以替换成真人录音或更自然的语音合成。
- **词库是考研大纲词表**：按考研真题高频排序，词义取考研常见义项，不等于权威词典的完整释义；每日目标最高可设 200，当天可学新词不超过词库剩余数量。
- **Android 是侧载安装包**：当前 APK 使用项目自己的 release 签名，可通过“允许安装未知应用”安装，不是 Google Play 上架版本；构建环境没有连接真机，已完成的验证是 release 构建、签名、对齐、清单和 APK 内容检查。
- **四选一干扰项来自其他词条**：不会使用同义替换词库，干扰项偏“其他词义的混淆”；这能保证每个选项都有真实词条依据，但不等于考试里的近义词辨析题。
- **图标生成依赖 Python / Pillow**：只影响重新生成图标，不影响运行应用；生成发音的 PowerShell 脚本只支持 Windows，压缩脚本需要 Python 3 标准库 `audioop`。

## 后续可以往哪里走

- 继续校对词义、例句与记忆线索，按主题分册或支持自定义词单；
- 给谐音线索加“候选生成 + 人工 / 教师复核”，避免为了谐音牺牲准确性；
- 录音跟读与发音对比，帮助从“口诀音”回到标准读音；
- 更细的 FSRS / SM-2 复习调度、学习统计与易错词回顾；
- 可选账号与多端同步，同时保留“仅本机使用”的隐私模式。

---

> 原有《折月》和《四季庭院》示例已分别归档到 `legacy/folded-moon/` 与 `legacy/season-garden/`，当前根目录的启动、测试与文档都只面向「音记」。
