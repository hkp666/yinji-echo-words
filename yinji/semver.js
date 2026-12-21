/* 版本号工具：语义化版本（SemVer）的解析、比较与递增。
 *
 * 网页判断「有没有新版本」（yinji/update.js）和发布脚本算「下一个版本号」
 * （scripts/bump-version.mjs）共用这一份实现，避免两边规则不一致。
 * 只依赖语言本身，浏览器和 Node 都能直接 import。
 */

const VERSION_PATTERN = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

/** 把 "1.6.0" / "v1.6.0" / "1.6.0-beta.2" 解析成 { major, minor, patch, prerelease }；非法返回 null。 */
export function parseVersion(input) {
  if (typeof input !== 'string') return null;
  const match = VERSION_PATTERN.exec(input.trim());
  if (!match) return null;
  const [, major, minor, patch, prerelease] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: prerelease ? prerelease.split('.') : [],
  };
}

export function isValidVersion(input) {
  return parseVersion(input) !== null;
}

/** 去掉前缀 v 与构建元数据，留下规范写法；非法输入原样返回。 */
export function normalizeVersion(input) {
  const parsed = parseVersion(input);
  if (!parsed) return String(input ?? '').trim();
  const core = `${parsed.major}.${parsed.minor}.${parsed.patch}`;
  return parsed.prerelease.length ? `${core}-${parsed.prerelease.join('.')}` : core;
}

function compareIdentifier(left, right) {
  const leftNumeric = /^\d+$/.test(left);
  const rightNumeric = /^\d+$/.test(right);
  if (leftNumeric && rightNumeric) return Math.sign(Number(left) - Number(right));
  // 数字标识符永远小于字母标识符（SemVer 2.0.0 §11）。
  if (leftNumeric) return -1;
  if (rightNumeric) return 1;
  return left === right ? 0 : left < right ? -1 : 1;
}

/** 比较两个版本号：left 更旧返回 -1，相同返回 0，更新返回 1。无法解析时按 0 处理。 */
export function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return 0;

  for (const key of ['major', 'minor', 'patch']) {
    if (a[key] !== b[key]) return a[key] > b[key] ? 1 : -1;
  }

  const aPre = a.prerelease;
  const bPre = b.prerelease;
  // 正式版比同号的预发布版更新。
  if (!aPre.length && !bPre.length) return 0;
  if (!aPre.length) return 1;
  if (!bPre.length) return -1;

  const length = Math.max(aPre.length, bPre.length);
  for (let index = 0; index < length; index += 1) {
    if (aPre[index] === undefined) return -1;
    if (bPre[index] === undefined) return 1;
    const result = compareIdentifier(aPre[index], bPre[index]);
    if (result !== 0) return result;
  }
  return 0;
}

export function isNewerVersion(candidate, current) {
  return compareVersions(candidate, current) > 0;
}

/** kind 可以是 major / minor / patch，也可以直接给目标版本号 "1.7.0"。 */
export function bumpVersion(input, kind = 'patch') {
  if (isValidVersion(kind) && kind !== 'major' && kind !== 'minor' && kind !== 'patch') {
    return normalizeVersion(kind);
  }
  const parsed = parseVersion(input);
  if (!parsed) throw new Error(`无法解析版本号：${input}`);

  switch (kind) {
    case 'major':
      return `${parsed.major + 1}.0.0`;
    case 'minor':
      return `${parsed.major}.${parsed.minor + 1}.0`;
    case 'patch':
      return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
    default:
      throw new Error(`未知的版本递增方式：${kind}（可用 major / minor / patch 或明确版本号）`);
  }
}

/**
 * Android versionCode 由版本号推导：major * 10000 + minor * 100 + patch。
 * 1.6.0 → 10600，保证每次发版都比上一版大，覆盖安装不会失败。
 */
export function toVersionCode(input) {
  const parsed = parseVersion(input);
  if (!parsed) throw new Error(`无法解析版本号：${input}`);
  if (parsed.minor > 99 || parsed.patch > 99) {
    throw new Error(`minor / patch 超过 99 时无法映射成 versionCode：${input}`);
  }
  return parsed.major * 10000 + parsed.minor * 100 + parsed.patch;
}

/** 构建号：UTC 时间戳，例如 20261221T044500Z。 */
export function formatBuildStamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}
