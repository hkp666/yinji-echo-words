/**
 * 配置 GitHub 仓库地址，一次填好，后面 version.json、下载链接、设置页里的入口都用它。
 *
 *   node scripts/configure-github.mjs ranxianglei yinji-echo-words
 *   node scripts/configure-github.mjs --show
 *
 * 只改 release.config.json 并重新生成 version.json，不会联网、不会推送。
 */

import process from 'node:process';

import { PATHS, readReleaseConfig, writeJson, readJson, syncVersionArtifacts } from './version-lib.mjs';

const OWNER_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

async function main() {
  const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const show = process.argv.includes('--show');
  const pages = !process.argv.includes('--no-pages');

  if (show || args.length === 0) {
    const config = await readReleaseConfig();
    const owner = config.github.owner || '（未配置）';
    console.log(`GitHub 仓库：${owner}/${config.github.repo}`);
    console.log(`更新渠道：${config.channel}`);
    console.log(`GitHub Pages：${config.pages ? '启用' : '关闭'}`);
    if (!config.github.owner) console.log('\n用法：node scripts/configure-github.mjs <GitHub 用户名> [仓库名]');
    return;
  }

  const [owner, repo = 'yinji-echo-words'] = args;
  if (!OWNER_PATTERN.test(owner)) throw new Error(`GitHub 用户名不合法：${owner}`);
  if (!REPO_PATTERN.test(repo)) throw new Error(`仓库名不合法：${repo}`);

  const existing = (await readJson(PATHS.releaseConfig, null)) || {};
  await writeJson(PATHS.releaseConfig, {
    ...existing,
    github: { owner, repo },
    channel: existing.channel || 'stable',
    pages,
  });

  const { manifest } = await syncVersionArtifacts();
  console.log(`已配置：https://github.com/${owner}/${repo}`);
  console.log(`网页版地址：${manifest.web.url || '（未启用 Pages）'}`);
  console.log(`安装包下载：${manifest.android?.url || '（release/ 里还没有 APK）'}`);
  console.log('version.json 已重新生成，接着跑 npm run version:check 可以复核。');
}

await main();
