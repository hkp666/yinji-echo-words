import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CHECK_INTERVAL_MS,
  createUpdateController,
  describeStatus,
  evaluateManifest,
  parseManifest,
  readUpdateSettings,
  SETTINGS_KEY,
  UPDATE_STATUS,
  writeUpdateSettings,
} from '../yinji/update.js';

const NOW = Date.UTC(2026, 11, 21, 4, 45, 0);

const MANIFEST = {
  schema: 1,
  name: '音记',
  version: 'v1.6.0',
  versionCode: 10600,
  buildId: '20261231T000000Z',
  channel: 'stable',
  releasedOn: '2026-12-31',
  notes: ['  新增版本管理  ', '', '自动更新'],
  android: { version: '1.6.0', url: 'https://example.test/Yinji-1.6.0.apk', bytes: 1024, sha256: 'abc123' },
  repo: { url: 'https://github.com/me/yinji', releases: 'https://github.com/me/yinji/releases' },
  web: { url: 'https://me.github.io/yinji/' },
};

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); },
    dump: () => Object.fromEntries(map),
  };
}

function fakeFetch(payload, { ok = true, status = 200, fail = null } = {}) {
  const calls = [];
  const impl = async (url, options) => {
    calls.push({ url, options });
    if (fail) throw fail;
    if (!ok) return { ok: false, status };
    return { ok: true, status: 200, json: async () => payload };
  };
  impl.calls = calls;
  return impl;
}

function makeController(overrides = {}) {
  const timers = [];
  const states = [];
  const storage = overrides.storage ?? memoryStorage();
  const controller = createUpdateController({
    currentVersion: '1.5.0',
    currentBuildId: '20261221T044251Z',
    baseUrl: 'https://example.test/app/',
    storage,
    now: () => NOW,
    setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimer: () => {},
    onState: (state) => states.push(state),
    isNativeApp: () => false,
    ...overrides,
  });
  return { controller, timers, states, storage };
}

test('parseManifest 规范化字段并过滤空的更新说明', () => {
  const manifest = parseManifest(MANIFEST);
  assert.equal(manifest.version, '1.6.0');
  assert.equal(manifest.versionCode, 10600);
  assert.deepEqual(manifest.notes, ['新增版本管理', '自动更新']);
  assert.equal(manifest.android.url, 'https://example.test/Yinji-1.6.0.apk');
  assert.equal(manifest.android.sha256, 'abc123');
  assert.equal(manifest.releasesUrl, 'https://github.com/me/yinji/releases');
  assert.equal(manifest.webUrl, 'https://me.github.io/yinji/');
});

test('parseManifest 遇到坏数据直接抛错', () => {
  assert.throws(() => parseManifest(null), /不是对象/);
  assert.throws(() => parseManifest('1.6.0'), /不是对象/);
  assert.throws(() => parseManifest({ version: 'latest' }), /版本号不合法/);
  assert.throws(() => parseManifest({}), /版本号不合法/);
});

test('parseManifest 最多保留 40 条更新说明', () => {
  const notes = Array.from({ length: 60 }, (_, index) => `改动 ${index}`);
  assert.equal(parseManifest({ version: '1.6.0', notes }).notes.length, 40);
});

test('evaluateManifest 区分新版本、新构建和已是最新', () => {
  const base = { version: '1.5.0', buildId: 'A' };

  const newer = evaluateManifest(parseManifest(MANIFEST), base);
  assert.equal(newer.status, UPDATE_STATUS.available);
  assert.equal(newer.kind, 'version');

  const sameBuild = evaluateManifest(parseManifest({ version: '1.5.0', buildId: 'A' }), base);
  assert.equal(sameBuild.status, UPDATE_STATUS.latest);

  const newBuild = evaluateManifest(parseManifest({ version: '1.5.0', buildId: 'B' }), base);
  assert.equal(newBuild.status, UPDATE_STATUS.available);
  assert.equal(newBuild.kind, 'build');

  const older = evaluateManifest(parseManifest({ version: '1.4.0', buildId: 'A' }), base);
  assert.equal(older.status, UPDATE_STATUS.latest);

  assert.equal(evaluateManifest(null, base).status, UPDATE_STATUS.error);
});

test('更新设置能从 localStorage 读回来，坏数据回落默认值', () => {
  assert.deepEqual(readUpdateSettings(memoryStorage()), { autoCheck: true, skippedVersion: '', lastCheckAt: 0 });
  assert.equal(readUpdateSettings(memoryStorage({ [SETTINGS_KEY]: '{坏 JSON' })).autoCheck, true);
  assert.equal(readUpdateSettings(undefined).autoCheck, true);

  const storage = memoryStorage();
  assert.equal(writeUpdateSettings(storage, { autoCheck: false, skippedVersion: '1.6.0' }), true);
  const restored = readUpdateSettings(storage);
  assert.equal(restored.autoCheck, false);
  assert.equal(restored.skippedVersion, '1.6.0');

  const broken = { setItem() { throw new Error('满了'); } };
  assert.equal(writeUpdateSettings(broken, { autoCheck: true }), false);
});

test('describeStatus 每种状态都有中文说明', () => {
  assert.equal(describeStatus({ status: UPDATE_STATUS.checking }), '正在检查更新…');
  assert.equal(
    describeStatus({ status: UPDATE_STATUS.latest, current: { version: '1.5.0' } }),
    '已是最新版本 v1.5.0',
  );
  assert.match(
    describeStatus({ status: UPDATE_STATUS.available, remote: { version: '1.6.0', kind: 'version' } }),
    /发现新版本 v1\.6\.0/,
  );
  assert.match(
    describeStatus({ status: UPDATE_STATUS.available, remote: { version: '1.5.0', kind: 'build' } }),
    /新构建/,
  );
  assert.match(describeStatus({ status: UPDATE_STATUS.skipped, remote: { version: '1.6.0' } }), /已跳过 v1\.6\.0/);
  assert.match(describeStatus({ status: UPDATE_STATUS.applying }), /正在更新/);
  assert.equal(describeStatus({ status: UPDATE_STATUS.error, message: '网络断了' }), '网络断了');
  assert.equal(describeStatus({ status: UPDATE_STATUS.idle }), '还没检查过更新');
});

test('check 发现新版本时给出可更新状态，并记下检查时间', async () => {
  const fetchImpl = fakeFetch(MANIFEST);
  const { controller, storage } = makeController({ fetchImpl });
  controller.init();

  const state = await controller.check({ manual: true });

  assert.equal(state.status, UPDATE_STATUS.available);
  assert.equal(state.remote.version, '1.6.0');
  assert.equal(state.canApply, true);
  assert.equal(state.checkedAt, NOW);
  assert.equal(JSON.parse(storage.getItem(SETTINGS_KEY)).lastCheckAt, NOW);

  // 请求要绕开缓存，否则永远看到旧清单。
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].options.cache, 'no-store');
  assert.match(fetchImpl.calls[0].url, /^https:\/\/example\.test\/app\/version\.json\?t=\d+$/);
});

test('check 版本号相同但构建号不同也算有新构建', async () => {
  const { controller } = makeController({
    fetchImpl: fakeFetch({ version: '1.5.0', buildId: '20261221T999999Z' }),
  });
  const state = await controller.check({ manual: true });
  assert.equal(state.status, UPDATE_STATUS.available);
  assert.equal(state.remote.kind, 'build');
});

test('check 已经是最新版时不留「可更新」按钮', async () => {
  const { controller } = makeController({
    fetchImpl: fakeFetch({ version: '1.5.0', buildId: '20261221T044251Z' }),
  });
  const state = await controller.check({ manual: true });
  assert.equal(state.status, UPDATE_STATUS.latest);
  assert.equal(state.canApply, false);
});

test('check 网络出错时落到 error 状态而不是抛错', async () => {
  const { controller } = makeController({ fetchImpl: fakeFetch(null, { fail: new Error('断网了') }) });
  const state = await controller.check({ manual: true });
  assert.equal(state.status, UPDATE_STATUS.error);
  assert.match(state.message, /检查更新失败：断网了/);

  const notFound = await makeController({ fetchImpl: fakeFetch(null, { ok: false, status: 404 }) }).controller.check({ manual: true });
  assert.equal(notFound.status, UPDATE_STATUS.error);
  assert.match(notFound.message, /HTTP 404/);
});

test('跳过某版后自动检查不再打扰，手动检查仍然会提示', async () => {
  const { controller } = makeController({ fetchImpl: fakeFetch(MANIFEST) });
  await controller.check({ manual: true });
  controller.skipVersion('1.6.0');

  const auto = await controller.check({ manual: false });
  assert.equal(auto.status, UPDATE_STATUS.skipped);

  const manual = await controller.check({ manual: true });
  assert.equal(manual.status, UPDATE_STATUS.available);
});

test('关掉自动检查后 maybeAutoCheck 不再请求网络', async () => {
  const fetchImpl = fakeFetch(MANIFEST);
  const { controller } = makeController({ fetchImpl });
  controller.init();
  controller.setAutoCheck(false);

  await controller.maybeAutoCheck();
  assert.equal(fetchImpl.calls.length, 0);

  await controller.maybeAutoCheck({ force: true });
  assert.equal(fetchImpl.calls.length, 1);
});

test('自动检查有 30 分钟间隔，刚查过不会重复请求', async () => {
  const fetchImpl = fakeFetch(MANIFEST);
  const storage = memoryStorage();
  const first = makeController({ fetchImpl, storage });
  first.controller.init();
  await first.controller.check({ manual: false });
  assert.equal(fetchImpl.calls.length, 1);

  // 同一份设置再新建一个控制器：上次检查时间很近，自动检查应当跳过。
  const second = makeController({ fetchImpl, storage });
  second.controller.init();
  await second.controller.maybeAutoCheck();
  assert.equal(fetchImpl.calls.length, 1);

  // 把上次检查时间往前推过间隔，就应当重新检查。
  const stale = memoryStorage({ [SETTINGS_KEY]: JSON.stringify({ autoCheck: true, skippedVersion: '', lastCheckAt: NOW - CHECK_INTERVAL_MS - 1 }) });
  const third = makeController({ fetchImpl, storage: stale });
  third.controller.init();
  await third.controller.maybeAutoCheck();
  assert.equal(fetchImpl.calls.length, 2);
});

test('网页版 apply 会让 Service Worker 更新并刷新页面', async () => {
  const reloaded = [];
  const { controller, timers } = makeController({
    fetchImpl: fakeFetch(MANIFEST),
    reload: () => reloaded.push(Date.now()),
  });
  await controller.check({ manual: true });
  await controller.apply();

  assert.equal(reloaded.length, 0, '刷新要延后一点，先让状态渲染出来');
  const reloadTimer = timers.find((timer) => timer.ms === 120);
  assert.ok(reloadTimer, '应当安排一次刷新');
  reloadTimer.fn();
  assert.equal(reloaded.length, 1);
});

test('Android apply 打开安装包下载地址', async () => {
  const opened = [];
  const { controller } = makeController({
    fetchImpl: fakeFetch(MANIFEST),
    isNativeApp: () => true,
    nativeApply: async ({ url }) => opened.push(url),
  });
  await controller.check({ manual: true });
  const state = await controller.apply();

  assert.deepEqual(opened, ['https://example.test/Yinji-1.6.0.apk']);
  assert.match(state.message, /已打开下载页面/);
});

test('并发检查共用同一个请求', async () => {
  const fetchImpl = fakeFetch(MANIFEST);
  const { controller } = makeController({ fetchImpl });
  const [left, right] = await Promise.all([controller.check({ manual: true }), controller.check({ manual: true })]);
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(left.status, right.status);
});
