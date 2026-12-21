/**
 * 一条命令发版：跑测试 → 同步版本号 → 提交 → 打 tag → 推送。
 * 推上去之后 GitHub Actions（.github/workflows/release.yml）会自动建 Release 并附上
 * 网页版压缩包和本版更新说明；pages.yml 把新的 version.json 和网页版发布到 Pages，
 * 客户端下次启动就能查到新版。APK 需要本地构建后手动上传到 Release（签名材料不入库）。
 *
 *   npm run release                # 完整发版
 *   npm run release -- --dry-run   # 只打印将要执行的步骤
 *   npm run release -- --no-push   # 本地提交 + 打 tag，先不推
 *   npm run release -- --skip-tests
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

import { normalizeVersion } from '../yinji/semver.js';
import { PATHS, ROOT, readPackage, readReleaseConfig, syncVersionArtifacts } from './version-lib.mjs';

const DRY_RUN = process.argv.includes('--dry-run');
const NO_PUSH = process.argv.includes('--no-push');
const SKIP_TESTS = process.argv.includes('--skip-tests');

function log(message) {
  console.log(DRY_RUN ? `[dry-run] ${message}` : message);
}

function run(command, args, { allowFailure = false } = {}) {
  const printable = [command, ...args].join(' ');
  if (DRY_RUN) {
    log(printable);
    return { status: 0, stdout: '', stderr: '' };
  }
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (result.error) {
    if (allowFailure) return { status: 1, stdout: '', stderr: String(result.error.message) };
    throw new Error(`无法执行 ${printable}：${result.error.message}`);
  }
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`${printable} 失败：\n${(result.stderr || result.stdout || '').trim()}`);
  }
  return result;
}

function git(args, options) {
  return run(resolveGitBinary(), args, options);
}

/**
 * 找 git：先看 PATH，再找 Windows 上的常见安装位置。
 * 本机是免安装版 MinGit（装在 LOCALAPPDATA 下），PATH 改动要新开终端才生效，
 * 所以这里兜一层，省得用户以为没装 git。
 */
const GIT_FALLBACKS =
  process.platform === 'win32'
    ? [
        process.env.LOCALAPPDATA && `${process.env.LOCALAPPDATA}\\Programs\\MinGit\\cmd\\git.exe`,
        'C:\\Program Files\\Git\\cmd\\git.exe',
        'C:\\Program Files (x86)\\Git\\cmd\\git.exe',
      ].filter(Boolean)
    : ['/usr/bin/git', '/usr/local/bin/git', '/opt/homebrew/bin/git'];

let gitBinary = '';
function resolveGitBinary() {
  if (gitBinary) return gitBinary;
  const onPath = spawnSync('git', ['--version'], { encoding: 'utf8' });
  if (!onPath.error && onPath.status === 0) {
    gitBinary = 'git';
    return gitBinary;
  }
  for (const candidate of GIT_FALLBACKS) {
    if (!existsSync(candidate)) continue;
    const probe = spawnSync(candidate, ['--version'], { encoding: 'utf8' });
    if (!probe.error && probe.status === 0) {
      gitBinary = candidate;
      return gitBinary;
    }
  }
  return '';
}

function hasCommand(command) {
  const probe = spawnSync(process.platform === 'win32' ? 'where' : 'which', [command], { encoding: 'utf8' });
  return probe.status === 0;
}

/** 这台机器可能只装了 npm、只装了 pnpm，或者两者都没有。 */
function detectPackageManager() {
  const candidates = process.platform === 'win32' ? ['npm.cmd', 'pnpm.cmd'] : ['npm', 'pnpm'];
  return candidates.find(hasCommand) || null;
}

/** 跑 npm test；没有包管理器时按 package.json 里的命令链直接用当前 node 逐个执行。 */
function runTests(pkg) {
  const manager = detectPackageManager();
  if (manager) {
    if (DRY_RUN) {
      log(`${manager} test`);
      return;
    }
    const result = run(manager, ['test'], { allowFailure: true });
    if (result.status !== 0) {
      throw new Error(`测试没有全部通过，已停止发版：\n${(result.stderr || result.stdout || '').trim()}`);
    }
    console.log('      测试通过');
    return;
  }

  const chain = String(pkg.scripts?.test || '')
    .split('&&')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!chain.length) {
    console.log('      没找到测试脚本，跳过');
    return;
  }
  for (const command of chain) {
    const [executable, ...args] = command.split(/\s+/);
    const result = run(executable === 'node' ? process.execPath : executable, args, { allowFailure: true });
    if (result.status !== 0) {
      throw new Error(`测试没有全部通过（${command}），已停止发版：\n${(result.stderr || result.stdout || '').trim()}`);
    }
  }
  console.log('      测试通过');
}

async function main() {
  const pkg = await readPackage();
  const version = normalizeVersion(pkg.version);
  const tag = `v${version}`;
  const config = await readReleaseConfig();

  console.log(`准备发布：${pkg.name} ${version}（渠道 ${config.channel}）`);

  if (!resolveGitBinary()) {
    console.error('\n本机还没有可用的 Git，发版需要它。');
    console.error('  1. 安装：winget install --id Git.Git -e --source winget');
    console.error('  2. 装好后重新打开终端，再运行 npm run release');
    process.exitCode = 1;
    return;
  }

  const isRepo = DRY_RUN
    ? existsSync(path.join(ROOT, '.git'))
    : (() => {
        const insideRepo = git(['rev-parse', '--is-inside-work-tree'], { allowFailure: true });
        return insideRepo.status === 0 && String(insideRepo.stdout).trim() === 'true';
      })();

  if (!SKIP_TESTS) {
    console.log('\n[1/5] 运行测试…');
    runTests(pkg);
  } else {
    console.log('\n[1/5] 已跳过测试（--skip-tests）');
  }

  console.log('\n[2/5] 同步版本号…');
  if (DRY_RUN) {
    log('node scripts/sync-version.mjs');
  } else {
    const { manifest, touched } = await syncVersionArtifacts();
    console.log(`      ${manifest.version} / ${manifest.buildId} / 更新说明 ${manifest.notes.length} 条`);
    console.log(`      写入：${touched.length ? touched.join('、') : '无变化'}`);
  }

  console.log('\n[3/5] 提交…');
  if (!isRepo) {
    if (DRY_RUN) {
      log('git init -b main');
    } else {
      git(['init', '-b', 'main']);
      console.log('      已初始化仓库（main 分支）');
    }
  }
  git(['add', '-A']);
  const staged = DRY_RUN ? { status: 1 } : git(['diff', '--cached', '--quiet'], { allowFailure: true });
  if (staged.status !== 0) {
    git(['commit', '-m', `release: ${tag}`]);
  } else {
    log('没有需要提交的改动，直接打 tag');
  }

  console.log('\n[4/5] 打 tag…');
  const existingTag = DRY_RUN ? { status: 1 } : git(['tag', '--list', tag]);
  if (String(existingTag.stdout || '').trim() === tag) {
    throw new Error(`tag ${tag} 已经存在。先确认是否已经发布过，或删掉旧 tag：git tag -d ${tag}`);
  }
  git(['tag', '-a', tag, '-m', `音记 ${version}`]);

  console.log('\n[5/5] 推送…');
  if (NO_PUSH) {
    log('已按要求不推送。稍后手动执行：git push -u origin main && git push origin ' + tag);
    return;
  }

  const branch = DRY_RUN
    ? { stdout: 'main' }
    : git(['rev-parse', '--abbrev-ref', 'HEAD'], { allowFailure: true });
  const branchName = String(branch.stdout || '').trim() || 'main';

  const hasRemote = DRY_RUN
    ? { status: 0, stdout: 'origin' }
    : git(['remote'], { allowFailure: true });
  if (!String(hasRemote.stdout || '').trim().includes('origin')) {
    const { owner, repo } = config.github;
    if (!owner) {
      console.error('\n还没有配置 GitHub 仓库，也没有 origin 远程。');
      console.error('  先运行：npm run configure:github -- <你的 GitHub 用户名>');
      console.error(`  再在 GitHub 上新建空仓库 ${repo}，然后执行：`);
      console.error(`  git remote add origin https://github.com/<用户名>/${repo}.git`);
      process.exitCode = 1;
      return;
    }
    git(['remote', 'add', 'origin', `https://github.com/${owner}/${repo}.git`]);
    console.log(`      已添加远程 origin → https://github.com/${owner}/${repo}`);
  }

  const push = git(['push', '-u', 'origin', branchName, '--follow-tags'], { allowFailure: true });
  if (push.status !== 0) {
    console.error('\n推送失败（通常是还没登录 GitHub）：');
    console.error((push.stderr || push.stdout || '').trim());
    console.error('\n处理办法：');
    console.error('  · 弹出了浏览器登录窗口，就登录一次再重试；');
    console.error('  · 没弹窗就执行 git push -u origin ' + branchName + ' --follow-tags，按提示登录。');
    process.exitCode = 1;
    return;
  }

  const { owner, repo } = config.github;
  console.log('\n发布完成。');
  if (owner) {
    console.log(`  仓库：https://github.com/${owner}/${repo}`);
    console.log(`  Release：https://github.com/${owner}/${repo}/releases/tag/${tag}`);
    console.log(`  网页版：https://${owner}.github.io/${repo}/`);
  }
  console.log('  GitHub Actions 跑完后，客户端会在下次启动时查到新版本。');
}

await main();
