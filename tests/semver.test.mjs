import assert from 'node:assert/strict';
import test from 'node:test';

import {
  bumpVersion,
  compareVersions,
  formatBuildStamp,
  isNewerVersion,
  isValidVersion,
  normalizeVersion,
  parseVersion,
  toVersionCode,
} from '../yinji/semver.js';

test('parseVersion 认 1.6.0 / v1.6.0 / 预发布版', () => {
  assert.deepEqual(parseVersion('1.6.0'), { major: 1, minor: 6, patch: 0, prerelease: [] });
  assert.deepEqual(parseVersion(' v1.6.3 '), { major: 1, minor: 6, patch: 3, prerelease: [] });
  assert.deepEqual(parseVersion('2.0.0-beta.2'), { major: 2, minor: 0, patch: 0, prerelease: ['beta', '2'] });
});

test('parseVersion 拒绝不合法写法', () => {
  for (const bad of ['', '1.6', 'abc', '1.6.0.1', '1.6.x', null, undefined, 16]) {
    assert.equal(parseVersion(bad), null, `${String(bad)} 不该被解析成功`);
    assert.equal(isValidVersion(bad), false);
  }
});

test('normalizeVersion 去掉前缀 v 和构建元数据', () => {
  assert.equal(normalizeVersion('v1.6.0'), '1.6.0');
  assert.equal(normalizeVersion('1.6.0+build.9'), '1.6.0');
  assert.equal(normalizeVersion('1.6.0-rc.1'), '1.6.0-rc.1');
  // 非法输入原样返回，方便上层报错时把用户看到的值说出来。
  assert.equal(normalizeVersion('乱七八糟'), '乱七八糟');
});

test('compareVersions 逐段比较，并正确处理预发布版', () => {
  assert.equal(compareVersions('1.5.0', '1.5.0'), 0);
  assert.equal(compareVersions('1.5.0', '1.6.0'), -1);
  assert.equal(compareVersions('1.10.0', '1.9.9'), 1);
  assert.equal(compareVersions('2.0.0', '1.99.99'), 1);
  // 正式版比同号的预发布版更新（SemVer §11）。
  assert.equal(compareVersions('1.6.0', '1.6.0-rc.1'), 1);
  assert.equal(compareVersions('1.6.0-rc.1', '1.6.0-rc.2'), -1);
  assert.equal(compareVersions('1.6.0-beta.2', '1.6.0-beta.10'), -1);
  assert.equal(compareVersions('1.6.0-alpha', '1.6.0-beta'), -1);
  // 无法解析时按相等处理，不至于让更新检查直接崩掉。
  assert.equal(compareVersions('1.5.0', 'bad'), 0);
});

test('isNewerVersion 只认严格更高', () => {
  assert.equal(isNewerVersion('1.6.0', '1.5.0'), true);
  assert.equal(isNewerVersion('1.5.0', '1.5.0'), false);
  assert.equal(isNewerVersion('1.5.0', '1.6.0'), false);
});

test('bumpVersion 支持 major / minor / patch 和明确版本号', () => {
  assert.equal(bumpVersion('1.5.0', 'patch'), '1.5.1');
  assert.equal(bumpVersion('1.5.9', 'minor'), '1.6.0');
  assert.equal(bumpVersion('1.9.3', 'major'), '2.0.0');
  assert.equal(bumpVersion('1.5.0', '1.7.2'), '1.7.2');
  assert.equal(bumpVersion('1.5.0', 'v1.8.0'), '1.8.0');
  assert.throws(() => bumpVersion('1.5.0', 'huge'), /未知的版本递增方式/);
  assert.throws(() => bumpVersion('bad', 'minor'), /无法解析版本号/);
});

test('toVersionCode 把版本号映射成递增的 versionCode', () => {
  assert.equal(toVersionCode('1.5.0'), 10500);
  assert.equal(toVersionCode('1.6.0'), 10600);
  assert.equal(toVersionCode('2.0.0'), 20000);
  assert.ok(toVersionCode('1.5.1') > toVersionCode('1.5.0'));
  assert.throws(() => toVersionCode('1.100.0'), /超过 99/);
  assert.throws(() => toVersionCode('1.5.100'), /超过 99/);
});

test('formatBuildStamp 生成可排序的 UTC 构建号', () => {
  const stamp = formatBuildStamp(new Date('2026-12-21T04:45:07.123Z'));
  assert.equal(stamp, '20261221T044507Z');
  assert.match(stamp, /^\d{8}T\d{6}Z$/);
});
