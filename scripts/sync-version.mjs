/**
 * 把 package.json 的版本号同步到所有需要版本号的地方。
 *
 *   node scripts/sync-version.mjs                # 写入 version.json / yinji/version.js / sw.js / build.gradle
 *   node scripts/sync-version.mjs --check        # 只校验，不写文件（CI 与发版前用）
 *   BUILD_ID=20261221T050000Z node scripts/sync-version.mjs
 *
 * 改了版本号却忘了跑这个，sw.js 的缓存名就不会变，用户装到的还是旧缓存；
 * 所以 npm run release 会先跑一遍。
 */

import { readFile } from 'node:fs/promises';
import process from 'node:process';

import {
  PATHS,
  readPackage,
  syncVersionArtifacts,
  renderClientVersion,
  patchServiceWorkerCache,
  buildManifest,
} from './version-lib.mjs';
import { normalizeVersion } from '../yinji/semver.js';

function parseArgs(argv) {
  const args = { check: false, buildId: '', notes: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--check') args.check = true;
    else if (arg === '--build-id') {
      args.buildId = argv[index + 1] || '';
      index += 1;
    } else if (arg.startsWith('--build-id=')) args.buildId = arg.slice('--build-id='.length);
    else if (arg === '--notes') {
      args.notes = (argv[index + 1] || '').split('|').map((note) => note.trim()).filter(Boolean);
      index += 1;
    } else if (arg.startsWith('--notes=')) {
      args.notes = arg.slice('--notes='.length).split('|').map((note) => note.trim()).filter(Boolean);
    }
  }
  return args;
}

async function checkOnly() {
  const pkg = await readPackage();
  const version = normalizeVersion(pkg.version);
  const problems = [];

  const manifestText = await readFile(PATHS.manifest, 'utf8').catch(() => '');
  if (!manifestText) problems.push('version.json 不存在，请运行 npm run version:sync');
  else {
    const manifest = JSON.parse(manifestText);
    if (manifest.version !== version) {
      problems.push(`version.json 里是 ${manifest.version}，package.json 里是 ${version}`);
    }
  }

  const clientText = await readFile(PATHS.clientVersion, 'utf8').catch(() => '');
  if (!clientText.includes(`APP_VERSION = ${JSON.stringify(version)}`)) {
    problems.push(`yinji/version.js 里的 APP_VERSION 不是 ${version}`);
  }

  const swText = await readFile(PATHS.serviceWorker, 'utf8');
  if (!new RegExp(`^const CACHE_NAME = "yinji-v${version.replace(/\./g, '\\.')}-`, 'm').test(swText)) {
    problems.push(`sw.js 的 CACHE_NAME 不是以 yinji-v${version} 开头`);
  }

  const gradleText = await readFile(PATHS.gradle, 'utf8').catch(() => '');
  if (gradleText && !new RegExp(`versionName "${version.replace(/\./g, '\\.')}"`).test(gradleText)) {
    problems.push(`android/app/build.gradle 的 versionName 不是 ${version}`);
  }

  if (problems.length) {
    console.error('版本号不同步：');
    for (const problem of problems) console.error(`  · ${problem}`);
    console.error('运行 npm run version:sync 可以一键修好。');
    process.exitCode = 1;
    return;
  }
  console.log(`版本号一致：${version}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.check) {
    await checkOnly();
    return;
  }

  const { manifest, touched } = await syncVersionArtifacts({
    buildId: args.buildId || undefined,
    notes: args.notes || undefined,
  });

  // 自检：写完之后各处应当与 manifest 一致。
  const swText = await readFile(PATHS.serviceWorker, 'utf8');
  const expectedSw = patchServiceWorkerCache(swText, manifest);
  const clientText = await readFile(PATHS.clientVersion, 'utf8');
  if (expectedSw !== swText) throw new Error('sw.js 写入后校验失败');
  if (clientText !== renderClientVersion(await buildManifest({ buildId: manifest.buildId, notes: manifest.notes }))) {
    throw new Error('yinji/version.js 写入后校验失败');
  }

  console.log(`版本：${manifest.version}（versionCode ${manifest.versionCode}，渠道 ${manifest.channel}）`);
  console.log(`构建号：${manifest.buildId}`);
  console.log(`更新说明：${manifest.notes.length} 条`);
  console.log(`写入：${touched.length ? touched.join('、') : '无变化（内容已一致）'}`);
  if (manifest.android) {
    console.log(`Android 安装包：${manifest.android.file}（${(manifest.android.bytes / 1024 / 1024).toFixed(1)} MB）`);
  }
  if (!manifest.repo.owner) {
    console.log('提示：还没配置 GitHub 仓库，先运行 npm run configure:github -- <用户名>');
  }
}

await main();