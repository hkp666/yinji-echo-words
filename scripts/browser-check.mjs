/**
 * 《音记》浏览器验收脚本
 *
 * 不依赖 Playwright：使用本机 Chrome / Edge 的 DevTools 协议完成真实页面操作、
 * 布局检查、关键流程验证与截图。运行前请先启动本地服务器：
 *
 *   node scripts/serve.mjs
 *   node scripts/browser-check.mjs
 *
 * 可用环境变量：
 *   BASE_URL=http://127.0.0.1:4173
 *   CHROME_PATH=C:\path\to\chrome.exe
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { hasLocalAudio, toAudioKey } from '../yinji/audio.js';
import { WORD_STATS, WORDS } from '../yinji/words.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const REPORT_PATH = path.join(ROOT, 'docs', 'qa-report.json');
const STORAGE_KEY = 'yinji.state.v1';
const LIBRARY_PAGE = 60;
const FIRST = WORDS[0];
const SECOND = WORDS[1];
const THIRD = WORDS[2];
const FIRST_ID = FIRST.id;
const FIRST_HEAD_MEANING = FIRST.senses[0].meaning.split(/[,，;；]/)[0].trim();
const LIBRARY_SUMMARY = `共 ${WORDS.length} 个词 · 谐音 ${WORD_STATS.sound} 个 · 词根 ${WORD_STATS.root} 个 · 按真题高频排序`;
const STUDY_TITLE_BY_METHOD = { sound: '先记声音，再看词义', root: '先看词根线索，再看词义' };
const expectedLead = (entry) =>
  entry.method === 'root' && Array.isArray(entry.parts) && entry.parts.length >= 2
    ? entry.parts.map((part) => part.text).join('+')
    : entry.hook;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  return candidates.find((candidate) => existsSync(candidate)) || null;
}

class CDP {
  constructor(url) {
    this.url = url;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.socket = null;
  }

  async connect() {
    if (typeof WebSocket === 'undefined') {
      throw new Error('当前 Node.js 版本不支持 WebSocket，请使用 Node.js 22 或更高版本运行浏览器验收。');
    }

    this.socket = new WebSocket(this.url);

    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('连接浏览器 DevTools 超时')), 10_000);
      this.socket.addEventListener(
        'open',
        () => {
          clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
      this.socket.addEventListener(
        'error',
        () => {
          clearTimeout(timer);
          reject(new Error('连接浏览器 DevTools 失败'));
        },
        { once: true },
      );
    });

    this.socket.addEventListener('message', (event) => {
      let message;
      try {
        message = JSON.parse(typeof event.data === 'string' ? event.data : String(event.data));
      } catch {
        return;
      }

      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
        else pending.resolve(message.result);
        return;
      }

      if (message.method) {
        for (const handler of this.listeners.get(message.method) || []) handler(message.params);
      }
    });

    this.socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        pending.reject(new Error('浏览器连接已关闭'));
      }
      this.pending.clear();
    });
  }

  on(method, handler) {
    const list = this.listeners.get(method) || [];
    list.push(handler);
    this.listeners.set(method, list);
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;

    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
  return response.json();
}

async function launchChrome() {
  const executable = findChrome();
  if (!executable) {
    throw new Error('没有找到 Chrome 或 Edge。请设置 CHROME_PATH，或安装一个基于 Chromium 的浏览器。');
  }

  const profileDir = await mkdtemp(path.join(os.tmpdir(), 'yinji-browser-'));
  const args = [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--mute-audio',
    // The harness clicks via element.click(), which is not a user activation;
    // allow media playback so Audio.play() resolves instead of being rejected.
    '--autoplay-policy=no-user-gesture-required',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--metrics-recording-only',
    '--remote-debugging-port=0',
    '--remote-allow-origins=*',
    `--user-data-dir=${profileDir}`,
    '--window-size=1440,1000',
    'about:blank',
  ];

  const child = spawn(executable, args, { stdio: 'ignore', windowsHide: true });
  child.on('error', () => {});

  const portFile = path.join(profileDir, 'DevToolsActivePort');
  let port = 0;
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      try {
        const lines = (await readFile(portFile, 'utf8')).split(/\r?\n/);
        port = Number(lines[0]);
        if (port) break;
      } catch {
        // Chrome 还在写文件，继续等。
      }
    }
    await sleep(100);
  }

  if (!port) {
    child.kill();
    throw new Error('Chrome 没有打开远程调试端口。');
  }

  let version;
  let pageTarget;

  while (Date.now() < deadline) {
    try {
      version = await fetchJson(`http://127.0.0.1:${port}/json/version`);
      const targets = await fetchJson(`http://127.0.0.1:${port}/json/list`);
      pageTarget = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
      if (version.webSocketDebuggerUrl && pageTarget) break;
    } catch {
      // 端口刚打开时 /json 接口可能还没有就绪。
    }
    await sleep(100);
  }

  if (!version?.webSocketDebuggerUrl || !pageTarget?.webSocketDebuggerUrl) {
    child.kill();
    throw new Error('无法读取浏览器调试目标。');
  }

  return {
    child,
    profileDir,
    browserWs: version.webSocketDebuggerUrl,
    pageWs: pageTarget.webSocketDebuggerUrl,
  };
}

async function main() {
  await mkdir(SHOT_DIR, { recursive: true });

  let browserInfo;
  let browserCdp;
  let pageCdp;
  let pageWsUrl;
  const consoleErrors = [];
  const checks = [];
  const screenshots = [];
  let fatalError = null;

  const check = (name, condition, detail = '') => {
    if (condition) {
      checks.push({ name, ok: true });
      console.log(`  ✓ ${name}`);
      return;
    }
    checks.push({ name, ok: false, detail });
    throw new Error(`${name}${detail ? ` —— ${detail}` : ''}`);
  };

  const evaluate = async (expression) => {
    const result = await pageCdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      const error =
        result.exceptionDetails.exception?.description ||
        result.exceptionDetails.text ||
        '页面脚本执行失败';
      throw new Error(error);
    }
    return result.result?.value;
  };

  const waitFor = async (predicate, timeout = 10_000, interval = 50) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await predicate()) return true;
      await sleep(interval);
    }
    return false;
  };

  const waitForReady = async () => {
    const ready = await waitFor(async () => (await evaluate('document.readyState')) === 'complete');
    if (!ready) throw new Error('页面加载超时');
    await sleep(160);
  };

  const navigate = async (url) => {
    await pageCdp.send('Page.navigate', { url });
    await waitForReady();
  };

  const reload = async () => {
    await pageCdp.send('Page.reload', { ignoreCache: true });
    await waitForReady();
  };

  const jsString = (value) => JSON.stringify(value);

  const click = async (selector, { optional = false } = {}) => {
    const clicked = await evaluate(`(() => {
      const element = document.querySelector(${jsString(selector)});
      if (!element) return false;
      element.click();
      return true;
    })()`);
    if (!clicked && !optional) throw new Error(`找不到可点击元素：${selector}`);
    await sleep(100);
  };

  const setInput = async (selector, value) => {
    await evaluate(`(() => {
      const element = document.querySelector(${jsString(selector)});
      if (!element) throw new Error('找不到输入框');
      element.value = ${jsString(value)};
      element.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
    await sleep(100);
  };

  const clickVisibleNav = async (view) => {
    const clicked = await evaluate(`(() => {
      const candidates = [...document.querySelectorAll('[data-nav="${view}"]')]
        .filter((button) => button.offsetParent !== null && getComputedStyle(button).visibility !== 'hidden');
      const target = candidates[0];
      if (!target) return false;
      target.click();
      return true;
    })()`);
    if (!clicked) throw new Error(`没有找到可见的 ${view} 导航按钮`);
    await sleep(330);
  };

  const textOf = async (selector) => {
    const text = await evaluate(
      `document.querySelector(${jsString(selector)})?.innerText?.trim() ?? null`,
    );
    return text;
  };

  const methodLeadText = async () =>
    evaluate(`(() => {
      const hook = document.querySelector('#studyBody .method-hook');
      if (hook) return hook.innerText.trim();
      const equation = document.querySelector('#studyBody .method-equation');
      if (equation) return equation.innerText.trim();
      const parts = [...document.querySelectorAll('#studyBody .root-parts .root-part strong')];
      if (parts.length >= 2) return parts.map((part) => part.innerText.trim()).join('+');
      return null;
    })()`);

  const countOf = async (selector) =>
    evaluate(`document.querySelectorAll(${jsString(selector)}).length`);

  const setDevice = async (width, height, deviceScaleFactor, mobile) => {
    await pageCdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor,
      mobile,
    });
    await pageCdp.send('Emulation.setTouchEmulationEnabled', {
      enabled: mobile,
      maxTouchPoints: mobile ? 5 : 1,
    });
  };

  const screenshot = async (name, { fullPage = false } = {}) => {
    await evaluate('window.scrollTo({ top: 0, left: 0, behavior: "instant" }); true');
    await sleep(420);

    const params = { format: 'png', fromSurface: true };
    if (fullPage) {
      const metrics = await pageCdp.send('Page.getLayoutMetrics');
      const size = metrics.cssContentSize;
      params.captureBeyondViewport = true;
      params.clip = { x: 0, y: 0, width: size.width, height: size.height, scale: 1 };
    }

    const result = await pageCdp.send('Page.captureScreenshot', params);
    await writeFile(path.join(SHOT_DIR, name), Buffer.from(result.data, 'base64'));
    screenshots.push(name);
    console.log(`  · 截图 ${name}`);
  };

  const checkNoOverflow = async (label) => {
    const dimensions = await evaluate(`({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      bodyWidth: document.body.scrollWidth
    })`);
    check(
      `${label}没有横向溢出`,
      dimensions.scrollWidth <= dimensions.innerWidth + 1,
      `scrollWidth=${dimensions.scrollWidth}, innerWidth=${dimensions.innerWidth}`,
    );
  };

  const checkNamedButtons = async (label) => {
    const missing = await evaluate(`[...document.querySelectorAll('button')]
      .filter((button) => !(button.getAttribute('aria-label') || button.getAttribute('title') || button.innerText.trim()))
      .map((button) => button.outerHTML.slice(0, 100))`);
    check(`${label}的按钮都有可读名称`, missing.length === 0, missing.join(' | '));
  };

  const checkStudyLayout = async (label, { actionsHidden = false } = {}) => {
    const layout = await evaluate(`(() => {
      const rect = (element) => {
        const box = element.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
      };
      const dialog = document.getElementById('studyDialog');
      const body = document.getElementById('studyBody');
      const actions = document.getElementById('studyActions');
      return {
        open: dialog.open,
        hiddenActions: actions.hidden,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        dialog: rect(dialog),
        body: rect(body),
        actions: rect(actions),
        actionsVisible: actions.offsetParent !== null,
        bodyScrollWidth: body.scrollWidth,
        bodyClientWidth: body.clientWidth,
        buttons: [...actions.querySelectorAll('button')].map(rect),
        extra: { horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1 }
      };
    })()`);

    check(`${label}学习对话框已打开`, layout.open);
    check(
      `${label}学习对话框没有超出视口`,
      layout.dialog.left >= -1 &&
        layout.dialog.right <= layout.viewport.width + 1 &&
        layout.dialog.top >= -1 &&
        layout.dialog.bottom <= layout.viewport.height + 1,
      JSON.stringify({ dialog: layout.dialog, viewport: layout.viewport }),
    );
    check(
      `${label}学习内容没有横向滚动`,
      layout.bodyScrollWidth <= layout.bodyClientWidth + 1,
      `${layout.bodyScrollWidth} > ${layout.bodyClientWidth}`,
    );
    check(
      `${label}操作区状态合理`,
      actionsHidden
        ? layout.hiddenActions && layout.buttons.length === 0
        : layout.actionsVisible &&
            layout.buttons.every(
              (button) =>
                button.left >= -1 &&
                button.right <= layout.viewport.width + 1 &&
                button.top >= -1 &&
                button.bottom <= layout.viewport.height + 1,
            ),
      JSON.stringify({ actions: layout.actions, hidden: layout.hiddenActions, buttons: layout.buttons, viewport: layout.viewport }),
    );
    check(`${label}页面没有横向溢出`, !layout.extra.horizontalOverflow);
  };

  const checkMajorOverlap = async (label) => {
    const overlap = await evaluate(`(() => {
      const rect = (selector) => {
        const element = document.querySelector(selector);
        if (!element) return null;
        const box = element.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      };
      const a = rect('.action-cards');
      const b = rect('.demo-card');
      if (!a || !b) return false;
      const intersects = a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return intersects;
    })()`);
    check(`${label}功能卡片与示例卡片没有重叠`, overlap === false);
  };

  const installAudioProbe = async () => {
    await evaluate(`(() => {
      if (window.__yinjiAudioPatched) return true;
      window.__yinjiAudioAttempts = [];
      const originalPlay = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...args) {
        const record = { src: this.src, started: false, failed: false };
        window.__yinjiAudioAttempts.push(record);
        try {
          const result = originalPlay.apply(this, args);
          if (result && typeof result.then === 'function') {
            result.then(
              () => { record.started = true; },
              () => { record.failed = true; }
            );
          }
          return result;
        } catch (error) {
          record.failed = true;
          throw error;
        }
      };
      try {
        const synth = window.speechSynthesis;
        if (synth && typeof synth.speak === 'function') {
          const originalSpeak = synth.speak.bind(synth);
          synth.speak = function (utterance) {
            const record = {
              src: \`speech:\${utterance?.text || ''}\`,
              text: utterance?.text || '',
              speech: true,
              started: true,
              failed: false,
            };
            window.__yinjiAudioAttempts.push(record);
            try {
              return originalSpeak(utterance);
            } catch (error) {
              record.failed = true;
              throw error;
            }
          };
        }
      } catch {
        // 没有语音合成时只记录本地音频。
      }
      window.__yinjiAudioPatched = true;
      return true;
    })()`);
  };

  const audioPlayedFor = (attempt, word) =>
    hasLocalAudio(word)
      ? attempt?.src?.endsWith(`/assets/audio/${toAudioKey(word)}.wav`) === true
      : attempt?.speech === true && attempt?.text === word;

  const readAudioAttempts = async () =>
    evaluate('window.__yinjiAudioAttempts || []');

  const readQuizOptions = async () =>
    evaluate(`[...document.querySelectorAll('#studyBody [data-quiz-option]')].map((button) => ({
      id: button.dataset.quizOption,
      text: button.querySelector('.quiz-text')?.textContent.trim() || '',
      disabled: button.disabled
    }))`);

  try {
    console.log(`使用 ${BASE_URL} 进行验收`);

    const reachable = await (async () => {
      try {
        const response = await fetch(`${BASE_URL}/`);
        return response.ok;
      } catch {
        return false;
      }
    })();
    if (!reachable) {
      throw new Error(`无法访问 ${BASE_URL}。请先在项目目录运行：node scripts/serve.mjs`);
    }

    const audioResponse = await fetch(`${BASE_URL}/assets/audio/ambition.wav`);
    const audioBody = await audioResponse.arrayBuffer();
    check('本地发音文件可访问', audioResponse.ok);
    check(
      '本地发音文件以 audio/wav 返回',
      (audioResponse.headers.get('content-type') || '').includes('audio/wav'),
      audioResponse.headers.get('content-type') || 'missing content-type',
    );
    check('本地发音文件非空', audioBody.byteLength > 1000);

    browserInfo = await launchChrome();
    browserCdp = new CDP(browserInfo.browserWs);
    await browserCdp.connect();
    pageCdp = new CDP(browserInfo.pageWs);
    await pageCdp.connect();

    pageCdp.on('Runtime.exceptionThrown', (params) => {
      consoleErrors.push(
        params.exceptionDetails.exception?.description || params.exceptionDetails.text || '页面异常',
      );
    });
    pageCdp.on('Runtime.consoleAPICalled', (params) => {
      if (params.type !== 'error') return;
      consoleErrors.push(
        params.args.map((arg) => arg.value ?? arg.description ?? '').join(' ').trim(),
      );
    });
    pageCdp.on('Log.entryAdded', (entry) => {
      if (entry.entry?.level === 'error') {
        consoleErrors.push(`${entry.entry.text}${entry.entry.url ? ` (${entry.entry.url})` : ''}`);
      }
    });

    await pageCdp.send('Page.enable');
    await pageCdp.send('Runtime.enable');
    await pageCdp.send('Log.enable');

    /* ---------- 桌面：全新状态 ---------- */

    console.log('\n桌面 · 全新状态');
    await setDevice(1440, 1000, 1, false);
    await navigate(`${BASE_URL}/#home`);
    await evaluate(`localStorage.removeItem(${jsString(STORAGE_KEY)}); true`);
    await reload();

    check('首页主标题可见', (await textOf('#todayTitle'))?.includes('替你记住') === true);
    check('首页有学习新词和复习两张卡片', (await countOf('.action-card')) === 2);
    check('全新状态显示 10 个新词待学', (await textOf('#newRemaining')) === '10');
    check('全新状态没有到期复习', (await textOf('#reviewDue')) === '0');
    check('全新状态新词按钮为开始学新词', (await textOf('#newLabel')) === '开始学新词');
    check('全新状态新词状态为待开始', (await textOf('#newState')) === '待开始');
    check('全新状态复习按钮禁用', (await evaluate('document.getElementById("reviewBtn").disabled')) === true);
    check('全新状态复习标签为今日无复习', (await textOf('#reviewLabel')) === '今日无复习');
    check(`词库总量 ${WORDS.length} 个词`, (await textOf('#statLearnedTotal')) === `/ ${WORDS.length}`);
    check('每日目标为 10', (await textOf('#statTodayGoal')) === '/ 10');
    check('顶部连续天数提示为今天开始', (await textOf('#topStreak span')) === '今天开始');
    check(
      '顶部导航为首页 / 词汇 / 设置',
      JSON.stringify(
        await evaluate(
          '[...document.querySelectorAll(".top-nav [data-nav]")].map((button) => button.innerText.trim())',
        ),
      ) === JSON.stringify(['首页', '词汇', '设置']),
    );
    check(
      '底部导航为首页 / 词汇 / 设置',
      JSON.stringify(
        await evaluate(
          '[...document.querySelectorAll(".tabbar [data-nav]")].map((button) => button.innerText.trim())',
        ),
      ) === JSON.stringify(['首页', '词汇', '设置']),
    );
    await checkNoOverflow('首页');
    await checkNamedButtons('首页');
    await checkMajorOverlap('首页');
    await screenshot('home-desktop.png', { fullPage: true });

    await installAudioProbe();
    await click('.demo-card [data-speak="ambition"]');
    await sleep(350);
    const demoAudioAttempts = await readAudioAttempts();
    const latestDemoAudio = demoAudioAttempts.at(-1);
    check(
      '首页朗读按钮播放的是本地 WAV',
      latestDemoAudio?.src?.endsWith('/assets/audio/ambition.wav') === true,
      JSON.stringify(latestDemoAudio),
    );
    check('首页朗读的本地 WAV 已开始播放', latestDemoAudio?.started === true);

    /* ---------- 词汇 ---------- */

    console.log('\n词汇');
    await click('.top-nav [data-nav="vocabulary"]');
    await sleep(300);
    check(
      '切到词汇视图',
      (await evaluate('document.querySelector("#view-vocabulary").hidden')) === false,
    );
    check('词汇页地址带上 #vocabulary', (await evaluate('location.hash')) === '#vocabulary');
    check('词汇首屏渲染 60 个词', (await countOf('#wordGrid .word-card')) === LIBRARY_PAGE);
    check('词汇摘要说明词库总量与两种记忆法', (await textOf('#librarySummary')) === LIBRARY_SUMMARY);
    check(
      '词汇更多按钮提示还有更多词',
      (await textOf('#libraryMoreNote')) === `已显示 ${LIBRARY_PAGE} / ${WORDS.length} 个词`,
    );
    await checkNoOverflow('词汇');
    await checkNamedButtons('词汇');
    await screenshot('library-desktop.png');

    await click('#libraryMore');
    check('加载更多后显示 120 个词', (await countOf('#wordGrid .word-card')) === LIBRARY_PAGE * 2);
    check(
      '加载更多后提示更新',
      (await textOf('#libraryMoreNote')) === `已显示 ${LIBRARY_PAGE * 2} / ${WORDS.length} 个词`,
    );

    await setInput('#searchInput', '俺必胜');
    check('搜索「俺必胜」命中谐音相同的 2 个词', (await countOf('#wordGrid .word-card')) === 2);
    check('搜索首条命中 ambition', (await textOf('#wordGrid .word-card-word')) === 'ambition');

    await click('[data-open-word="ambition"]');
    await sleep(220);
    check('词卡详情弹窗打开', (await evaluate('document.getElementById("wordDialog").open')) === true);
    check(
      '词卡详情先显示谐音记忆',
      (await textOf('#wordDialogBody .method-hook')) === '俺必胜',
    );
    check(
      '词卡详情显示词性与词义',
      (await textOf('#wordDialogBody .sense-row'))?.includes('雄心') === true,
    );
    check(
      '词卡详情包含例句',
      (await textOf('#wordDialogBody .example-en'))?.includes('ambition') === true,
    );
    await screenshot('word-detail.png');
    await click('#wordDialogClose');
    await sleep(160);

    await click('#clearSearch');
    check('清空搜索后恢复首屏 60 个词', (await countOf('#wordGrid .word-card')) === LIBRARY_PAGE);

    check(
      '词汇页提供谐音与词根方法筛选',
      JSON.stringify(
        await evaluate(
          '[...document.querySelectorAll("[data-filter-method]")].map((button) => button.dataset.filterMethod)',
        ),
      ) === JSON.stringify(['all', 'sound', 'root']),
    );
    await click('[data-filter-method="root"]');
    check(
      '词根筛选只显示词根卡片',
      (await countOf('#wordGrid .method-pill--root')) === LIBRARY_PAGE &&
        (await countOf('#wordGrid .method-pill--sound')) === 0,
    );
    check(
      '词根筛选摘要显示词根数量',
      (await textOf('#librarySummary')) === `找到 ${WORD_STATS.root} 个词 · 显示前 ${LIBRARY_PAGE} 个`,
    );
    await click('[data-filter-method="sound"]');
    check(
      '谐音筛选只显示谐音卡片',
      (await countOf('#wordGrid .method-pill--sound')) === Math.min(WORD_STATS.sound, LIBRARY_PAGE) &&
        (await countOf('#wordGrid .method-pill--root')) === 0,
    );
    check(
      '谐音筛选摘要显示谐音数量',
      (await textOf('#librarySummary')) === `找到 ${WORD_STATS.sound} 个词 · 显示前 ${LIBRARY_PAGE} 个`,
    );
    await click('[data-filter-method="all"]');

    await click('[data-filter-tier="core"]');
    check(
      '核心层级筛选摘要显示核心词数',
      (await textOf('#librarySummary')) ===
        `找到 ${WORD_STATS.tiers.core} 个词 · 显示前 ${LIBRARY_PAGE} 个`,
    );
    await click('[data-filter-tier="all"]');

    await click('[data-filter-status="learning"]');
    check('全新状态筛「学习中」没有结果', (await countOf('#wordGrid .word-card')) === 0);
    check('空结果提供清除筛选按钮', (await countOf('.library-empty [data-clear-filters]')) === 1);
    await click('.library-empty [data-clear-filters]');
    check('清除筛选后恢复首屏 60 个词', (await countOf('#wordGrid .word-card')) === LIBRARY_PAGE);
    check(
      '清除筛选后摘要恢复默认',
      (await textOf('#librarySummary')) === LIBRARY_SUMMARY,
    );

    /* ---------- 设置 ---------- */

    console.log('\n设置');
    await click('.top-nav [data-nav="settings"]');
    await sleep(300);
    check(
      '切到设置视图',
      (await evaluate('document.querySelector("#view-settings").hidden')) === false,
    );
    check('设置页地址带上 #settings', (await evaluate('location.hash')) === '#settings');
    check('设置页展示三步方法', (await countOf('.flow-card')) === 3);
    check('设置页方法标题存在', (await textOf('#methodTitle'))?.includes('先记声音') === true);
    check(
      '默认每日新词选中 10',
      (await evaluate('document.querySelector(\'[data-goal="10"]\').classList.contains("is-active")')) === true,
    );
    check('每日目标共有 20 档', (await countOf('[data-goal]')) === 20);
    check(
      '每日目标从 10 到 200，每 10 个一档',
      JSON.stringify(
        await evaluate(
          '[...document.querySelectorAll("[data-goal]")].map((button) => Number(button.dataset.goal))',
        ),
      ) ===
        JSON.stringify([
          10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200,
        ]),
    );
    check(
      '拼写开关默认关闭',
      (await evaluate('document.getElementById("spellingToggle").checked')) === false,
    );
    check('拼写状态显示未开启', (await textOf('#spellingStateLabel')) === '未开启');
    await checkNoOverflow('设置页');
    await checkNamedButtons('设置页');
    await screenshot('settings-desktop.png', { fullPage: true });

    await click('[data-goal="200"]');
    check('每日目标可以调到 200', (await textOf('#goalHint'))?.includes('200 个新词') === true);
    check(
      '每日目标 200 已写入学习记录',
      JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).settings
        .dailyNewGoal === 200,
    );
    await click('.top-nav [data-nav="home"]');
    await sleep(220);
    check('目标 200 时首页列出 200 个新词', (await textOf('#newRemaining')) === '200');
    check('首页今日目标同步为 200', (await textOf('#statTodayGoal')) === '/ 200');

    await click('.top-nav [data-nav="settings"]');
    await sleep(220);
    await click('[data-goal="10"]');
    check('目标改回 10 后设置立即生效', (await textOf('#goalHint'))?.includes('10 个新词') === true);
    await click('.top-nav [data-nav="home"]');
    await sleep(220);
    check('目标 10 时首页显示 10 个新词', (await textOf('#newRemaining')) === '10');

    /* ---------- 学习：新词先看口诀，再看词义 ---------- */

    console.log('\n学习新词');
    await click('#newBtn');
    await sleep(260);

    check('学习弹窗打开', (await evaluate('document.getElementById("studyDialog").open')) === true);
    check(`第一张新词是 ${FIRST.word}`, (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    check('新词先显示记忆线索', (await methodLeadText()) === expectedLead(FIRST));
    check('新词尚未揭示词义', (await countOf('#studyBody .meaning-panel')) === 0);
    check('揭示词义的按钮存在', (await countOf('#studyActions [data-study-action="reveal"]')) === 1);
    check('新词标题提示记忆线索', (await textOf('#studyTitle')) === STUDY_TITLE_BY_METHOD[FIRST.method]);
    check('本轮进度显示今日新词 0 / 10', (await textOf('#studyProgressText')) === '今日新词 0 / 10');
    await checkStudyLayout('新词第一步');
    await checkNamedButtons('新词第一步');
    await screenshot('study-method.png');
    const methodBeforeReveal = await evaluate(`(() => {
      const panel = document.querySelector('#studyBody .method-panel');
      const hook = document.querySelector('#studyBody .method-hook');
      if (!panel || !hook) return null;
      return {
        height: panel.getBoundingClientRect().height,
        hookSize: parseFloat(getComputedStyle(hook).fontSize),
        compact: panel.classList.contains('method-panel--compact')
      };
    })()`);

    const audioAttemptsBeforeReveal = (await readAudioAttempts()).length;
    await click('[data-study-action="reveal"]');
    await sleep(300);
    const audioAttemptsAfterReveal = await readAudioAttempts();
    const latestRevealAudio = audioAttemptsAfterReveal.at(-1);
    check(
      '揭示词义时自动播放当前单词的本地 WAV',
      audioAttemptsAfterReveal.length > audioAttemptsBeforeReveal &&
        latestRevealAudio?.src?.endsWith(`/assets/audio/${FIRST.word}.wav`) === true,
      JSON.stringify(latestRevealAudio),
    );
    check('揭示词义时的自动朗读已开始', latestRevealAudio?.started === true);
    check('揭示后出现词性词义面板', (await countOf('#studyBody .meaning-panel')) === 1);
    check(
      `揭示后显示 ${FIRST.word} 的词义`,
      (await textOf('#studyBody .sense-row'))?.includes(FIRST_HEAD_MEANING) === true,
    );
    const revealLayout = await evaluate(`(() => {
      const meaning = document.querySelector('#studyBody .meaning-panel');
      const method = document.querySelector('#studyBody .method-panel');
      const hook = document.querySelector('#studyBody .method-hook');
      if (!meaning || !method || !hook) return null;
      return {
        meaningBeforeMethod: Boolean(
          meaning.compareDocumentPosition(method) & Node.DOCUMENT_POSITION_FOLLOWING
        ),
        meaningTop: meaning.getBoundingClientRect().top,
        methodTop: method.getBoundingClientRect().top,
        methodHeight: method.getBoundingClientRect().height,
        hookSize: parseFloat(getComputedStyle(hook).fontSize),
        compact: method.classList.contains('method-panel--compact')
      };
    })()`);
    check(
      '揭示后词义排在记忆线索之前',
      revealLayout?.meaningBeforeMethod === true && revealLayout.meaningTop < revealLayout.methodTop,
      JSON.stringify(revealLayout),
    );
    check(
      '揭示后记忆线索收紧为较小的辅助模块',
      Boolean(methodBeforeReveal) &&
        revealLayout?.compact === true &&
        revealLayout.methodHeight < methodBeforeReveal.height &&
        revealLayout.hookSize < methodBeforeReveal.hookSize,
      JSON.stringify({ before: methodBeforeReveal, after: revealLayout }),
    );
    check('揭示后出现「记住了」按钮', (await countOf('#studyActions [data-study-action="remember"]')) === 1);
    await checkStudyLayout('新词揭示后');
    await screenshot('study-revealed.png');

    await click('[data-study-action="remember"]');
    await sleep(180);
    check('记住后进入下一个新词', (await textOf('#studyBody .study-word-line h3')) === SECOND.word);
    check('下一个新词展示记忆线索', (await methodLeadText()) === expectedLead(SECOND));
    check(
      '下一张新词标题提示对应记忆法',
      (await textOf('#studyTitle')) === STUDY_TITLE_BY_METHOD[SECOND.method],
    );
    check('记住一个词后进度更新为 1 / 10', (await textOf('#studyProgressText')) === '今日新词 1 / 10');

    await click('[data-study-action="reveal"]');
    await sleep(120);
    await click('[data-study-action="later"]');
    await sleep(180);
    check('「稍后再看」会跳到下一张卡', (await textOf('#studyBody .study-word-line h3')) === THIRD.word);
    check('稍后再看不会减少今日新词进度', (await textOf('#studyProgressText')) === '今日新词 1 / 10');
    const learnedStateAfterOne = JSON.parse(
      await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`),
    );
    check('「稍后再看」不会写入学习记录', Object.keys(learnedStateAfterOne.cards).length === 1);
    check(
      '第一张卡被安排在明天复习',
      learnedStateAfterOne.cards[FIRST_ID]?.level === 1 &&
        learnedStateAfterOne.cards[FIRST_ID].dueAt > Date.now(),
    );
    check(
      `${FIRST.word} 进入今日待巩固队列`,
      learnedStateAfterOne.daily[Object.keys(learnedStateAfterOne.daily)[0]].pendingIds.includes(FIRST_ID),
    );

    await click('#studyClose');
    await sleep(260);
    check('关闭学习弹窗后首页剩余 9 个新词', (await textOf('#newRemaining')) === '9');
    check('首页已学数量为 1', (await textOf('#statLearned')) === '1');
    check('首页今日新词数量为 1', (await textOf('#statTodayNew')) === '1');
    check('首页连续学习为 1 天', (await textOf('#statStreak')) === '1');
    check('顶部连续学习提示更新', (await textOf('#topStreak span')) === '连续 1 天');
    check('有待再记词时首页显示 1 个待再记', (await textOf('#newPending')) === '1');
    check('新词按钮变为继续学新词', (await textOf('#newLabel')) === '继续学新词');
    check('新词状态变为进行中', (await textOf('#newState')) === '进行中');
    await checkNoOverflow('学习后首页');

    /* ---------- 复习 ---------- */

    console.log('\n到期复习');
    const dueState = JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`));
    for (const card of Object.values(dueState.cards)) card.dueAt = Date.now() - 60_000;
    await evaluate(`localStorage.setItem(${jsString(STORAGE_KEY)}, ${jsString(JSON.stringify(dueState))}); true`);
    await reload();
    await installAudioProbe();
    check('首页出现 1 张到期复习', (await textOf('#reviewDue')) === '1');
    check('有到期复习时复习按钮为开始复习', (await textOf('#reviewLabel')) === '开始复习');
    check('有到期复习时复习按钮可用', (await evaluate('document.getElementById("reviewBtn").disabled')) === false);
    check('复习状态变为待复习', (await textOf('#reviewState')) === '待复习');

    await click('#reviewBtn');
    await sleep(220);
    check('先出现到期复习而非新词', (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    check('到期复习直接显示四个选项', (await countOf('#studyBody [data-quiz-option]')) === 4);
    check('到期复习不提前展示口诀', (await countOf('#studyBody .method-panel')) === 0);
    check('到期复习标题提示看英文选词义', (await textOf('#studyTitle')) === '看英文，选出词义');
    check(
      '答题阶段操作栏隐藏',
      (await evaluate('document.getElementById("studyActions").hidden')) === true,
    );
    const reviewedOptions = await readQuizOptions();
    check(
      '到期复习的四个选项互不重复',
      reviewedOptions.length === 4 &&
        new Set(reviewedOptions.map((option) => option.text)).size === 4,
      JSON.stringify(reviewedOptions),
    );
    check(
      `到期复习的目标词是 ${FIRST.word}`,
      reviewedOptions.some((option) => option.id === FIRST_ID),
    );
    await checkStudyLayout('到期复习', { actionsHidden: true });
    await screenshot('study-review.png');

    const reviewAudioBefore = (await readAudioAttempts()).length;
    await click(`[data-quiz-option="${FIRST_ID}"]`);
    await sleep(220);
    const reviewAudioAttempts = await readAudioAttempts();
    const latestReviewAudio = reviewAudioAttempts.at(-1);
    check(
      '到期复习答对后自动朗读当前单词',
      reviewAudioAttempts.length > reviewAudioBefore &&
        latestReviewAudio?.src?.endsWith(`/assets/audio/${FIRST.word}.wav`) === true,
      JSON.stringify(latestReviewAudio),
    );
    check('到期复习答对后的自动朗读已开始', latestReviewAudio?.started === true);
    check('答对后显示正确反馈', (await countOf('#studyBody .quiz-feedback.is-correct')) === 1);
    check(
      '答对后正确选项高亮',
      (await evaluate(
        `document.querySelector('[data-quiz-option="${FIRST_ID}"]').classList.contains("is-correct")`,
      )) === true,
    );
    check('答对后四个选项全部锁定', (await countOf('#studyBody .quiz-option[disabled]')) === 4);
    check(
      '答对后操作栏出现下一个',
      (await countOf('#studyActions [data-study-action="next"]')) === 1,
    );
    check(
      '答对后操作栏重新出现',
      (await evaluate('document.getElementById("studyActions").hidden')) === false,
    );
    check('答对后展示口诀解释', (await countOf('#studyBody .method-panel')) === 1);
    const reviewedState = JSON.parse(
      await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`),
    );
    check('答对后卡片升到等级 2', reviewedState.cards[FIRST_ID].level === 2);
    check(
      '每日记录记下复习过的词',
      reviewedState.daily[Object.keys(reviewedState.daily)[0]].reviewedIds.includes(FIRST_ID),
    );
    await checkStudyLayout('到期复习反馈');
    await checkNamedButtons('到期复习反馈');
    await screenshot('study-review-back.png');

    await click('[data-study-action="next"]');
    await sleep(220);
    check('复习会话完成后显示复习完成页', (await countOf('#studyBody .completion')) === 1);
    check('复习完成页标题正确', (await textOf('#studyTitle')) === '到期的词，复习完了。');
    check(
      '复习完成页提供去学新词',
      (await countOf('#studyActions [data-study-action="go-new"]')) === 1,
    );
    await click('#studyClose');
    await sleep(220);
    check('关闭后到期复习清零', (await textOf('#reviewDue')) === '0');
    check('今日已复习数量更新', (await textOf('#reviewMeta')) === '今天已复习 1 个');

    /* ---------- 新词循环：错词进入下一轮 ---------- */

    console.log('\n新词四选一与错词重学');
    await click('#newBtn');
    await sleep(240);
    check('继续学新词会先重学错词', (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    check(
      '重学词标记为再记一次',
      (await textOf('#studyBody .study-step-label')) === '再记一次',
    );

    const roundIds = WORDS.slice(0, 10).map((entry) => entry.id);

    for (let index = 0; index < roundIds.length; index += 1) {
      check(
        `本轮第 ${index + 1} 个学习词是 ${roundIds[index]}`,
        (await textOf('#studyBody .study-word-line h3')) === roundIds[index],
      );
      await click('[data-study-action="reveal"]');
      await sleep(60);
      await click('[data-study-action="remember"]');
      await sleep(90);
    }

    check('学完 10 个新词后没有直接结束', (await countOf('#studyBody .completion')) === 0);
    check('学完 10 个新词后进入四选一巩固', (await countOf('#studyBody [data-quiz-option]')) === 4);
    check('巩固复习标题提示刚学完', (await textOf('#studyTitle')) === '刚学完，趁热再认一遍');
    check('巩固复习从本组第一个词开始', (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    check('巩固阶段进度为今日新词 10 / 10', (await textOf('#studyProgressText')) === '今日新词 10 / 10');
    check(
      '巩固答题前操作栏隐藏',
      (await evaluate('document.getElementById("studyActions").hidden')) === true,
    );
    await checkStudyLayout('巩固问答', { actionsHidden: true });
    await checkNamedButtons('巩固问答');
    await screenshot('study-quiz.png');

    for (let index = 0; index < roundIds.length; index += 1) {
      const currentId = await textOf('#studyBody .study-word-line h3');
      check(`巩固第 ${index + 1} 题是 ${roundIds[index]}`, currentId === roundIds[index]);

      const options = await readQuizOptions();
      check(
        `巩固第 ${index + 1} 题有四个互不重复的选项`,
        options.length === 4 && new Set(options.map((option) => option.text)).size === 4,
        JSON.stringify(options),
      );

      if (index === 0) {
        const wrong = options.find((option) => option.id !== currentId);
        check('巩固第一题存在错误选项', Boolean(wrong));
        const wrongAudioBefore = (await readAudioAttempts()).length;
        await click(`[data-quiz-option="${wrong.id}"]`);
        await sleep(180);
        const wrongAudioAttempts = await readAudioAttempts();
        const latestWrongAudio = wrongAudioAttempts.at(-1);
        check(
          '巩固答错后自动朗读当前单词',
          wrongAudioAttempts.length > wrongAudioBefore &&
            audioPlayedFor(latestWrongAudio, currentId),
          JSON.stringify(latestWrongAudio),
        );
        check('巩固答错后的自动朗读已开始', latestWrongAudio?.started === true);
        check('选错后显示错误反馈', (await countOf('#studyBody .quiz-feedback.is-wrong')) === 1);
        check(
          '选错后正确选项仍然高亮',
          (await evaluate(
            `document.querySelector('[data-quiz-option="${currentId}"]').classList.contains('is-correct')`,
          )) === true,
        );
        check(
          '选错后所选项被标红',
          (await evaluate(
            `document.querySelector('[data-quiz-option="${wrong.id}"]').classList.contains('is-wrong')`,
          )) === true,
        );
        check(
          '选错后提示会进入下一轮',
          (await textOf('#studyBody .quiz-feedback-schedule'))?.includes('下一轮') === true,
        );
        check(
          '选错后仍可继续下一题',
          (await countOf('#studyActions [data-study-action="next"]')) === 1,
        );
        await screenshot('study-quiz-feedback.png');
        await click('[data-study-action="next"]');
        await sleep(160);
        check(
          '答错后记录进入待巩固队列',
          JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).daily[
            Object.keys(
              JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).daily,
            )[0]
          ].pendingIds.includes(currentId),
        );
      } else {
        const correctAudioBefore = (await readAudioAttempts()).length;
        await click(`[data-quiz-option="${currentId}"]`);
        await sleep(130);
        const correctAudioAttempts = await readAudioAttempts();
        const latestCorrectAudio = correctAudioAttempts.at(-1);
        check(
          `巩固第 ${index + 1} 题答对后自动朗读当前单词`,
          correctAudioAttempts.length > correctAudioBefore &&
            audioPlayedFor(latestCorrectAudio, currentId),
          JSON.stringify(latestCorrectAudio),
        );
        check(
          `巩固第 ${index + 1} 题答对后的自动朗读已开始`,
          latestCorrectAudio?.started === true,
        );
        check(
          `巩固第 ${index + 1} 题答对`,
          (await countOf('#studyBody .quiz-feedback.is-correct')) === 1,
        );
        await click('[data-study-action="next"]');
        await sleep(150);
      }
    }

    check('全部答对 9 题后仍有 1 个错词', (await textOf('#newPending')) === '1');
    check('错词自动进入下一轮', (await countOf('#studyBody .completion')) === 0);
    check('下一轮从错词开始', (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    check('下一轮仍是再记一次', (await textOf('#studyBody .study-step-label')) === '再记一次');
    check('下一轮标题显示第 3 轮', (await textOf('#studyKicker'))?.includes('第 3 轮') === true);

    await click('[data-study-action="reveal"]');
    await sleep(60);
    await click('[data-study-action="remember"]');
    await sleep(90);
    check('错词重学后进入四选一', (await countOf('#studyBody [data-quiz-option]')) === 4);
    check('错词四选一目标正确', (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    await click(`[data-quiz-option="${FIRST_ID}"]`);
    await sleep(150);
    check('错词答对显示正确反馈', (await countOf('#studyBody .quiz-feedback.is-correct')) === 1);
    check(
      '最后一题按钮为完成本轮',
      (await textOf('#studyActions [data-study-action="next"]'))?.includes('完成本轮') === true,
    );
    await click('[data-study-action="next"]');
    await sleep(220);
    check('完成 10 个新词后显示新词完成页', (await countOf('#studyBody .completion')) === 1);
    check('新词完成页标题正确', (await textOf('#studyTitle')) === '今天的新词，学完了。');
    check(
      '新词完成页统计显示 10 个新词',
      (await textOf('#studyBody .completion-stats'))?.includes('10') === true,
    );
    check(
      '新词完成页统计显示四选一 11 题答对 10 题',
      (await textOf('#studyBody .completion-stats'))?.includes('10 / 11') === true,
    );
    check('新词完成页提供回到首页', (await countOf('#studyActions [data-study-action="finish"]')) === 1);
    await checkStudyLayout('新词完成页');
    await checkNamedButtons('新词完成页');
    await screenshot('study-complete.png');
    await click('[data-study-action="finish"]');
    await sleep(220);
    check('新词完成后首页剩余 0 个新词', (await textOf('#newRemaining')) === '0');
    check('新词完成后按钮禁用并显示已完成', (await textOf('#newLabel')) === '今日新词已完成');
    check('新词完成后按钮确实禁用', (await evaluate('document.getElementById("newBtn").disabled')) === true);
    check('新词完成后状态为已完成', (await textOf('#newState')) === '已完成');
    await checkNoOverflow('新词完成后首页');

    /* ---------- 拼写设置与拼写流程 ---------- */

    console.log('\n拼写设置与拼写');
    await click('.top-nav [data-nav="settings"]');
    await sleep(220);
    await click('#spellingToggle');
    await sleep(180);
    check('拼写开关可以开启', (await evaluate('document.getElementById("spellingToggle").checked')) === true);
    check('拼写状态显示已开启', (await textOf('#spellingStateLabel')) === '已开启');
    check(
      '拼写设置写入学习记录',
      JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).settings
        .spellingEnabled === true,
    );

    await click('.top-nav [data-nav="home"]');
    await sleep(220);
    check('开启拼写后首页提示拼写待完成', (await textOf('#newState')) === '拼写待完成');
    check('开启拼写后按钮变为开始拼写', (await textOf('#newLabel')) === '开始拼写');
    check('开启拼写后按钮可用', (await evaluate('document.getElementById("newBtn").disabled')) === false);
    check(
      '首页说明还有 10 个词待拼写',
      (await textOf('#newFoot'))?.includes('还有 10 个词待拼写') === true,
    );

    await click('#newBtn');
    await sleep(240);
    check('拼写弹窗打开', (await evaluate('document.getElementById("studyDialog").open')) === true);
    check('拼写标题提示看词性和词义', (await textOf('#studyTitle')) === '看词性和词义，拼出单词');
    check('拼写从当日第一个新词开始', (await evaluate('document.getElementById("studyBody").dataset.wordId')) === FIRST_ID);
    check(
      '拼写提示显示词性和词义',
      (await textOf('#studyBody .spelling-prompt'))?.includes(FIRST_HEAD_MEANING) === true &&
        (await textOf('#studyBody .spelling-prompt'))?.includes(FIRST.senses[0].pos) === true,
    );
    check(
      '拼写提示显示字母数量',
      (await textOf('#studyBody .spelling-length'))?.includes(`${FIRST.word.length} 个字母`) === true,
    );
    check('拼写输入框存在', (await countOf('#studyBody #spellInput')) === 1);
    check('拼写进度还剩 10 个词', (await textOf('#studyProgressText')) === '还剩 10 个词');
    check(
      '拼写输入框自动获得焦点',
      (await evaluate('document.activeElement?.id')) === 'spellInput',
    );
    await checkStudyLayout('拼写输入');
    await checkNamedButtons('拼写输入');
    await screenshot('study-spelling.png');

    await setInput('#spellInput', FIRST.word.slice(0, -1));
    await click('[data-study-action="spell-check"]');
    await sleep(180);
    check('拼错显示错误反馈', (await countOf('#studyBody .quiz-feedback.is-wrong')) === 1);
    check(
      '拼错后显示正确拼写',
      (await textOf('#studyBody .quiz-feedback-answer'))?.includes(FIRST.word) === true,
    );
    check(
      '拼错后出现再拼一次按钮',
      (await countOf('#studyActions [data-study-action="spell-retry"]')) === 1,
    );
    check(
      '拼错不会记入完成列表',
      JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).daily[
        Object.keys(
          JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).daily,
        )[0]
      ].spellingIds.length === 0,
    );
    await screenshot('study-spelling-wrong.png');
    await click('[data-study-action="spell-retry"]');
    await sleep(160);
    check('再拼一次回到输入状态', (await countOf('#studyBody #spellInput')) === 1);

    await setInput('#spellInput', FIRST.word);
    await click('[data-study-action="spell-check"]');
    await sleep(180);
    check('拼对显示正确反馈', (await textOf('#studyBody .quiz-feedback-title')) === '拼写正确');
    check(
      '拼对后出现下一个按钮',
      (await countOf('#studyActions [data-study-action="next"]')) === 1,
    );
    check(
      '拼对后记入当日拼写完成列表',
      JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).daily[
        Object.keys(
          JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).daily,
        )[0]
      ].spellingIds.includes(FIRST_ID) === true,
    );
    await click('[data-study-action="next"]');
    await sleep(160);
    check('拼对后进入下一个词', (await evaluate('document.getElementById("studyBody").dataset.wordId')) === SECOND.id);
    check('拼写进度更新为还剩 9 个词', (await textOf('#studyProgressText')) === '还剩 9 个词');

    const spellingIds = WORDS.slice(1, 10).map((entry) => entry.id);
    for (let index = 0; index < spellingIds.length; index += 1) {
      const word = spellingIds[index];
      check(`第 ${index + 2} 个拼写词是 ${word}`, (await evaluate('document.getElementById("studyBody").dataset.wordId')) === word);
      await setInput('#spellInput', word);
      await click('[data-study-action="spell-check"]');
      await sleep(110);
      check(`第 ${index + 2} 个词拼写正确`, (await textOf('#studyBody .quiz-feedback-title')) === '拼写正确');
      if (index === spellingIds.length - 1) {
        check(
          '最后一个拼写按钮为完成拼写',
          (await textOf('#studyActions [data-study-action="next"]'))?.includes('完成拼写') === true,
        );
      }
      await click('[data-study-action="next"]');
      await sleep(120);
    }

    check('完成拼写后显示拼写完成页', (await countOf('#studyBody .completion')) === 1);
    check('拼写完成页标题正确', (await textOf('#studyTitle')) === '今天的拼写，也收好了。');
    check(
      '拼写完成页统计显示 10 个词拼写正确',
      (await textOf('#studyBody .completion-stats'))?.includes('10') === true &&
        (await textOf('#studyBody .completion-stats'))?.includes('个词拼写正确') === true,
    );
    await checkStudyLayout('拼写完成页');
    await checkNamedButtons('拼写完成页');
    await screenshot('study-spelling-complete.png');
    await click('[data-study-action="finish"]');
    await sleep(220);
    check('拼写完成后首页新词按钮保持已完成', (await textOf('#newLabel')) === '今日新词已完成');
    check('拼写完成后首页状态为已完成', (await textOf('#newState')) === '已完成');
    check(
      '拼写完成后首页说明今天的新词计划完成',
      (await textOf('#newFoot'))?.includes('今天的新词计划完成了') === true,
    );
    await checkNoOverflow('拼写完成后首页');

    /* ---------- 重置与手机 ---------- */

    console.log('\n重置');
    await click('.top-nav [data-nav="settings"]');
    await sleep(220);
    await click('#resetBtn');
    check('清空确认弹窗打开', (await evaluate('document.getElementById("confirmDialog").open')) === true);
    await click('#confirmCancel');
    check('取消后确认弹窗关闭', (await evaluate('document.getElementById("confirmDialog").open')) === false);
    await click('#resetBtn');
    await click('#confirmOk');
    await sleep(220);
    check(
      '确认清空后本地记录移除',
      (await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)) === null,
    );
    check('清空后每日目标回到 10', (await textOf('#goalHint'))?.includes('10 个新词') === true);
    check(
      '清空后拼写开关回到关闭',
      (await evaluate('document.getElementById("spellingToggle").checked')) === false,
    );
    check('清空后拼写状态回到未开启', (await textOf('#spellingStateLabel')) === '未开启');

    /* ---------- 手机 ---------- */

    console.log('\n手机 · 390 × 844');
    await setDevice(390, 844, 2, true);
    await navigate(`${BASE_URL}/#home`);
    await sleep(300);

    check('手机宽度为 390', (await evaluate('window.innerWidth')) === 390);
    check(
      '手机隐藏顶部导航',
      (await evaluate('getComputedStyle(document.querySelector(".top-nav")).display')) === 'none',
    );
    check(
      '手机显示底部导航',
      (await evaluate('getComputedStyle(document.querySelector(".tabbar")).display')) === 'flex',
    );
    check('手机首页标题可见', (await textOf('#todayTitle'))?.includes('替你记住') === true);
    check('手机首页显示 10 个新词', (await textOf('#newRemaining')) === '10');
    await checkNoOverflow('手机首页');
    await checkNamedButtons('手机首页');
    await checkMajorOverlap('手机首页');
    await screenshot('home-mobile.png');

    await click('.tabbar [data-nav="vocabulary"]');
    await sleep(300);
    check('手机词汇显示 60 个词', (await countOf('#wordGrid .word-card')) === LIBRARY_PAGE);
    await checkNoOverflow('手机词汇');
    await screenshot('library-mobile.png');

    await click(`[data-open-word="${FIRST_ID}"]`);
    await sleep(220);
    check('手机词卡弹窗打开', (await evaluate('document.getElementById("wordDialog").open')) === true);
    const mobileDialog = await evaluate(`(() => {
      const box = document.getElementById('wordDialog').getBoundingClientRect();
      return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: window.innerWidth, height: window.innerHeight };
    })()`);
    check(
      '手机词卡弹窗没有超出屏幕',
      mobileDialog.left >= -1 &&
        mobileDialog.right <= mobileDialog.width + 1 &&
        mobileDialog.top >= -1 &&
        mobileDialog.bottom <= mobileDialog.height + 1,
      JSON.stringify(mobileDialog),
    );
    await screenshot('word-detail-mobile.png');
    await click('#wordDialogClose');

    await click('.tabbar [data-nav="settings"]');
    await sleep(240);
    check(
      '手机设置页展示 20 档每日目标',
      (await countOf('[data-goal]')) === 20,
    );
    await checkNoOverflow('手机设置页');
    await checkNamedButtons('手机设置页');
    await screenshot('settings-mobile.png', { fullPage: true });

    await click('.tabbar [data-nav="home"]');
    await sleep(220);
    await click('#newBtn');
    await sleep(260);
    check('手机学习弹窗打开', (await evaluate('document.getElementById("studyDialog").open')) === true);
    check('手机新词仍先显示口诀', (await countOf('#studyBody .method-hook')) === 1);
    await checkStudyLayout('手机新词第一步');
    await checkNamedButtons('手机新词第一步');
    await screenshot('study-mobile.png');

    await click('[data-study-action="reveal"]');
    await sleep(180);
    check('手机揭示后出现词义', (await countOf('#studyBody .meaning-panel')) === 1);
    await checkStudyLayout('手机新词揭示后');
    await screenshot('study-mobile-revealed.png');
    await click('#studyClose');
    await sleep(220);

    console.log('\n手机 · 复习问答');
    const mobileReviewState = {
      version: 1,
      cards: {
        [FIRST_ID]: {
          level: 1,
          dueAt: Date.now() - 60_000,
          learnedAt: Date.now() - 86_400_000,
          lastReviewedAt: Date.now() - 86_400_000,
          reps: 0,
          lapses: 0,
        },
      },
      daily: {},
      streak: { current: 1, longest: 1, lastDay: null },
      settings: { dailyNewGoal: 10, spellingEnabled: false },
    };
    await evaluate(
      `localStorage.setItem(${jsString(STORAGE_KEY)}, ${jsString(JSON.stringify(mobileReviewState))}); true`,
    );
    await reload();
    check('手机首页显示 1 张到期复习', (await textOf('#reviewDue')) === '1');
    await click('#reviewBtn');
    await sleep(240);
    check('手机复习从到期卡开始', (await textOf('#studyBody .study-word-line h3')) === FIRST.word);
    check('手机复习直接显示四个选项', (await countOf('#studyBody [data-quiz-option]')) === 4);
    check('手机复习不提前展示口诀', (await countOf('#studyBody .method-panel')) === 0);
    check('手机复习标题为看英文选词义', (await textOf('#studyTitle')) === '看英文，选出词义');
    const mobileOptions = await readQuizOptions();
    check(
      '手机复习选项互不重复',
      mobileOptions.length === 4 &&
        new Set(mobileOptions.map((option) => option.text)).size === 4,
    );
    await checkStudyLayout('手机复习问答', { actionsHidden: true });
    await checkNamedButtons('手机复习问答');
    await screenshot('study-review-mobile.png');

    await click(`[data-quiz-option="${FIRST_ID}"]`);
    await sleep(220);
    check('手机复习答对后显示正确反馈', (await countOf('#studyBody .quiz-feedback.is-correct')) === 1);
    check(
      '手机复习答对后卡片升到等级 2',
      JSON.parse(await evaluate(`localStorage.getItem(${jsString(STORAGE_KEY)})`)).cards[FIRST_ID]
        .level === 2,
    );
    await checkStudyLayout('手机复习反馈');
    await checkNamedButtons('手机复习反馈');
    await screenshot('study-review-mobile-feedback.png');
    await click('#studyClose');
    await sleep(200);
    await evaluate(`localStorage.removeItem(${jsString(STORAGE_KEY)}); true`);
    await reload();

    /* ---------- 其他宽度 ---------- */

    console.log('\n其他宽度 · 320 / 768 / 1024');
    for (const [width, height] of [
      [320, 760],
      [768, 900],
      [1024, 900],
    ]) {
      await setDevice(width, height, 1, false);
      await navigate(`${BASE_URL}/#home`);
      await sleep(350);
      await checkNoOverflow(`宽度 ${width} 首页`);
      await checkMajorOverlap(`宽度 ${width} 首页`);
      await clickVisibleNav('vocabulary');
      await checkNoOverflow(`宽度 ${width} 词汇`);
      await clickVisibleNav('settings');
      await checkNoOverflow(`宽度 ${width} 设置页`);
    }

    /* ---------- 收尾 ---------- */

    check('整个流程没有页面脚本错误', consoleErrors.length === 0, consoleErrors.join(' | '));

    console.log('\n全部通过。');
  } catch (error) {
    fatalError = error?.message || String(error);
    console.error(`\n验收失败：${fatalError}`);
  } finally {
    if (pageCdp) {
      const sw = await (async () => {
        try {
          return await evaluate(
            'navigator.serviceWorker ? Promise.race([navigator.serviceWorker.ready.then((registration) => ({ scope: registration.scope, active: Boolean(registration.active) })), new Promise((resolve) => setTimeout(() => resolve(null), 8000))]) : null',
          );
        } catch {
          return null;
        }
      })();
      if (sw) {
        checks.push({ name: 'Service Worker 已激活', ok: Boolean(sw.active) });
        console.log(`  ✓ Service Worker 已激活（${sw.scope}）`);
      }
    }

    try {
      await writeFile(
        REPORT_PATH,
        JSON.stringify(
          {
            ok: !fatalError,
            baseUrl: BASE_URL,
            executedAt: new Date().toISOString(),
            checks,
            screenshots,
            consoleErrors,
            fatalError,
          },
          null,
          2,
        ),
        'utf8',
      );
    } catch {
      // 报告写不出来不掩盖真正的验收失败。
    }

    if (browserCdp) await browserCdp.send('Browser.close').catch(() => {});
    await sleep(350);
    if (browserInfo?.child) browserInfo.child.kill();
    if (browserInfo?.profileDir) {
      await rm(browserInfo.profileDir, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 150,
      }).catch(() => {});
    }
  }

  if (fatalError) process.exitCode = 1;
}

await main();
