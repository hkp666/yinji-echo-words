/* 版本更新：检查有没有新版、怎么装上去。
 *
 * 两条线共用一份判断逻辑：
 *  - 浏览器 / PWA：先读线上 version.json，有新版就让 Service Worker 换掉旧缓存并刷新页面；
 *  - Android 安装包：应用内无法直接替换自身，检查到新版后打开 APK 下载地址，由系统安装。
 *
 * 自动化程度分两档，都在设置页可关：
 *  - 自动检查：打开应用、切回前台、恢复联网、以及每隔 30 分钟各查一次；
 *  - 手动检查：设置页「检查更新」，随时可以点。
 *
 * 这个模块不碰 DOM，浏览器胶水在 app.js，Node 测试可以直接 import。
 */

import {
  APP_APK_URL,
  APP_BUILD_ID,
  APP_CHANNEL,
  APP_VERSION,
  APP_UPDATE_URL,
} from './version.js';
import { compareVersions, isValidVersion, normalizeVersion } from './semver.js';

export const SETTINGS_KEY = 'yinji.update.settings.v1';
export const MANIFEST_PATH = './version.json';
export const CHECK_INTERVAL_MS = 30 * 60 * 1000;
export const FIRST_CHECK_DELAY_MS = 4000;
export const REQUEST_TIMEOUT_MS = 12000;
export const SWITCH_OVER_TIMEOUT_MS = 5000;

export const UPDATE_STATUS = {
  idle: 'idle',
  checking: 'checking',
  latest: 'latest',
  available: 'available',
  skipped: 'skipped',
  applying: 'applying',
  error: 'error',
};

export const DEFAULT_SETTINGS = {
  autoCheck: true,
  skippedVersion: '',
  lastCheckAt: 0,
};

/* ---------- 纯函数部分 ---------- */

/** 校验并规范化线上版本清单；字段不全或版本号不合法直接抛错，避免被坏数据带偏。 */
export function parseManifest(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('版本清单不是对象');
  const version = normalizeVersion(raw.version);
  if (!isValidVersion(version)) throw new Error(`版本清单里的版本号不合法：${raw.version}`);

  const notes = Array.isArray(raw.notes)
    ? raw.notes.map((note) => String(note).trim()).filter(Boolean).slice(0, 40)
    : [];

  const android = raw.android && typeof raw.android === 'object'
    ? {
        version: normalizeVersion(raw.android.version || ''),
        url: typeof raw.android.url === 'string' ? raw.android.url : '',
        bytes: Number(raw.android.bytes) || 0,
        sha256: typeof raw.android.sha256 === 'string' ? raw.android.sha256 : '',
      }
    : null;

  return {
    schema: Number(raw.schema) || 1,
    name: typeof raw.name === 'string' ? raw.name : '音记',
    version,
    versionCode: Number(raw.versionCode) || 0,
    buildId: typeof raw.buildId === 'string' ? raw.buildId : '',
    channel: typeof raw.channel === 'string' ? raw.channel : 'stable',
    releasedOn: typeof raw.releasedOn === 'string' ? raw.releasedOn : '',
    notes,
    android,
    repoUrl: typeof raw.repo?.url === 'string' ? raw.repo.url : '',
    releasesUrl: typeof raw.repo?.releases === 'string' ? raw.repo.releases : '',
    webUrl: typeof raw.web?.url === 'string' ? raw.web.url : '',
  };
}

/**
 * 判断线上版本算不算「更新」。
 * 版本号更高 → 有新版本；版本号相同但构建号不同 → 同一版本的新构建（补发修正）也算。
 */
export function evaluateManifest(manifest, { version = APP_VERSION, buildId = APP_BUILD_ID } = {}) {
  if (!manifest) return { status: UPDATE_STATUS.error, reason: 'manifest-missing' };

  const order = compareVersions(manifest.version, version);
  if (order > 0) {
    return { status: UPDATE_STATUS.available, kind: 'version', from: version, to: manifest.version };
  }
  if (order === 0 && manifest.buildId && buildId && manifest.buildId !== buildId) {
    return { status: UPDATE_STATUS.available, kind: 'build', from: version, to: manifest.version };
  }
  return { status: UPDATE_STATUS.latest, kind: 'none', from: version, to: manifest.version };
}

export function readUpdateSettings(storage) {
  const raw = storage?.getItem?.(SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw);
    return {
      autoCheck: parsed.autoCheck !== false,
      skippedVersion: typeof parsed.skippedVersion === 'string' ? parsed.skippedVersion : '',
      lastCheckAt: Number(parsed.lastCheckAt) || 0,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeUpdateSettings(storage, settings) {
  try {
    storage?.setItem?.(SETTINGS_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, ...settings }));
    return true;
  } catch {
    return false;
  }
}

/** 把状态翻译成设置页里的一行中文，app.js 和测试共用。 */
export function describeStatus(state) {
  switch (state.status) {
    case UPDATE_STATUS.checking:
      return '正在检查更新…';
    case UPDATE_STATUS.latest:
      return `已是最新版本 v${state.current.version}`;
    case UPDATE_STATUS.available:
      return state.remote?.kind === 'build'
        ? `发现同一版本 v${state.remote.version} 的新构建`
        : `发现新版本 v${state.remote?.version}，可以立即更新`;
    case UPDATE_STATUS.skipped:
      return `已跳过 v${state.remote?.version}，下次发版再提醒`;
    case UPDATE_STATUS.applying:
      return '正在更新，页面马上会刷新…';
    case UPDATE_STATUS.error:
      return state.message || '检查更新失败，请稍后再试';
    default:
      return state.checkedAt ? `上次检查：${new Date(state.checkedAt).toLocaleString('zh-CN', { hour12: false })}` : '还没检查过更新';
  }
}

/* ---------- 控制器 ---------- */

function resolveUrl(path, baseUrl) {
  try {
    return new URL(path, baseUrl || globalThis.location?.href || 'http://localhost/').href;
  } catch {
    return path;
  }
}

export function createUpdateController(options = {}) {
  const {
    currentVersion = APP_VERSION,
    currentBuildId = APP_BUILD_ID,
    channel = APP_CHANNEL,
    manifestUrl,
    apkUrl = APP_APK_URL,
    baseUrl,
    fetchImpl = globalThis.fetch ? globalThis.fetch.bind(globalThis) : null,
    storage = globalThis.localStorage,
    now = () => Date.now(),
    setTimer = (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimer = (id) => globalThis.clearTimeout(id),
    onState = () => {},
    isNativeApp = () => false,
    nativeApply = null,
    reload = () => globalThis.location?.reload?.(),
    requestTimeoutMs = REQUEST_TIMEOUT_MS,
  } = options;

  const remoteManifestUrl =
    manifestUrl || (isNativeApp() && APP_UPDATE_URL ? APP_UPDATE_URL : MANIFEST_PATH);

  let settings = { ...DEFAULT_SETTINGS };
  let state = {
    status: UPDATE_STATUS.idle,
    current: { version: currentVersion, buildId: currentBuildId, channel },
    remote: null,
    checkedAt: 0,
    message: '',
    canApply: false,
  };
  let inFlight = null;

  function emit(patch = {}) {
    state = { ...state, ...patch };
    try {
      onState(getState());
    } catch {
      // 界面回调报错不该影响更新判断本身。
    }
    return state;
  }

  function getState() {
    return { ...state, settings: { ...settings } };
  }

  function saveSettings(patch) {
    settings = { ...settings, ...patch };
    writeUpdateSettings(storage, settings);
    state = { ...state, settings: { ...settings } };
  }

  async function loadManifest() {
    if (typeof fetchImpl !== 'function') throw new Error('当前环境无法访问网络');
    const url = `${resolveUrl(remoteManifestUrl, baseUrl)}${resolveUrl(remoteManifestUrl, baseUrl).includes('?') ? '&' : '?'}t=${now()}`;
    const abort = new AbortController();
    const timer = setTimer(() => abort.abort(), requestTimeoutMs);
    try {
      const response = await fetchImpl(url, {
        cache: 'no-store',
        signal: abort.signal,
        headers: { accept: 'application/json' },
      });
      if (!response || !response.ok) throw new Error(`HTTP ${response?.status ?? '失败'}`);
      return parseManifest(await response.json());
    } finally {
      clearTimer(timer);
    }
  }

  /**
   * 检查更新。manual=true 时忽略「跳过此版本」和自动检查间隔，并把结果如实告诉用户。
   * 返回最新状态，不会抛错（网络问题会落到 error 状态里）。
   */
  async function check({ manual = false } = {}) {
    if (inFlight) return inFlight;

    emit({ status: UPDATE_STATUS.checking, message: manual ? '正在检查更新…' : '' });

    inFlight = (async () => {
      try {
        const manifest = await loadManifest();
        const verdict = evaluateManifest(manifest, { version: currentVersion, buildId: currentBuildId });
        const checkedAt = now();
        saveSettings({ lastCheckAt: checkedAt });

        if (verdict.status === UPDATE_STATUS.available) {
          const skipped = !manual && settings.skippedVersion === manifest.version;
          return emit({
            status: skipped ? UPDATE_STATUS.skipped : UPDATE_STATUS.available,
            remote: { ...manifest, kind: verdict.kind },
            checkedAt,
            canApply: true,
            message: '',
          });
        }

        return emit({
          status: UPDATE_STATUS.latest,
          remote: { ...manifest, kind: 'none' },
          checkedAt,
          canApply: false,
          message: '',
        });
      } catch (error) {
        const message =
          error?.name === 'AbortError'
            ? '检查更新超时，请检查网络后重试'
            : `检查更新失败：${error?.message || '网络不可用'}`;
        return emit({
          status: UPDATE_STATUS.error,
          checkedAt: now(),
          canApply: false,
          message,
        });
      } finally {
        inFlight = null;
      }
    })();

    return inFlight;
  }

  /** 打开应用、切回前台、恢复联网时调用；间隔内不重复请求。 */
  async function maybeAutoCheck({ force = false } = {}) {
    if (!settings.autoCheck && !force) return getState();
    const elapsed = now() - (settings.lastCheckAt || 0);
    if (!force && elapsed < CHECK_INTERVAL_MS) return getState();
    return check({ manual: false });
  }

  function setAutoCheck(enabled) {
    saveSettings({ autoCheck: Boolean(enabled) });
    emit({});
    return getState();
  }

  function skipVersion(version = state.remote?.version) {
    if (!version) return getState();
    saveSettings({ skippedVersion: version });
    return emit({ status: UPDATE_STATUS.skipped, canApply: true });
  }

  function clearSkip() {
    saveSettings({ skippedVersion: '' });
  }

  function waitForControllerChange() {
    const serviceWorker = globalThis.navigator?.serviceWorker;
    if (!serviceWorker) return Promise.resolve();
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        serviceWorker.removeEventListener?.('controllerchange', finish);
        resolve();
      };
      serviceWorker.addEventListener?.('controllerchange', finish);
      setTimer(finish, SWITCH_OVER_TIMEOUT_MS);
    });
  }

  /** 真正执行更新：网页换 Service Worker 后刷新，Android 打开新安装包地址。 */
  async function apply() {
    if (!state.remote) {
      const next = await check({ manual: true });
      if (next.status !== UPDATE_STATUS.available) return getState();
    }

    emit({ status: UPDATE_STATUS.applying, message: '正在更新…' });

    if (isNativeApp()) {
      const url = state.remote?.android?.url || apkUrl;
      if (typeof nativeApply === 'function') {
        try {
          await nativeApply({ manifest: state.remote, url });
        } catch (error) {
          return emit({
            status: UPDATE_STATUS.error,
            message: `打开下载页失败：${error?.message || '未知原因'}`,
          });
        }
      }
      return emit({
        status: UPDATE_STATUS.available,
        message: url ? '已打开下载页面，装好后回来就能用新版' : '新版还没放出安装包，请稍后再试',
      });
    }

    const serviceWorker = globalThis.navigator?.serviceWorker;
    if (serviceWorker) {
      try {
        const registration = await serviceWorker.getRegistration();
        if (registration) {
          await registration.update();
          if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          if (registration.installing) await waitForControllerChange();
        }
      } catch {
        // 换 Service Worker 失败也照样刷新一次，线上优先的请求仍会拿到新文件。
      }
    }

    setTimer(() => reload(), 120);
    return getState();
  }

  /** 供 app.js 在 Service Worker 发现新版本时同步状态。 */
  function noteServiceWorkerUpdate(available) {
    if (!available) return getState();
    if (state.status === UPDATE_STATUS.available || state.status === UPDATE_STATUS.applying) return getState();
    return check({ manual: false });
  }

  function init() {
    settings = readUpdateSettings(storage);
    state = { ...state, settings: { ...settings } };
    emit({});
    return getState();
  }

  return {
    init,
    check,
    apply,
    maybeAutoCheck,
    setAutoCheck,
    skipVersion,
    clearSkip,
    noteServiceWorkerUpdate,
    getState,
    getSettings: () => ({ ...settings }),
  };
}
