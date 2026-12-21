# 版本管理与更新

音记的版本号只有一个源头：`package.json` 里的 `version`。其余所有出现版本号的地方都由脚本从它生成，不要手改。

## 版本号规则

遵循语义化版本 `主.次.修订`：

| 变化 | 用哪一级 | 例子 |
| --- | --- | --- |
| 修 bug、调文案、换样式 | `patch` | 1.6.0 → 1.6.1 |
| 新增功能（词汇、设置项、页面） | `minor` | 1.6.0 → 1.7.0 |
| 不兼容的改动（存储结构、导入格式） | `major` | 1.6.0 → 2.0.0 |

- `versionCode`（Android 用）由版本号算出：`主 × 10000 + 次 × 100 + 修订`，所以 1.6.0 → 10600。次版本和修订号不要超过 99。
- 构建号 `buildId` 是发版那一刻的 UTC 时间戳（如 `20261221T044745Z`）。**同一版本号重新构建时靠它区分**：版本号没变、构建号变了，客户端也会认为是新包。
- 更新渠道 `channel` 目前只有 `stable`，写在 `release.config.json`。

## 版本号都同步到哪些文件

`npm run version:sync`（等于 `node scripts/sync-version.mjs`）会一次性写这些地方：

| 文件 | 写入内容 |
| --- | --- |
| `version.json` | 线上清单：`version`、`versionCode`、`buildId`、`releasedOn`、`notes`、网页与安装包地址 |
| `yinji/version.js` | 应用内常量：`APP_VERSION`、`APP_BUILD_ID`、`APP_CHANNEL`、`APP_REPO_URL`、`APP_APK_URL` |
| `sw.js` | `CACHE_NAME = "yinji-v<版本>-<构建号>"`，缓存名一变，Service Worker 就会换掉旧缓存 |
| `android/app/build.gradle` | `versionName`、`versionCode` |

`npm run version:check` 只校验不改文件：它检查上面四处是否都和 `package.json` 一致，不一致就列出问题并以非零码退出。CI 里跑的就是它。

`npm run version:show` 打印当前版本、构建号、更新说明条数和安装包信息。

## 发一次版

```bash
# 1. 写更新说明（可选，会追加到 CHANGELOG 的新版本小节）
#    直接把改动写进 CHANGELOG.md 的 ## [Unreleased] 小节也可以
# 2. 升版本号：把 Unreleased 段落搬进新版本小节，并同步四处文件
npm run version:bump -- minor
# 3. 跑测试
npm test
# 4. 提交、打 tag、推送（tag 推送会触发 GitHub 自动发布）
npm run release
```

`npm run release` 只做五件事：跑测试 → 同步版本 → `git commit` → 打 `v<版本>` tag → `git push --follow-tags`。它不会替你写更新说明，也不会改代码。

### Android 安装包

`npm run release` 之后，Android 用户要拿到新版还需要手动补一步：

1. 本地构建 APK，把产物放到 `release/Yinji-<版本>.apk`（例如 `release/Yinji-1.6.0.apk`）。
2. 把 APK 上传到该版本对应的 GitHub Release，文件名用固定的 `Yinji-android.apk`（客户端下载地址不跟版本号变化）。
3. 重新同步清单并推送，让线上 `version.json` 指向新包。保留当前构建号，避免同一版本被重复提示更新：

   ```bash
   RELEASED_AT=<原 releasedAt> node scripts/sync-version.mjs --build-id <原 buildId>
   git add version.json yinji/version.js sw.js
   git commit -m "chore: 更新 Android 安装包信息"
   git push origin main
   ```

4. 确认该 Release 是 GitHub 的 Latest release（`make_latest=true`），这样 `releases/latest/download/Yinji-android.apk` 才指向新包。

想先看要发生什么：`npm run release -- --dry-run`；只想提交打 tag 不想推：`npm run release -- --no-push`。

## 客户端怎么知道自己旧了

打开应用、切回前台、恢复联网、以及每隔 30 分钟，各检查一次线上的 `version.json`（请求会带时间戳参数并禁用缓存，避免拿到 CDN 旧副本）。判断顺序：

1. 线上 `version` 比自己高 → 有新版本。
2. `version` 相同但 `buildId` 不同 → 同版本重新构建，也算新包。
3. 都被跳过（`skippedVersion`）→ 不再打扰，直到出现更高的版本号。

**网页版**的更新是换 Service Worker：点「立即更新」→ 让新的 SW 跳过等待并接管 → 自动刷新一次页面，之后加载的都是新缓存的文件。

**Android 版**不能静默装包，应用内会显示新版本号和安装包地址（`Yinji-android.apk`，固定地址，不用跟着版本号改），点「立即更新」用系统浏览器/下载器打开。覆盖安装要求签名一致，否则系统会拒绝。

## 提醒与偏好

- 发现新版时，页面顶部浮出提示条：`立即更新` / `稍后` / `跳过这一版`。
- 设置页「版本与更新」卡片显示当前版本、构建号、渠道、上次检查时间，可手动「检查更新」，也可以关掉「自动检查更新」。开关状态存在 `localStorage` 的 `yinji.update.settings.v1` 里。
- 关掉自动检查不影响手动检查；「跳过」只跳过那一个版本号。

## 回滚

发错了就往前再发一个版本，不要删 tag：

```bash
git revert <出问题的提交>      # 或直接改回代码
npm run version:bump -- patch  # 版本号必须比线上高
npm run release
```

网页版回到旧缓存需要清站点数据，所以更省事的做法是：有问题就发新版本盖过去。

## 常见故障

| 症状 | 原因 | 处理 |
| --- | --- | --- |
| `版本号不同步：...` | 改了 `package.json` 没跑同步 | `npm run version:sync` |
| 网页版一直提示更新 | 缓存名没变，SW 认为内容一样 | 确认 `sw.js` 的 `CACHE_NAME` 带上了新构建号 |
| 网页版提示更新但内容没变 | 浏览器还在用旧 SW 控制页面 | 关掉所有该站标签页再打开；或站点设置里清缓存 |
| Android 提示下载失败 | Release 里没有 `Yinji-android.apk` | 本地上传安装包并改名为该名字 |
| Android 装不上 | 签名和已装版本不一致 | 卸载旧版再装，或统一签名后重新打包 |
| 检查更新报网络错误 | 设备连不上 GitHub Pages | 提示条会写明原因，可点「检查更新」重试 |
