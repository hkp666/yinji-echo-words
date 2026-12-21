/**
 * 改版本号：一个命令同时更新 package.json、CHANGELOG、version.json、
 * yinji/version.js、sw.js 缓存名和 android/app/build.gradle。
 *
 *   node scripts/bump-version.mjs patch            # 1.6.0 → 1.6.1
 *   node scripts/bump-version.mjs minor --note "新增错词本"
 *   node scripts/bump-version.mjs 2.0.0 --note "重写复习调度"
 *   node scripts/bump-version.mjs --show           # 只看当前版本，不改文件
 *
 * 只改版本、不打 tag、不推送——发布动作交给 npm run release。
 */

import { readFile, writeFile } from 'node:fs/promises';
import process from 'node:process';

import { bumpVersion, normalizeVersion, toVersionCode, compareVersions } from '../yinji/semver.js';
import { PATHS, readPackage, readJson, writeJson, syncVersionArtifacts } from './version-lib.mjs';

const UNRELEASED_HEADING = '## [Unreleased]';

function parseArgs(argv) {
  const args = { kind: '', notes: [], show: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--show') args.show = true;
    else if (arg === '--note' || arg === '-n') {
      const value = argv[index + 1];
      if (value) {
        args.notes.push(value);
        index += 1;
      }
    } else if (arg.startsWith('--note=')) args.notes.push(arg.slice('--note='.length));
    else if (!arg.startsWith('-') && !args.kind) args.kind = arg;
  }
  return args;
}

/** 把 [Unreleased] 里攒的条目搬进新版本小节，顺手补上命令行给的说明。 */
function moveUnreleasedInto(changelogText, version, date, notes) {
  const lines = changelogText.split(/\r?\n/);
  const startIndex = lines.findIndex((line) => line.trim().startsWith(UNRELEASED_HEADING));
  if (startIndex === -1) {
    return `${changelogText.trimEnd()}

## [${version}] - ${date}
${notes.length ? `\n### 本次发布\n${notes.map((note) => `- ${note}`).join('\n')}\n` : ''}`;
  }

  let endIndex = lines.length;
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    if (/^##\s+/.test(lines[index])) {
      endIndex = index;
      break;
    }
  }

  const body = lines
    .slice(startIndex + 1, endIndex)
    .join('\n')
    .trim();
  const bodyWithNotes = notes.length
    ? `${body ? `${body}\n` : ''}\n### 本次发布\n${notes.map((note) => `- ${note}`).join('\n')}`
    : body;

  const section = `## [${version}] - ${date}\n${bodyWithNotes ? `\n${bodyWithNotes}\n` : ''}`;
  const before = lines.slice(0, startIndex + 1).join('\n');
  const after = lines.slice(endIndex).join('\n');

  return [before, '', section.trimEnd(), after.trim() ? `\n${after}` : '']
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
    .concat('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const pkg = await readPackage();
  const current = normalizeVersion(pkg.version);

  if (args.show || !args.kind) {
    const config = await readJson(PATHS.releaseConfig, {});
    console.log(`当前版本：${current}（versionCode ${toVersionCode(current)}）`);
    console.log(`GitHub 仓库：${config?.github?.owner ? `${config.github.owner}/${config.github.repo}` : '未配置（先运行 npm run configure:github）'}`);
    if (!args.kind) {
      console.log('\n用法：node scripts/bump-version.mjs <patch|minor|major|X.Y.Z> [--note "这一版改了什么"]');
    }
    return;
  }

  const next = bumpVersion(current, args.kind);
  if (compareVersions(next, current) <= 0) {
    throw new Error(`目标版本 ${next} 必须大于当前版本 ${current}`);
  }

  const date = new Date().toISOString().slice(0, 10);
  pkg.version = next;
  await writeJson(PATHS.packageJson, pkg);

  const changelogText = await readFile(PATHS.changelog, 'utf8').catch(() => '# 更新日志\n\n## [Unreleased]\n');
  const nextChangelog = moveUnreleasedInto(changelogText, next, date, args.notes);
  await writeFile(PATHS.changelog, nextChangelog, 'utf8');

  const { manifest, touched } = await syncVersionArtifacts();

  console.log(`版本：${current} → ${manifest.version}（versionCode ${manifest.versionCode}）`);
  console.log(`构建号：${manifest.buildId}`);
  console.log(`已更新：${touched.join('、')}`);
  if (manifest.notes.length) {
    console.log(`更新说明（${manifest.notes.length} 条）：`);
    for (const note of manifest.notes) console.log(`  · ${note}`);
  }
  console.log('\n下一步：');
  console.log('  1. npm test                      # 确认没有改坏');
  console.log('  2. git add -A && git commit -m "release: v' + manifest.version + '"');
  console.log('  3. npm run release               # 打 tag 并推送到 GitHub，触发自动发布');
}

await main();
