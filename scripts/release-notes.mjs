/**
 * 生成 GitHub Release 的更新说明：从 CHANGELOG.md 取当前版本小节，转成 Markdown。
 * CI 里用 `node scripts/release-notes.mjs > release-notes.md`，本地也可以只看一眼。
 */

import { readFile } from 'node:fs/promises';
import process from 'node:process';

import { PATHS, parseChangelogSection, readPackage, readReleaseConfig } from './version-lib.mjs';
import { normalizeVersion } from '../yinji/semver.js';

const pkg = await readPackage();
const config = await readReleaseConfig();
const version = normalizeVersion(pkg.version);
const changelog = await readFile(PATHS.changelog, 'utf8').catch(() => '');
const section = parseChangelogSection(changelog, version);

const lines = [`## ${pkg.appName || '音记'} ${version}`, ''];

if (section.groups.length) {
  for (const group of section.groups) {
    lines.push(`### ${group.title || '改动'}`, '');
    for (const item of group.items) lines.push(`- ${item}`);
    lines.push('');
  }
} else {
  lines.push('本版以细节修正为主，详见仓库提交记录。', '');
}

if (section.date) lines.push(`发布日期：${section.date}`, '');

const { owner, repo } = config.github;
if (owner && repo) {
  lines.push('### 下载', '');
  lines.push(`- 网页版：https://${owner}.github.io/${repo}/`);
  lines.push('- Android 安装包：见下方 Assets。上传时请把文件名改成 `Yinji-android.apk`，客户端会自动更新到这一版。');
  lines.push('');
  lines.push('> 网页版下次打开时自动更新；Android 版在应用内点「检查更新」即可拿到安装包。');
}

console.log(lines.join('\n'));
