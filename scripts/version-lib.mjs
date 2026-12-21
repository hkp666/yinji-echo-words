/**
 * 版本信息的唯一出口。
 *
 * 设计约定：
 * 1. `package.json` 的 `version` 是唯一事实来源，其它地方（sw.js 的缓存名、
 *    yinji/version.js、version.json、Android 的 versionName / versionCode）都由
 *    `node scripts/sync-version.mjs` 从它推导，不再手工改。
 * 2. `version.json` 是给已安装的客户端看的「最新版本说明书」，浏览器版和 Android 版
 *    都读它来决定要不要提示更新。
 * 3. 发布配置（GitHub 仓库、渠道）放在 release.config.json，脚本据此拼下载地址。
 */

import { createHash } from 'node:crypto';
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import { normalizeVersion, toVersionCode, formatBuildStamp } from '../yinji/semver.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PATHS = {
  packageJson: path.join(ROOT, 'package.json'),
  releaseConfig: path.join(ROOT, 'release.config.json'),
  changelog: path.join(ROOT, 'CHANGELOG.md'),
  manifest: path.join(ROOT, 'version.json'),
  clientVersion: path.join(ROOT, 'yinji', 'version.js'),
  serviceWorker: path.join(ROOT, 'sw.js'),
  gradle: path.join(ROOT, 'android', 'app', 'build.gradle'),
  releaseDir: path.join(ROOT, 'release'),
};

export const DEFAULT_RELEASE_CONFIG = {
  github: { owner: '', repo: 'yinji-echo-words' },
  channel: 'stable',
  pages: true,
};

export async function readJson(file, fallback = null) {
  if (!existsSync(file)) return fallback;
  const text = await readFile(file, 'utf8');
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`无法解析 JSON：${path.relative(ROOT, file)}（${error.message}）`);
  }
}

export async function writeJson(file, value) {
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

export async function readReleaseConfig() {
  const saved = await readJson(PATHS.releaseConfig, null);
  return {
    ...DEFAULT_RELEASE_CONFIG,
    ...(saved || {}),
    github: { ...DEFAULT_RELEASE_CONFIG.github, ...((saved && saved.github) || {}) },
  };
}

export async function readPackage() {
  return readJson(PATHS.packageJson);
}

/* ---------- CHANGELOG ---------- */

/** 把 "**粗体**"、反引号、链接等 Markdown 标记去掉，只留给人看的一行文字。 */
export function stripInlineMarkdown(text) {
  return String(text)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*]+)\*/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 取出 CHANGELOG 里某个版本的条目：
 *   ## [1.6.0] - 2026-12-21
 *   ### 新增
 *   - 一条说明
 * 返回 { version, date, groups: [{ title, items }], items: [纯文本...] }
 */
export function parseChangelogSection(text, version) {
  const target = normalizeVersion(version);
  const lines = String(text).split(/\r?\n/);
  const startIndex = lines.findIndex((line) => {
    const match = /^##\s+\[?v?([0-9][^\]]*?)\]?(?:\s|$)/.exec(line);
    return match && normalizeVersion(match[1].split(' - ')[0].trim()) === target;
  });
  if (startIndex === -1) return { version: target, date: '', groups: [], items: [] };

  const heading = lines[startIndex];
  const dateMatch = /(\d{4}-\d{2}-\d{2})/.exec(heading);
  const groups = [];
  let current = null;

  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index];
    if (/^##\s+/.test(line)) break;

    const groupMatch = /^###\s+(.+)$/.exec(line);
    if (groupMatch) {
      current = { title: stripInlineMarkdown(groupMatch[1]), items: [] };
      groups.push(current);
      continue;
    }

    const itemMatch = /^\s*[-*]\s+(.+)$/.exec(line);
    if (itemMatch) {
      const item = stripInlineMarkdown(itemMatch[1]);
      if (!item) continue;
      if (!current) {
        current = { title: '', items: [] };
        groups.push(current);
      }
      current.items.push(item);
    }
  }

  return {
    version: target,
    date: dateMatch ? dateMatch[1] : '',
    groups,
    items: groups.flatMap((group) => group.items),
  };
}

/* ---------- Android 产物 ---------- */

function versionFromApkName(name) {
  const match = /^Yinji-(\d+\.\d+\.\d+)\.apk$/i.exec(name);
  return match ? match[1] : '';
}

async function sha256File(file) {
  const hash = createHash('sha256');
  const { createReadStream } = await import('node:fs');
  await new Promise((resolve, reject) => {
    const stream = createReadStream(file);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('error', reject);
    stream.on('end', resolve);
  });
  return hash.digest('hex');
}

/** 找出 release/ 里最新（版本号最大）的 APK，作为「可下载的 Android 安装包」。 */
export async function findLatestApk() {
  if (!existsSync(PATHS.releaseDir)) return null;
  const entries = await readdir(PATHS.releaseDir, { withFileTypes: true });
  const apks = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const version = versionFromApkName(entry.name);
    if (!version) continue;
    const file = path.join(PATHS.releaseDir, entry.name);
    const info = await stat(file);
    apks.push({ file, name: entry.name, version, bytes: info.size, mtime: info.mtimeMs });
  }
  if (!apks.length) return null;
  apks.sort((a, b) => {
    const byVersion = toVersionCode(a.version) - toVersionCode(b.version);
    return byVersion !== 0 ? byVersion : a.mtime - b.mtime;
  });
  return apks[apks.length - 1];
}

function githubReleaseUrl(config, version, asset) {
  const { owner, repo } = config.github;
  if (!owner || !repo) return '';
  return `https://github.com/${owner}/${repo}/releases/download/v${version}/${asset}`;
}

/**
 * 固定名的资产地址：`releases/latest/download/<名字>`。
 * 每次发版都上传同一名字的安装包（Yinji-android.apk），客户端就不必跟着版本号改地址。
 */
function githubLatestAssetUrl(config, asset) {
  const { owner, repo } = config.github;
  if (!owner || !repo) return '';
  return `https://github.com/${owner}/${repo}/releases/latest/download/${asset}`;
}

function repoUrl(config) {
  const { owner, repo } = config.github;
  return owner && repo ? `https://github.com/${owner}/${repo}` : '';
}

/* ---------- 生成 version.json ---------- */

export async function buildManifest({ buildId, notes } = {}) {
  const pkg = await readPackage();
  const config = await readReleaseConfig();
  const version = normalizeVersion(pkg.version);
  const versionCode = toVersionCode(version);
  const stamp = formatBuildStamp();
  const changelogText = existsSync(PATHS.changelog) ? await readFile(PATHS.changelog, 'utf8') : '';
  const section = parseChangelogSection(changelogText, version);
  const apk = await findLatestApk();
  const repoBase = repoUrl(config);

  const manifest = {
    schema: 1,
    name: pkg.appName || '音记',
    appId: 'com.yinji.echowords',
    version,
    versionCode,
    buildId: buildId || process.env.BUILD_ID || stamp,
    channel: config.channel || 'stable',
    releasedAt: process.env.RELEASED_AT || new Date().toISOString(),
    releasedOn: section.date || new Date().toISOString().slice(0, 10),
    notes: notes?.length ? notes : section.items,
    web: {
      url: config.pages && repoBase ? `https://${config.github.owner}.github.io/${config.github.repo}/` : '',
      zip: githubReleaseUrl(config, version, `Yinji-${version}-web.zip`),
    },
    android: null,
    repo: {
      owner: config.github.owner,
      name: config.github.repo,
      url: repoBase,
      releases: repoBase ? `${repoBase}/releases` : '',
    },
  };

  if (apk) {
    manifest.android = {
      version: apk.version,
      versionCode: toVersionCode(apk.version),
      file: 'Yinji-android.apk',
      bytes: apk.bytes,
      sha256: await sha256File(apk.file),
      url: githubReleaseUrl(config, apk.version, 'Yinji-android.apk') || `./release/${apk.name}`,
      latestUrl: githubLatestAssetUrl(config, 'Yinji-android.apk') || `./release/${apk.name}`,
    };
  }

  return manifest;
}

/* ---------- 写入各处的版本号 ---------- */

export function renderClientVersion(manifest) {
  return `/* 由 scripts/sync-version.mjs 自动生成，请勿手工修改。
 * 版本号来自 package.json，改版本请用 npm run version:bump。
 */
export const APP_NAME = ${JSON.stringify(manifest.name)};
export const APP_VERSION = ${JSON.stringify(manifest.version)};
export const APP_VERSION_CODE = ${manifest.versionCode};
export const APP_BUILD_ID = ${JSON.stringify(manifest.buildId)};
export const APP_RELEASED_ON = ${JSON.stringify(manifest.releasedOn)};
export const APP_CHANNEL = ${JSON.stringify(manifest.channel)};
export const APP_APP_ID = ${JSON.stringify(manifest.appId)};
export const APP_REPO_URL = ${JSON.stringify(manifest.repo.url)};
export const APP_APK_URL = ${JSON.stringify(manifest.android?.latestUrl || manifest.android?.url || '')};
export const APP_UPDATE_URL = ${JSON.stringify(manifest.web.url ? `${manifest.web.url}version.json` : '')};
`;
}

/** sw.js 里缓存名跟着版本 + 构建号走：每次发版换一份新缓存，旧缓存自动清掉。 */
export function patchServiceWorkerCache(source, manifest) {
  const cacheName = `yinji-v${manifest.version}-${manifest.buildId}`;
  if (!/^const CACHE_NAME = .*;$/m.test(source)) {
    throw new Error('sw.js 里找不到 CACHE_NAME，无法写入版本号');
  }
  return source.replace(/^const CACHE_NAME = .*;$/m, `const CACHE_NAME = ${JSON.stringify(cacheName)};`);
}

export function patchGradleVersion(source, manifest) {
  let next = source;
  if (!/^\s*versionCode \d+$/m.test(next) || !/^\s*versionName "[^"]*"$/m.test(next)) {
    throw new Error('android/app/build.gradle 里找不到 versionCode / versionName，无法写入版本号');
  }
  next = next.replace(/^(\s*)versionCode \d+$/m, `$1versionCode ${manifest.versionCode}`);
  next = next.replace(/^(\s*)versionName "[^"]*"$/m, `$1versionName "${manifest.version}"`);
  return next;
}

/** 写出 version.json、yinji/version.js，并同步 sw.js 与 build.gradle。返回一份改动清单。 */
export async function syncVersionArtifacts({ buildId, notes, dryRun = false } = {}) {
  const manifest = await buildManifest({ buildId, notes });
  const touched = [];

  const swSource = await readFile(PATHS.serviceWorker, 'utf8');
  const swNext = patchServiceWorkerCache(swSource, manifest);
  const gradleSource = existsSync(PATHS.gradle) ? await readFile(PATHS.gradle, 'utf8') : '';
  const gradleNext = gradleSource ? patchGradleVersion(gradleSource, manifest) : '';

  if (!dryRun) {
    await writeJson(PATHS.manifest, manifest);
    touched.push('version.json');
    await writeFile(PATHS.clientVersion, renderClientVersion(manifest), 'utf8');
    touched.push('yinji/version.js');
    if (swNext !== swSource) {
      await writeFile(PATHS.serviceWorker, swNext, 'utf8');
      touched.push('sw.js');
    }
    if (gradleNext && gradleNext !== gradleSource) {
      await writeFile(PATHS.gradle, gradleNext, 'utf8');
      touched.push('android/app/build.gradle');
    }
  }

  return { manifest, touched };
}
