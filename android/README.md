# 音记 · Android 工程

这是「音记」的 Capacitor 9.2 原生外壳。它把同一个 Web 应用打进安装包，**运行时不需要 Node、Python 或本地服务器**，安装后离线可用。

## 应用信息

| 项目 | 值 |
| --- | --- |
| 应用名 | 音记 |
| 包名 | `com.yinji.echowords` |
| versionName / versionCode | `1.5.0` / `5`（`release/Yinji-1.5.0.apk` 已按此版本打包） |
| minSdk | 26（Android 8.0） |
| compileSdk / targetSdk | 37 / 37（`platforms;android-37.0`） |
| WebView 地址 | Capacitor 内置的 `https://localhost` 本地资源 |
| 签名 | `android/keystore/yinji-release.jks`，别名 `yinji` |

## 目录

- `android/app/src/main/assets/public/`：由 `scripts/build-web.mjs` 复制进来的 Web 构建产物，运行时离线读取。
- `android/app/src/main/res/`：应用图标、启动页和 Android 主题；图标/启动页由 `scripts/make_android_assets.py` 生成。
- `android/app/build.gradle`：版本号、release 签名配置。
- `android/keystore.properties`：签名密码，**不提交**，需要和 keystore 一起备份。
- `android/gradle.properties`：`android.overridePathCheck=true` 允许项目放在带中文的目录下构建。

## 当前构建环境

本次构建使用以下工具（放在项目内被 `.gitignore` 忽略的目录中）：

- Node.js 24（Capacitor 9.2 要求 Node 24+）
- Amazon Corretto JDK 21
- Gradle 9.8.2（项目模板使用 9.8.2）
- Android Gradle Plugin 9.4.1（Capacitor 9.2 生成）
- Android SDK Platform 37.0、Build-Tools 36.0.0、Platform-Tools 37.0.4
- pnpm（`pnpm-workspace.yaml` 设置为 hoisted，避免 pnpm 的嵌套链接问题）

## 重新构建

在项目根目录执行：

```sh
pnpm install
node scripts/build-web.mjs
node node_modules/@capacitor/cli/bin/capacitor sync android
```

然后设置 Android 环境变量，进入 `android/` 执行 Gradle：

```powershell
$env:JAVA_HOME = '<JDK 21 路径>'
$env:ANDROID_HOME = '<Android SDK 路径>'
$env:GRADLE_USER_HOME = '<Gradle 缓存目录，建议放在项目内>'
$env:ANDROID_USER_HOME = '<可写目录>'
android\gradlew.bat assembleRelease
```

如果 Gradle wrapper 下载慢，也可以使用本机解压好的 Gradle 9.8.2：

```powershell
<gradle-9.8.2>\bin\gradle.bat --no-daemon --console=plain assembleRelease
```

release 输出在 `android/app/build/outputs/apk/release/app-release.apk`。可把它复制成 `release/Yinji-<版本号>.apk` 发给别人（当前版本号 1.5.0）。

> Windows 下项目路径含中文时，AGP 默认会拒绝构建；本工程已经在 `android/gradle.properties` 里设置了 `android.overridePathCheck=true`。

## 签名与升级

- `keystore.properties` 和 `android/keystore/yinji-release.jks` 需要一起保存好；以后发布更新必须使用同一份签名，否则用户无法覆盖安装。
- 这两份文件不随 APK 发给用户，也不应该提交到公开仓库。
- 当前 APK 是直接分发的自签名 release 包，可侧载安装；如果未来要上架 Google Play，需要另行准备 AAB、开发者账号和 Play App Signing。
- 修改了 `KEYS` 密码或别名时，记得同步更新 `android/keystore.properties`。

## 当前构建与验证

1.5.0 构建与验证记录（2026-12-20）：

- `scripts/build-web.mjs` + `capacitor sync android` 已同步 Web 资源，**5491 个本地 WAV 发音**全部进入 `android/app/src/main/assets/public/assets/audio/`。
- `android/app/build.gradle` 版本号更新为 1.5.0 / versionCode 5；Web 的 `sw.js` 缓存名更新为 `yinji-v1.5.0`。
- 产物为 `release/Yinji-1.5.0.apk`（137,788,366 字节，约 131.4 MB）和压缩包 `release/Yinji-1.5.0-android.zip`（106,636,216 字节，约 101.7 MB）。
- `apksigner verify`：通过，APK Signature Scheme v2；签名证书 SHA-256 为 `e241697fe75de05d308c6478c68198a7b835dd22542eaa20adddefd945a59a5b`，RSA 4096，与 1.1.0 / 1.2.0 / 1.3.0 / 1.4.0 相同（可覆盖安装）。
- `zipalign -c -v 4`：通过。
- `aapt2 dump badging`：包名 `com.yinji.echowords`，versionCode 5 / versionName 1.5.0，应用名“音记”，minSdk 26，targetSdk 37。
- APK 内确认包含 5491 个 WAV 发音文件及 `assets/public/index.html`、`assets/public/sw.js`。
- APK SHA-256：`aa4806c0d53d55f1b192545cf035c69266765f5d4db3a43e5fdf718c277a88c3`；ZIP SHA-256：`e53a4cc266e264ac916f915dc7854d271ea8c653a901b0d4cc4f784da9d8e7d1`。
- 构建时工作区 `android/` 目录的子进程写入受限，本次改为把 Android 工程和 `node_modules` 复制到 `.tmp/android-build-1.5.0/` 后再执行 Gradle，产物复制回 `release/`，源码与 `gradle.properties` 未改动。
- 当前构建环境没有连接 Android 真机或模拟器，因此没有在设备上做逐项点击测试；安装后如遇到手机 WebView 兼容问题，需要用真机日志继续排查。

1.3.0 构建与验证记录（2026-12-20）：

- 工程内 Web 资源已通过 `scripts/build-web.mjs` + `capacitor sync android` 更新到 1.3.0，`android/app/build.gradle` 的版本号为 1.3.0 / versionCode 4。
- `assembleRelease` 已成功，产物另存为 `release/Yinji-1.3.0.apk`（4,683,226 字节），压缩包 `release/Yinji-1.3.0-android.zip` 与 `release/Yinji-1.3.0-web.zip` 同时提供。
- `apksigner verify`：通过，APK Signature Scheme v2；签名证书 SHA-256 为 `e241697fe75de05d308c6478c68198a7b835dd22542eaa20adddefd945a59a5b`，RSA 4096，与 1.1.0 / 1.2.0 相同（可覆盖安装）。
- `zipalign -c -v 4`：通过。
- `aapt2 dump badging`：包名 `com.yinji.echowords`，versionCode 4 / versionName 1.3.0，应用名“音记”，minSdk 26，targetSdk 37。
- APK 内确认包含 1.3.0 的 `assets/public/index.html`、`yinji/words.js`（48 个词全部为 `method: 'sound'`，0 个 `rootParts`）、`yinji/app.js`（只保留谐音记忆面板，无词根渲染分支）、`sw.js`（`CACHE_NAME = 'yinji-v1.3.0'`）和全部 48 个 WAV 发音文件。
- APK SHA-256：`0faa05ece0a5fb6fc7d526a2ff21b3e7d984eb7e93d77b61f252dd8307b295d0`。
- 构建时本机项目目录权限导致 Java 无法在新路径下创建临时目录，本次通过 `-Dorg.gradle.jvmargs` 将 `java.io.tmpdir` 指向可写目录完成构建；源码与 `gradle.properties` 的默认配置未改动。
- 当前构建环境没有连接 Android 真机或模拟器，因此没有在设备上做逐项点击测试；安装后如遇到手机 WebView 兼容问题，需要用真机日志继续排查。

1.2.0 构建与验证记录（2026-12-19）：

- 工程内 Web 资源已通过 `scripts/build-web.mjs` + `capacitor sync android` 更新到 1.2.0，`android/app/build.gradle` 的版本号为 1.2.0 / versionCode 3。
- `assembleRelease` 已成功，产物另存为 `release/Yinji-1.2.0.apk`（4,892,225 字节），压缩包 `release/Yinji-1.2.0-android.zip` 同时提供。
- `apksigner verify`：通过，APK Signature Scheme v2；签名证书 SHA-256 为 `e241697fe75de05d308c6478c68198a7b835dd22542eaa20adddefd945a59a5b`，RSA 4096，与 1.1.0 相同（可覆盖安装）。
- `zipalign -c -v 4`：通过。
- `aapt2 dump badging`：包名 `com.yinji.echowords`，versionCode 3 / versionName 1.2.0，应用名“音记”，minSdk 26，targetSdk 37。
- APK 内确认包含 1.2.0 的 `assets/public/index.html`、`yinji/app.js`（`VIEW_NAMES = ['home', 'vocabulary', 'settings']`）、`sw.js`（`CACHE_NAME = 'yinji-v1.2.0'`）和全部 48 个 WAV 发音文件。
- 当前构建环境没有连接 Android 真机或模拟器，因此没有在设备上做逐项点击测试；安装后如遇到手机 WebView 兼容问题，需要用真机日志继续排查。

1.1.0 的历史构建记录：

- `assembleDebug` 与 `assembleRelease` 均已成功。
- 当时最终 release APK：`release/Yinji-1.1.0.apk`（4,887,005 字节）。
- `apksigner verify`：通过，APK Signature Scheme v2；签名证书为 `CN=Yinji, OU=Yinji, O=Yinji, L=Shanghai, ST=Shanghai, C=CN`，RSA 4096。
- `zipalign -c -v 4`：通过。
- `aapt dump badging`：包名 `com.yinji.echowords`，versionCode 2 / versionName 1.1.0，应用名“音记”，minSdk 26，targetSdk 37，启动 Activity 为 `com.yinji.echowords.MainActivity`。
- APK 内确认包含 `assets/public/index.html`、`yinji/app.js` 和全部 48 个 WAV 发音文件。
- 当前构建环境没有连接 Android 真机或模拟器，因此没有在设备上做逐项点击测试；安装后如遇到手机 WebView 兼容问题，需要用真机日志继续排查。

## 原生外壳的行为

- App 不注册 Service Worker（静态资源已经在安装包内），因此 `yinji/app.js` 在原生环境中会跳过 `registerServiceWorker()`。
- 屏幕安全区通过 CSS `env(safe-area-inset-*)` 和 Capacitor 内置的 `SystemBars` 配置处理。
- 单词发音仍使用安装包内的 WAV 文件；没有本地文件时才会尝试系统语音。
- 用户的学习记录保存在 WebView 的 `localStorage` 里；卸载或清除应用数据会丢失。
