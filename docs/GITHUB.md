# 发布到 GitHub

这个仓库用 GitHub 做三件事：存代码、发 Release（装包与更新说明）、用 GitHub Pages 托管网页版（自动更新的线上地址就是它）。

## 0. 前置条件

- **git**：本机已装在 `%LOCALAPPDATA%\Programs\MinGit\cmd`，并且写进了用户 PATH。**已经开着的终端读不到新 PATH，请新开一个窗口**，然后确认 `git --version` 有输出。
- **npm**：本机 PATH 上没有 npm，改用 `pnpm run <脚本名>`，或者直接 `node scripts/xxx.mjs`。两者等价，下文两种写法都给了。
- **GitHub 账号与网络**：推送需要能访问 github.com。若本机连不上（公司网络、DNS 污染等），推送这一步请在能上网的机器上做，或先配好代理：`git config --global http.proxy http://127.0.0.1:端口`。

## 1. 填上你的仓库地址

```bash
node scripts/configure-github.mjs <你的GitHub用户名> yinji-echo-words
```

它会把 owner/repo 写进 `release.config.json`，并重新生成 `version.json` 和 `yinji/version.js` 里的下载地址、更新检查地址。之后查看配置：`node scripts/configure-github.mjs --show`。

不想用 Pages 托管网页版：加 `--no-pages`。

## 2. 第一次提交

```bash
git init -b main
git config user.name "你的名字"
git config user.email "你的邮箱"
git add -A
git commit -m "chore: 初始化版本管理与自动更新"
```

提交前建议确认大文件没被跟踪（安装包 131MB、超过 GitHub 单文件 100MB 上限，已在 `.gitignore` 里排除）：

```bash
git ls-files -s | wc -l                 # 跟踪了多少个文件
git ls-files release                    # 应该是空的：安装包不进 git
git count-objects -vH                    # 仓库体积
```

## 3. 在 GitHub 上建仓库

网页右上角 **+ → New repository**：

- Repository name：`yinji-echo-words`（要和 `release.config.json` 里的一致）
- 可见性按需选择（Pages 在私有库上需要付费方案）
- **不要**勾选 "Add a README" / ".gitignore" / "license"，避免和本地首次提交冲突

然后回到本地推送：

```bash
git remote add origin https://github.com/<你的用户名>/yinji-echo-words.git
git push -u origin main
```

推送时会要账号密码：**密码位置填 Personal Access Token**（GitHub 已不支持密码推送）。生成方式：头像 → Settings → Developer settings → Personal access tokens → Tokens (classic) → Generate new token，勾 `repo` 权限。填一次后 Windows 凭据管理器会记住，之后 `npm run release` 不用再输。

## 4. 打开网页版托管（GitHub Pages）

仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。

之后每次往 `main` 推送，`.github/workflows/pages.yml` 会自动构建 `dist/web` 并发布到：

```
https://<你的用户名>.github.io/yinji-echo-words/
```

首次部署大约 1～2 分钟。这个地址也是客户端自动更新读取 `version.json` 的地方，所以 Pages 必须开着，自动更新才能工作。

## 5. 发一个版本

```bash
pnpm run version:bump -- minor    # 或 node scripts/bump-version.mjs minor
pnpm test
pnpm run release                  # 跑测试、同步版本、提交、打 tag、推送
```

推送 `v1.6.0` 这样的 tag 会触发 `.github/workflows/release.yml`：

1. 校验 tag 与 `package.json` 版本一致
2. `scripts/sync-version.mjs --check` 校验四处版本号同步
3. 跑单元测试
4. 构建 `dist/web`，打成 `Yinji-<版本>-web.zip`
5. 用 `CHANGELOG.md` 当前版本小节生成 Release 正文，建 Release 并附上 zip

**安装包（APK）不在 CI 里构建**——签名材料不入库。本地构建好后手动上传：

- 把构建好的 APK 放到 `release/Yinji-<版本>.apk`（例如 `release/Yinji-1.6.0.apk`），然后上传到 Release 页面 → 对应 tag → **Edit** → 拖入 APK → **把文件名改成 `Yinji-android.apk`**
- 上传后重新生成线上清单，让 `version.json` 带上这个 APK 的版本、大小和 SHA-256。**保留当前构建号**，否则同一版本会被当成新构建再提示一次更新：

  ```bash
  RELEASED_AT=<version.json 里的 releasedAt> node scripts/sync-version.mjs --build-id <version.json 里的 buildId>
  git add version.json yinji/version.js sw.js
  git commit -m "chore: 更新 Android 安装包信息"
  git push origin main
  ```

- 客户端读的是固定地址 `https://github.com/<owner>/<repo>/releases/latest/download/Yinji-android.apk`，所以文件名必须一致，不用跟版本号。**同时确认这个版本是 GitHub 的 Latest release**（Release 页面或 API 的 `make_latest=true`），否则 `releases/latest/...` 可能仍指向旧版本。

## 6. 权限与常见问题

| 症状 | 原因 | 处理 |
| --- | --- | --- |
| `git: command not found` | 当前终端用的是旧 PATH | 新开终端，或 `set PATH=%LOCALAPPDATA%\Programs\MinGit\cmd;%PATH%` |
| `push` 报 `Authentication failed` | 密码位置填了账号密码 | 改用 Personal Access Token |
| `push` 报连接超时 | 本机访问不了 github.com | 换网络 / 配 `http.proxy` / 用镜像 |
| `remote: error: File ... is 131.00 MB; this exceeds GitHub's file size limit of 100.00 MB` | 安装包被 `git add` 进去了 | `git rm --cached release/*.apk`，确认 `.gitignore` 生效后重新提交 |
| Actions 报 `Resource not accessible by integration` | 工作流缺少写权限 | 仓库 Settings → Actions → General → Workflow permissions 选 "Read and write permissions" |
| Pages 404 | Source 没选 GitHub Actions，或还没跑过一次页面工作流 | 按第 4 步设置，或 Actions 里手动 Run workflow |
| Release 里没有 zip | tag 与 `package.json` 版本不一致，工作流在第一步就退出了 | 用 `npm run release` 发版，别手工打 tag |

## 7. 之后每次发版

只需要三步：改代码 → 在 `CHANGELOG.md` 的 `## [Unreleased]` 写上这次改了什么 → `pnpm run release`。网页版会在几分钟内自动更新到新版本，Android 用户在应用内点「立即更新」拿新包。
