/**
 * 《四季庭院》浏览器端到端检查。
 *
 * 使用本机 Chrome 的无头模式 + DevTools Protocol，不依赖 Playwright。
 * 运行前请先启动本地服务器：
 *   node scripts/serve.mjs
 * 然后（Chrome 需要正常启动权限）：
 *   node scripts/browser-check.mjs
 *
 * 脚本会真实点击界面、完整通关四季、检查存档与响应式布局，
 * 并在 docs/screenshots 下生成截图；报告写到 docs/qa-report.json。
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SEASONS, SEASON_BY_ID } from '../src/game-data.js';
import { SOLUTION_ROWS, SYMBOLS } from '../tests/solution-layouts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const REPORT_PATH = path.join(ROOT, 'docs', 'qa-report.json');
const BASE_URL = process.env.GAME_URL || 'http://127.0.0.1:4173';
const DEBUG_PORT = Number(process.env.CHROME_DEBUG_PORT || 9333);
const CHROME =
  process.env.CHROME_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].find((candidate) => {
    try {
      execFileSync('cmd', ['/c', 'if', 'exist', `"${candidate}"`, 'exit', '0'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  });

const report = {
  startedAt: new Date().toISOString(),
  baseUrl: BASE_URL,
  steps: [],
  checks: [],
  screenshots: [],
  consoleErrors: [],
  pageErrors: [],
  badResponses: [],
  offlineCheck: null,
  passed: false,
};

const consoleErrors = [];
const pageErrors = [];
const badResponses = [];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function check(condition, message, details) {
  report.checks.push({ ok: Boolean(condition), message, details: details ?? null });
  if (condition) {
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ✗ ${message}`);
    if (details !== undefined) console.error('    ', JSON.stringify(details));
    throw new Error(message);
  }
}

function step(name) {
  console.log(`\n▶ ${name}`);
  report.steps.push({ name, at: new Date().toISOString() });
}

class CDP {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.nextId = 1;
    this.pending = new Map();
    this.handlers = new Map();
    this.ws = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (event) => reject(new Error(`WebSocket 连接失败：${event.message ?? ''}`)));
      this.ws.addEventListener('message', (event) => {
        const message = JSON.parse(event.data);
        if (message.id) {
          const waiter = this.pending.get(message.id);
          if (!waiter) return;
          this.pending.delete(message.id);
          if (message.error) waiter.reject(new Error(`${waiter.method}: ${message.error.message}`));
          else waiter.resolve(message.result);
          return;
        }
        const listeners = this.handlers.get(message.method);
        if (listeners) {
          for (const listener of listeners) listener(message.params);
        }
      });
      this.ws.addEventListener('close', () => {
        for (const waiter of this.pending.values()) waiter.reject(new Error('CDP 连接已关闭'));
        this.pending.clear();
      });
    });
  }

  send(method, params = {}) {
    const id = this.nextId;
    this.nextId += 1;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    if (!this.handlers.has(method)) this.handlers.set(method, new Set());
    this.handlers.get(method).add(handler);
  }

  once(method, timeoutMs = 15000) {
    return new Promise((resolve, reject) => {
      const handler = (params) => {
        clearTimeout(timer);
        this.handlers.get(method).delete(handler);
        resolve(params);
      };
      const timer = setTimeout(() => {
        this.handlers.get(method)?.delete(handler);
        reject(new Error(`等待事件超时：${method}`));
      }, timeoutMs);
      this.on(method, handler);
    });
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // 忽略关闭错误。
    }
  }
}

let cdp;

async function evaluate(expression, { awaitPromise = true } = {}) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    const description =
      result.exceptionDetails.exception?.description ||
      result.exceptionDetails.text ||
      '页面脚本执行异常';
    throw new Error(description);
  }
  return result.result.value;
}

async function waitFor(expression, timeout = 8000, interval = 100) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      if (await evaluate(`Boolean(${expression})`)) return true;
    } catch {
      // 页面可能正在导航或重绘，继续等。
    }
    await sleep(interval);
  }
  throw new Error(`等待超时：${expression}`);
}

async function setViewport(width, height, mobile = false) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: mobile ? 2 : 1,
    mobile,
  });
}

async function navigate(url) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;
  await waitFor("document.readyState === 'complete'", 8000);
}

async function reload() {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.reload', { ignoreCache: true });
  await loaded;
  await waitFor("document.readyState === 'complete' && !!document.querySelector('#titlePrimary')", 10000);
}

async function screenshot(name, { settle = 350 } = {}) {
  await sleep(settle);
  await evaluate("window.scrollTo({ top: 0, left: 0, behavior: 'instant' })");
  await sleep(80);
  const result = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  const file = path.join(SHOTS, `${name}.png`);
  await writeFile(file, Buffer.from(result.data, 'base64'));
  report.screenshots.push(path.relative(ROOT, file).replaceAll('\\', '/'));
  console.log(`  · 截图 ${name}.png`);
}

async function realClick(selector, { timeout = 5000 } = {}) {
  await waitFor(
    `document.querySelector(${JSON.stringify(selector)}) && document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect().width > 0`,
    timeout,
  );
  const probe = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    return {
      x, y, w: r.width, h: r.height,
      hitTag: hit ? hit.tagName : null,
      hitAction: hit?.closest?.('[data-action]')?.dataset.action ?? null,
      hitId: hit?.id ?? null,
      hitText: hit ? (hit.innerText || '').replace(/\\s+/g, ' ').slice(0, 80) : null,
      inside: hit ? (hit === el || el.contains(hit) || hit.closest?.('[data-action]') === el) : false,
    };
  })()`);
  if (!probe || probe.w <= 0 || probe.h <= 0) throw new Error(`找不到可点击的元素：${selector}`);
  if (!probe.inside) {
    throw new Error(
      `点击被遮挡：${selector}（目标 ${probe.w.toFixed(0)}×${probe.h.toFixed(0)}，实际命中 <${probe.hitTag}> action=${probe.hitAction} id=${probe.hitId}，text=${probe.hitText}）`,
    );
  }
  const point = probe;
  if (!point || point.w <= 0 || point.h <= 0) throw new Error(`找不到可点击的元素：${selector}`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: point.x, y: point.y });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: point.x,
    y: point.y,
    button: 'left',
    buttons: 1,
    clickCount: 1,
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: point.x,
    y: point.y,
    button: 'left',
    buttons: 0,
    clickCount: 1,
  });
  await sleep(140);
}

async function jsClick(selector) {
  await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('元素不存在：' + ${JSON.stringify(selector)}); el.click(); })()`);
  await sleep(140);
}

async function readSave() {
  return evaluate("JSON.parse(localStorage.getItem('four-seasons-courtyard.save.v1') || 'null')");
}

function assetUrl(pathname) {
  return `${BASE_URL}${pathname}`;
}

async function ensureFreshStart() {
  await navigate(assetUrl('/?nosw=1'));
  await waitFor("document.querySelector('#titlePrimary')?.dataset.mode", 10000);
  await evaluate('localStorage.clear()');
  await reload();
  await waitFor("!!document.querySelector('#titleArt svg') && document.querySelector('#titlePrimary').dataset.mode === 'new'", 10000);
}

async function beginNewGameFromCover() {
  await realClick('#titlePrimary');
  await waitFor("document.querySelector('#introDialog')?.open && document.querySelector('[data-action=\"start-season\"]')", 5000);
  await sleep(200);
}

async function closeIntro() {
  await realClick('[data-action="start-season"]');
  await waitFor("!document.querySelector('#introDialog')?.open", 5000);
  await waitFor("document.querySelectorAll('.seed-card').length > 0", 5000);
  await sleep(200);
}

async function playSolution(seasonId, { seedControl = '.seed-card' } = {}) {
  const season = SEASON_BY_ID[seasonId];
  const rows = SOLUTION_ROWS[seasonId];
  const symbolById = Object.fromEntries(Object.entries(SYMBOLS).map(([symbol, id]) => [id, symbol]));

  for (const plantId of Object.keys(season.seeds)) {
    const symbol = symbolById[plantId];
    const indices = [];
    rows.forEach((row, rowIndex) => {
      [...row].forEach((char, colIndex) => {
        if (char === symbol) indices.push(rowIndex * 5 + colIndex);
      });
    });
    if (!indices.length) continue;

    await realClick(`${seedControl}[data-seed="${plantId}"]`);
    await waitFor(`document.querySelector('${seedControl}[data-seed="${plantId}"]')?.classList.contains('is-selected')`, 3000);
    for (const index of indices) {
      await realClick(`#garden .cell[data-index="${index}"]`);
      await sleep(80);
    }
  }

  await waitFor("document.querySelectorAll('.order-card.is-complete').length === 2", 5000);
  const save = await readSave();
  check(
    save && save.seasonId === seasonId && save.planted.filter(Boolean).length === Object.values(season.seeds).reduce((a, b) => a + b, 0),
    `${season.title} 的全部种子已种下并由存档记录`,
  );
  return save;
}

async function settleAndAdvanceToNext() {
  const leavingSeasonId = (await readSave()).seasonId;
  await realClick('[data-action="settle"]');
  await waitFor("document.querySelector('#settleDialog')?.open", 5000);
  const settleText = await evaluate("document.querySelector('#settleDialog').innerText");
  check(settleText.includes('已收下') && settleText.includes('走进'), '结算对话框显示“已收下”与下一季按钮');
  await screenshot(`settlement-${leavingSeasonId}`, { settle: 250 });
  await realClick('#settleDialog [data-action="settle-next"]');
  await waitFor("document.querySelector('#introDialog')?.open", 5000);
  const introText = await evaluate("document.querySelector('#introDialog').innerText");
  const nextSeason = SEASONS[(await readSave()).seasonIndex];
  check(introText.includes(nextSeason.title), `季节切换为 ${nextSeason.title}`);
  await closeIntro();
}

function checkNoOverflow(label) {
  return evaluate(`({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, bodyScrollWidth: document.body.scrollWidth })`).then(
    (metrics) => {
      check(
        metrics.scrollWidth <= metrics.width + 1 && metrics.bodyScrollWidth <= metrics.width + 1,
        `${label}没有横向溢出（视口 ${metrics.width}px）`,
        metrics,
      );
    },
  );
}

async function getLayoutSnapshot(label) {
  const snapshot = await evaluate(`(() => {
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; };
    return {
      viewport: { w: innerWidth, h: innerHeight },
      title: rect('.title-copy'),
      titleArt: rect('.title-art-wrap'),
      titleName: rect('.title-name'),
      topbar: rect('.topbar'),
      banner: rect('.season-banner'),
      garden: rect('#garden'),
      side: rect('.side-column'),
      seeds: rect('#seedList'),
      cell: rect('#garden .cell'),
      settlement: rect('[data-action="settle"]'),
      dock: rect('#seedDock'),
      scrollY: window.scrollY,
    };
  })()`);
  report.checks.push({ ok: true, message: `${label}布局快照`, details: snapshot });
  return snapshot;
}

async function main() {
  console.log('四季庭院 · 浏览器验收');
  console.log(`Chrome: ${CHROME || '未找到'}`);
  if (!CHROME) throw new Error('找不到 Chrome 或 Edge，请设置 CHROME_PATH。');

  await rm(SHOTS, { recursive: true, force: true });
  await mkdir(SHOTS, { recursive: true });
  const profileDir = await mkdtemp(path.join(os.tmpdir(), 'siji-browser-'));
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${profileDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--disable-extensions',
      '--disable-background-networking',
      '--window-size=1440,1000',
      '--force-device-scale-factor=1',
      'about:blank',
    ],
    { stdio: 'ignore', windowsHide: true },
  );

  try {
    let targets = null;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      try {
        const response = await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`);
        if (response.ok) {
          targets = await response.json();
          const page = targets.find((target) => target.type === 'page');
          if (page?.webSocketDebuggerUrl) break;
        }
      } catch {
        // Chrome 还在启动。
      }
      await sleep(200);
    }
    const pageTarget = targets?.find((target) => target.type === 'page');
    if (!pageTarget) throw new Error('Chrome 没有打开可调试的页面。');

    cdp = new CDP(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Network.enable');

    cdp.on('Runtime.exceptionThrown', (params) => {
      const entry = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || '未知页面异常';
      pageErrors.push(entry);
    });
    cdp.on('Log.entryAdded', (params) => {
      const entry = params.entry;
      if (entry?.level === 'error') consoleErrors.push(`${entry.text}${entry.url ? ` (${entry.url})` : ''}`);
    });
    cdp.on('Network.responseReceived', (params) => {
      if (params.response.status >= 400) badResponses.push({ status: params.response.status, url: params.response.url });
    });

    await setViewport(1440, 1000, false);
    await ensureFreshStart();
    await screenshot('title-desktop', { settle: 1100 });

    step('1. 封面与基础布局（桌面）');
    const titleSnapshot = await getLayoutSnapshot('封面');
    check(
      titleSnapshot.titleArt?.x > titleSnapshot.title?.x + 80,
      '封面的文字与右侧庭院插画并排呈现',
      titleSnapshot,
    );
    check(titleSnapshot.titleName.w <= titleSnapshot.title.w + 2, '标题“四季庭院”没有超出文字栏');
    await checkNoOverflow('封面');

    step('2. 开始新游戏与季节开场');
    await beginNewGameFromCover();
    const introText = await evaluate("document.querySelector('#introDialog').innerText");
    check(introText.includes('春 · 细雨') && introText.includes('开始这一季'), '春季开场对话框出现');
    await screenshot('intro-spring', { settle: 300 });
    await closeIntro();
    await waitFor("document.querySelectorAll('.seed-card').length === 4 && document.querySelectorAll('#garden .cell').length === 25", 5000);
    const initialSave = await readSave();
    check(initialSave.seasonId === 'spring' && initialSave.planted.every((item) => item === null), '新游戏存档为春季、空庭院');
    check(initialSave.introsSeen.includes('spring'), '春季开场已记录为看过');

    step('3. 春季庭院：读取布局并种下解');
    const springLayout = await getLayoutSnapshot('初春');
    check(springLayout.garden.w >= 380, '桌面端庭院棋盘宽度充足', springLayout.garden.w);
    check(springLayout.side.x >= springLayout.garden.x + springLayout.garden.w - 2, '种子篮与来信位于棋盘右侧');
    await screenshot('garden-spring-empty', { settle: 300 });
    await playSolution('spring');
    const springOrders = await evaluate("document.querySelectorAll('.order-card.is-complete').length");
    check(springOrders === 2, '春季两封花灵来信都已完成');
    const springHarmony = await evaluate("document.querySelector('#harmonyValue').textContent");
    check(Number(springHarmony) === 24, `春季示范布局的庭院生机为 24（实际 ${springHarmony}）`);
    const settleReady = await evaluate("document.querySelector('[data-action=\"settle\"]').classList.contains('is-ready')");
    check(settleReady, '全部来信完成后“收下这一季”按钮进入 ready 状态');
    await sleep(2600);
    await screenshot('garden-spring-solved', { settle: 300 });

    step('4. 进度保存与继续游戏');
    await reload();
    await waitFor("document.querySelector('#titlePrimary')?.dataset.mode === 'continue'", 5000);
    const titleButtonText = await evaluate("document.querySelector('#titlePrimaryText').textContent");
    check(titleButtonText.includes('继续'), '刷新后封面出现“继续照料小院”');
    await realClick('#titlePrimary');
    await waitFor("!document.querySelector('#app').hidden && document.querySelectorAll('#garden .cell.is-planted').length === 7", 5000);
    check(!(await evaluate("document.querySelector('#introDialog')?.open")), '继续游戏不会重复春季开场');
    check((await evaluate("document.querySelectorAll('.order-card.is-complete').length")) === 2, '刷新后春季订单完成状态保留');

    step('5. 植物详情、移栽与帮助/图鉴/日记');
    await realClick('#garden .cell[data-index="16"]');
    await waitFor("document.querySelector('#plantDialog')?.open", 5000);
    const plantText = await evaluate("document.querySelector('#plantDialog').innerText");
    check(plantText.includes('蕨') && plantText.includes('预计收成') && plantText.includes('单株生机'), '点击植物会打开详情面板');
    await screenshot('plant-detail', { settle: 220 });
    await realClick('#plantDialog [data-action="transplant"]');
    await waitFor("!document.querySelector('#plantDialog')?.open", 5000);
    let saveAfterMove = await readSave();
    check(saveAfterMove.planted[16] === null && saveAfterMove.seeds.fern === 1 && saveAfterMove.transplantsLeft === 1, '移栽会清空土地、退回种子并消耗一次移栽机会');
    await realClick('.seed-card[data-seed="fern"]');
    await realClick('#garden .cell[data-index="16"]');
    saveAfterMove = await readSave();
    check(saveAfterMove.planted[16] === 'fern' && saveAfterMove.transplantsLeft === 1, '蕨可以重新种回原位');

    await realClick('[data-action="open-help"]');
    await waitFor("document.querySelector('#helpDialog')?.open", 5000);
    const helpText = await evaluate("document.querySelector('#helpDialog').innerText");
    check(helpText.includes('怎么玩') && helpText.includes('收成') && helpText.includes('生机'), '玩法说明内容完整');
    await screenshot('help', { settle: 220 });
    await realClick('#helpDialog [data-action="close-dialog"]');
    await waitFor("!document.querySelector('#helpDialog')?.open", 3000);

    await realClick('[data-action="open-codex"]');
    await waitFor("document.querySelector('#codexDialog')?.open", 5000);
    const codexText = await evaluate("document.querySelector('#codexDialog').innerText");
    check(codexText.includes('已经认识 4 / 8 位') && codexText.includes('薄荷') && codexText.includes('还未相遇'), '春季图鉴显示 4/8 已认识、4 位未解锁');
    await screenshot('codex', { settle: 220 });
    await realClick('#codexDialog [data-action="close-dialog"]');
    await waitFor("!document.querySelector('#codexDialog')?.open", 3000);

    await realClick('[data-action="open-journal"]');
    await waitFor("document.querySelector('#journalDialog')?.open", 5000);
    const journalText = await evaluate("document.querySelector('#journalDialog').innerText");
    check(journalText.includes('正在照料') && journalText.includes('尚未抵达'), '日记显示当前季节与尚未抵达的季节');
    await screenshot('journal', { settle: 220 });
    await realClick('#journalDialog [data-action="close-dialog"]');
    await waitFor("!document.querySelector('#journalDialog')?.open", 3000);

    step('6. 环境音开关');
    const soundBefore = (await readSave()).soundOn;
    await realClick('#soundButton');
    const soundAfter = (await readSave()).soundOn;
    check(soundAfter === !soundBefore, '点击环境音按钮会切换并保存设置');
    await realClick('#soundButton');
    check((await readSave()).soundOn === soundBefore, '再次点击环境音按钮恢复原设置');

    step('7. 夏季：收季、新植物与订单');
    await realClick('[data-action="settle"]');
    await waitFor("document.querySelector('#settleDialog')?.open", 5000);
    await screenshot('settlement-spring', { settle: 250 });
    await realClick('#settleDialog [data-action="settle-next"]');
    await waitFor("document.querySelector('#introDialog')?.open", 5000);
    const summerIntro = await evaluate("document.querySelector('#introDialog').innerText");
    check(summerIntro.includes('夏 · 晴光') && summerIntro.includes('薰衣草') && summerIntro.includes('多肉'), '进入夏季时解锁薰衣草与多肉');
    await screenshot('intro-summer', { settle: 240 });
    await closeIntro();
    const summerSave = await readSave();
    check(summerSave.seasonId === 'summer' && summerSave.seasonIndex === 1 && summerSave.planted.every((item) => item === null), '夏季存档重置为新庭院');
    check((await evaluate("document.querySelector('#codexCount').textContent")).trim() === '6 / 8', '图鉴计数更新为 6 / 8');
    await playSolution('summer');
    const summerHarmony = await evaluate("document.querySelector('#harmonyValue').textContent");
    check(Number(summerHarmony) === 20, `夏季示范布局的庭院生机为 20（实际 ${summerHarmony}）`);
    await sleep(2600);
    await screenshot('garden-summer-solved', { settle: 300 });
    await settleAndAdvanceToNext();

    step('8. 秋季与冬季：一路走到结局');
    const autumnSave = await readSave();
    check(autumnSave.seasonId === 'autumn' && autumnSave.seasonIndex === 2, '秋季存档正确');
    check((await evaluate("document.querySelector('#codexCount').textContent")).trim() === '7 / 8', '图鉴计数更新为 7 / 8');
    await playSolution('autumn');
    await settleAndAdvanceToNext();
    const winterSave = await readSave();
    check(winterSave.seasonId === 'winter' && winterSave.seasonIndex === 3, '冬季存档正确');
    check((await evaluate("document.querySelector('#codexCount').textContent")).trim() === '8 / 8', '图鉴计数更新为 8 / 8');
    await playSolution('winter');
    await realClick('[data-action="settle"]');
    await waitFor("document.querySelector('#settleDialog')?.open", 5000);
    const finalSettle = await evaluate("document.querySelector('#settleDialog').innerText");
    check(finalSettle.includes('外婆') && finalSettle.includes('把四季收进日记'), '冬季结算显示外婆的信与“把四季收进日记”');
    await screenshot('settlement-final', { settle: 250 });
    await realClick('#settleDialog [data-action="finish-game"]');
    await waitFor("!document.querySelector('#endingScreen')?.hidden", 5000);
    const endingText = await evaluate("document.querySelector('#endingScreen').innerText");
    check(endingText.includes('四季，圆满了') && endingText.includes('亲爱的孩子') && endingText.includes('慢慢来，也是一种生长'), '结局页显示完整的四季结局与外婆的信');
    check((await evaluate("document.querySelectorAll('.ending-star-group').length")) === 4, '结局页展示四季的星级');
    const finalSave = await readSave();
    const finalStars = Object.values(finalSave.results).reduce((sum, result) => sum + result.stars, 0);
    check(
      finalSave.finished === true &&
        Object.keys(finalSave.results).length === 4 &&
        SEASONS.every((season) => finalSave.results[season.id]?.stars === 3) &&
        finalStars === 12,
      '终局存档记录四季结果，每季三星、共 12 颗星',
    );
    check((await evaluate("document.querySelector('#endingSub').innerText")).includes('12 颗星'), '结局页显示累计 12 颗星');
    await screenshot('ending', { settle: 600 });

    step('9. 结局页回到日记、封面与再次进入');
    await realClick('#endingScreen [data-action="open-journal-from-ending"]');
    await waitFor("document.querySelector('#journalDialog')?.open", 5000);
    const finalJournal = await evaluate("document.querySelector('#journalDialog').innerText");
    check(finalJournal.includes('四季已圆满') && finalJournal.includes('12 / 12 颗星'), '日记显示四季圆满与 12 / 12 颗星');
    await screenshot('journal-complete', { settle: 220 });
    await realClick('#journalDialog [data-action="close-dialog"]');
    await waitFor("!document.querySelector('#journalDialog')?.open", 3000);
    await realClick('#endingScreen [data-action="ending-to-cover"]');
    await waitFor("!document.querySelector('#titleScreen').hidden && document.querySelector('#titlePrimary').dataset.mode === 'ending'", 4000);
    check((await evaluate("document.querySelector('#titlePrimaryText').textContent")).includes('翻开四季的信'), '四季通关后封面按钮变为“翻开四季的信”');
    await screenshot('title-finished', { settle: 500 });
    await reload();
    await waitFor("document.querySelector('#titlePrimary')?.dataset.mode === 'ending'", 5000);
    await realClick('#titlePrimary');
    await waitFor("!document.querySelector('#endingScreen')?.hidden", 5000);
    check(true, '刷新后仍可从封面翻开结局信');
    await screenshot('ending-revisit', { settle: 200 });

    step('10. 重新开始四季与新手保护');
    await realClick('#endingScreen [data-action="new-game-from-ending"]');
    await waitFor("document.querySelector('#confirmDialog')?.open", 4000);
    check((await evaluate("document.querySelector('#confirmDialog').innerText")).includes('重新开始四季'), '重新开始会先弹出确认框');
    await realClick('#confirmDialog [data-action="confirm-yes"]');
    await waitFor("document.querySelector('#introDialog')?.open", 5000);
    let resetSave = await readSave();
    check(resetSave.finished === false && resetSave.seasonIndex === 0 && Object.keys(resetSave.results).length === 0, '确认后从春季重新开始并清空旧进度');
    await closeIntro();

    await realClick('[data-action="settle"]');
    await waitFor("document.querySelector('#settleDialog')?.open", 4000);
    const blockedText = await evaluate("document.querySelector('#settleDialog').innerText");
    check(blockedText.includes('院子不着急') && blockedText.includes('0/'), '未完成来信时收季会得到温和提示');
    await screenshot('settlement-incomplete', { settle: 220 });
    await realClick('#settleDialog [data-action="close-dialog"]');
    await waitFor("!document.querySelector('#settleDialog')?.open", 3000);

    await realClick('.seed-card[data-seed="mint"]');
    await realClick('#garden .cell[data-index="0"]');
    await realClick('[data-action="reset-season"]');
    await waitFor("document.querySelector('#confirmDialog')?.open", 4000);
    await realClick('#confirmDialog [data-action="confirm-yes"]');
    await sleep(250);
    const resetSeasonSave = await readSave();
    check(resetSeasonSave.planted.every((item) => item === null) && resetSeasonSave.seeds.mint === 2 && resetSeasonSave.seasonId === 'spring', '重新播种会重置当前季节并退回种子');
    resetSave = resetSeasonSave;

    step('11. 移动端：390px 与 360px 视口');
    await evaluate("document.querySelector('#brandButton').click()");
    await waitFor("!document.querySelector('#titleScreen').hidden", 3000);

    await setViewport(390, 844, true);
    await reload();
    await waitFor("!!document.querySelector('#titleArt svg')", 8000);
    await screenshot('title-mobile', { settle: 900 });
    const mobileTitleSnapshot = await getLayoutSnapshot('封面（390px）');
    check(mobileTitleSnapshot.titleArt?.w <= 390, '移动端封面插画不超宽');
    await checkNoOverflow('移动端封面');

    await realClick('#titlePrimary');
    await waitFor("!document.querySelector('#app').hidden && document.querySelectorAll('#garden .cell').length === 25", 5000);
    const dockVisible = await evaluate(
      "getComputedStyle(document.querySelector('#seedDock')).display !== 'none' && document.querySelectorAll('#seedDock .seed-chip').length === 4",
    );
    check(dockVisible, '窄屏出现底部快捷种子篮，包含全部种子');
    await playSolution('spring', { seedControl: '.seed-chip' });
    const mobileSave = await readSave();
    check(mobileSave.planted.filter(Boolean).length === 7, '移动端可直接用底部种子篮完成整季种植');
    check(!(await evaluate("document.querySelector('#seedDockSettle').hidden")), '完成全部来信后快捷种子篮出现“收下这一季”');
    await realClick('#seedDockSettle');
    await waitFor("document.querySelector('#settleDialog')?.open", 4000);
    check((await evaluate("document.querySelector('#settleDialog').innerText")).includes('走进夏天'), '手机端可以从快捷种子篮直接进入收季结算');
    await realClick('#settleDialog [data-action="close-dialog"]');
    await waitFor("!document.querySelector('#settleDialog')?.open", 3000);
    await evaluate("window.scrollTo({ top: 0, left: 0, behavior: 'instant' })");
    await sleep(200);
    const mobileGameSnapshot = await getLayoutSnapshot('庭院（390px）');
    check(mobileGameSnapshot.cell.w >= 50, '移动端花格尺寸仍便于点击', mobileGameSnapshot.cell.w);
    const isDockBelowGarden = mobileGameSnapshot.dock.y >= mobileGameSnapshot.garden.y + mobileGameSnapshot.garden.h;
    check(
      isDockBelowGarden,
      `底部快捷种子篮不遮挡棋盘底部（dock bottom=${mobileGameSnapshot.dock.y + mobileGameSnapshot.dock.h}, garden bottom=${mobileGameSnapshot.garden.y + mobileGameSnapshot.garden.h}，dock top=${mobileGameSnapshot.dock.y})`,
      { dock: mobileGameSnapshot.dock, garden: mobileGameSnapshot.garden, isDockBelowGarden },
    );
    await checkNoOverflow('移动端庭院');
    await screenshot('garden-mobile', { settle: 500 });

    await setViewport(360, 780, true);
    await sleep(350);
    await checkNoOverflow('窄屏封面/庭院（360px）');
    const narrowSnapshot = await getLayoutSnapshot('庭院（360px）');
    check(narrowSnapshot.cell.w >= 45, '360px 视口下花格仍可点击', narrowSnapshot.cell.w);

    step('12. 可安装与离线（Service Worker）');
    await setViewport(1440, 1000, false);
    await navigate(assetUrl('/'));
    await waitFor("navigator.serviceWorker && navigator.serviceWorker.ready", 8000);
    const swInfo = await evaluate(`(async () => {
      const registration = await navigator.serviceWorker.ready;
      await new Promise((resolve) => setTimeout(resolve, 900));
      const keys = await caches.keys();
      const cache = keys.length ? await caches.open(keys[keys.length - 1]) : null;
      const cached = cache ? (await cache.keys()).map((request) => new URL(request.url).pathname) : [];
      return { active: Boolean(registration.active), controlling: Boolean(navigator.serviceWorker.controller), caches: keys, cached };
    })()`);
    report.serviceWorker = swInfo;
    check(swInfo.active && swInfo.caches.length > 0, 'Service Worker 已激活并写入缓存');
    check(swInfo.cached.includes('/index.html') && swInfo.cached.includes('/src/app.js'), '核心页面与脚本已进入离线缓存', swInfo.cached);

    const manifest = await evaluate(`fetch('./manifest.webmanifest').then((r) => r.json())`);
    check(manifest.name.includes('四季庭院') && manifest.icons.length >= 3 && manifest.display === 'standalone', 'Web App Manifest 可读取且包含图标与独立窗口设置');
    const iconChecks = await evaluate(`Promise.all(${JSON.stringify(manifest.icons.map((icon) => icon.src))}.map(async (src) => { const response = await fetch('./' + src); return { src, ok: response.ok, type: response.headers.get('content-type') }; }))`);
    check(iconChecks.every((item) => item.ok), 'Manifest 中的图标资源都可访问', iconChecks);

    // 先确认一次普通刷新后页面仍由 Service Worker 接管，然后再断网刷新。
    {
      const onlineReload = cdp.once('Page.loadEventFired', 12000);
      await cdp.send('Page.reload', { ignoreCache: false });
      await onlineReload;
      await waitFor("!document.querySelector('#titleScreen')?.hidden && !!document.querySelector('#titleArt svg')", 8000);
      check(await evaluate('Boolean(navigator.serviceWorker.controller)'), '普通刷新后页面由 Service Worker 接管');
    }
    await cdp.send('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    });
    const offlineLoaded = cdp.once('Page.loadEventFired', 12000).catch(() => null);
    await cdp.send('Page.reload', { ignoreCache: false }).catch(() => {});
    await offlineLoaded;
    try {
      await waitFor("!document.querySelector('#titleScreen')?.hidden && !!document.querySelector('#titleArt svg')", 10000);
      const offlineTitle = await evaluate("document.title");
      report.offlineCheck = { passed: true, title: offlineTitle };
      check(offlineTitle.includes('四季庭院'), '断网刷新后仍能从缓存打开封面');
      await screenshot('offline-title', { settle: 300 });
    } finally {
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 0,
        downloadThroughput: -1,
        uploadThroughput: -1,
      });
    }

    step('13. 控制台与资源');
    report.consoleErrors = consoleErrors;
    report.pageErrors = pageErrors;
    report.badResponses = badResponses.filter((item) => !item.url.includes('favicon.ico'));
    check(report.pageErrors.length === 0, '没有未捕获的页面异常', report.pageErrors);
    check(report.consoleErrors.length === 0, '没有 console error 级别的错误', report.consoleErrors);
    check(report.badResponses.length === 0, '没有 4xx/5xx 资源响应', report.badResponses);

    const buttonNames = await evaluate(`Array.from(document.querySelectorAll('button')).filter((button) => button.getClientRects().length > 0).map((button) => ({ text: (button.innerText || '').trim(), aria: button.getAttribute('aria-label') || '', title: button.getAttribute('title') || '' })).filter((item) => !item.text && !item.aria && !item.title)`);
    check(buttonNames.length === 0, '所有可见按钮都有可读名称', buttonNames);

    report.passed = true;
    report.finishedAt = new Date().toISOString();
    console.log('\n全部验收通过。');
  } finally {
    report.finishedAt = report.finishedAt || new Date().toISOString();
    report.consoleErrors = consoleErrors;
    report.pageErrors = pageErrors;
    report.badResponses = badResponses.filter((item) => !item.url.includes('favicon.ico'));
    await writeFile(REPORT_PATH, JSON.stringify(report, null, 2));
    cdp?.close();
    try {
      chrome.kill();
    } catch {
      // 忽略关闭错误。
    }
    if (process.platform === 'win32' && chrome.pid) {
      try {
        execFileSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
      } catch {
        // Chrome 可能已经退出。
      }
    }
    await sleep(300);
    try {
      await rm(profileDir, { recursive: true, force: true, maxRetries: 3 });
    } catch {
      // 临时配置目录留待系统清理也无妨。
    }
  }
}

main().catch((error) => {
  console.error('\n验收失败：', error);
  console.error(`已保存诊断报告：${path.relative(ROOT, REPORT_PATH)}`);
  process.exitCode = 1;
});
