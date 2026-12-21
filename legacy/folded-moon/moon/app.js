import { CHAPTERS, HERO_SCENE, TOTAL_SHARDS } from './levels.js';
import {
  initialRotations,
  reachableFrom,
  findPath,
  resolveNodes,
  resolveMechanisms,
  project,
} from './engine.js';
import { StageRenderer } from './render.js';
import { audio } from './audio.js';
import { icon, hydrateIcons } from './icons.js';

const SAVE_KEY = 'folded-moon.save.v1';
const STEP_MS = 255;
const ROTATE_MS = 640;

const $ = (id) => document.getElementById(id);
const home = $('home');
const game = $('game');
const ending = $('ending');
const homeSound = $('homeSound');
const startBtn = $('startBtn');
const startBtnLabel = $('startBtnLabel');
const chaptersBtn = $('chaptersBtn');
const homeMeta = $('homeMeta');
const heroCanvas = $('heroCanvas');
const stage = $('stage');
const hitLayer = $('hitLayer');
const hudLabel = $('hudLabel');
const hudChapter = $('hudChapter');
const backBtn = $('backBtn');
const soundBtn = $('soundBtn');
const menuBtn = $('menuBtn');
const shardCount = $('shardCount');
const shardCountText = $('shardCountText');
const hintText = $('hintText');
const chapterIntro = $('chapterIntro');
const chapterIntroLabel = $('chapterIntroLabel');
const chapterIntroTitle = $('chapterIntroTitle');
const endingSummary = $('endingSummary');
const endingHomeBtn = $('endingHomeBtn');
const endingChaptersBtn = $('endingChaptersBtn');
const chaptersDialog = $('chaptersDialog');
const chapterDoneDialog = $('chapterDoneDialog');
const toast = $('toast');
const starLayer = $('starLayer');

const renderer = new StageRenderer(stage);
const heroRenderer = new StageRenderer(heroCanvas);
heroRenderer.setChapter(HERO_SCENE).setInsets({ top: 34, bottom: 24, side: 16 });

let save = loadSave();
let chapterIndex = save.currentIndex;
let chapter = CHAPTERS[chapterIndex];
let rotations = initialRotations(chapter);
let currentNodeId = chapter.start;
let collected = new Set();
let reachable = new Set();
let busy = null;
let paused = false;
let facing = 1;
let lastTime = 0;
let toastTimer = null;
let gameVisible = false;
let homeVisible = true;
let heroCharacter = null;
let heroReady = false;
let saveWarned = false;

const EMPTY_SET = new Set();
const heroRotations = initialRotations(HERO_SCENE);
const heroReachable = new Set(['h3', 'h4', 'h5']);
const heroCollected = new Set();
{
  const nodes = resolveNodes(HERO_SCENE, heroRotations);
  const spot = nodes.find((node) => node.id === 'h2');
  if (spot) {
    heroCharacter = {
      x: spot.x,
      y: spot.y,
      screenX: spot.screenX,
      screenY: spot.screenY,
      moving: false,
      facing: 1,
    };
  }
}

/* ------------------------------------------------------------------ */
/*  存档                                                               */
/* ------------------------------------------------------------------ */

function defaultSave() {
  return {
    version: 1,
    currentIndex: 0,
    unlockedIndex: 0,
    completed: {},
    soundOn: true,
    finished: false,
  };
}

function normalizeSave(candidate) {
  if (!candidate || typeof candidate !== 'object') return defaultSave();
  const base = defaultSave();
  const safe = { ...base };
  safe.soundOn = typeof candidate.soundOn === 'boolean' ? candidate.soundOn : true;
  safe.finished = Boolean(candidate.finished);
  safe.unlockedIndex = clampInt(candidate.unlockedIndex, 0, CHAPTERS.length - 1, 0);
  safe.currentIndex = clampInt(candidate.currentIndex, 0, CHAPTERS.length - 1, 0);
  safe.completed = {};
  if (candidate.completed && typeof candidate.completed === 'object') {
    for (const chapterDef of CHAPTERS) {
      const value = candidate.completed[chapterDef.id];
      if (!value || typeof value !== 'object') continue;
      safe.completed[chapterDef.id] = {
        shards: clampInt(value.shards, 0, chapterDef.shards.length, 0),
        total: chapterDef.shards.length,
      };
    }
  }
  if (safe.currentIndex > safe.unlockedIndex && !safe.finished) {
    // 这个形状只可能来自被改坏的存档。
    safe.currentIndex = safe.unlockedIndex;
  }
  return safe;
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isInteger(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    return normalizeSave(JSON.parse(raw));
  } catch {
    return defaultSave();
  }
}

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (error) {
    if (!saveWarned) {
      saveWarned = true;
      showToast('这个浏览器没有保存进度，不过回廊仍然可以继续走。');
    }
    console.warn('无法保存折月进度：', error);
    return false;
  }
}

function completedChapters() {
  return CHAPTERS.filter((item) => save.completed[item.id]);
}

function completedCount() {
  return completedChapters().length;
}

function totalCollectedShards() {
  return Object.values(save.completed).reduce((sum, entry) => sum + (entry.shards ?? 0), 0);
}

function isChapterUnlocked(index) {
  const def = CHAPTERS[index];
  return Boolean(def) && (index <= save.unlockedIndex || Boolean(save.completed[def.id]));
}

/* ------------------------------------------------------------------ */
/*  声音与主题                                                         */
/* ------------------------------------------------------------------ */

function updateSoundUI() {
  const on = save.soundOn;
  for (const button of [homeSound, soundBtn]) {
    if (!button) continue;
    button.innerHTML = icon(on ? 'soundOn' : 'soundOff');
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? '关闭环境音' : '打开环境音');
    button.title = on ? '环境音：开' : '环境音：关';
  }
}

async function toggleSound() {
  save.soundOn = !save.soundOn;
  persist();
  if (save.soundOn) {
    const ok = await audio.enable();
    if (!ok) {
      save.soundOn = false;
      persist();
      showToast('这个浏览器暂时不支持环境音。');
    }
  } else {
    audio.disable();
  }
  updateSoundUI();
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
}

function showToast(message, duration = 2400) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    toastTimer = null;
  }, duration);
}

/* ------------------------------------------------------------------ */
/*  封面                                                               */
/* ------------------------------------------------------------------ */

function showHome() {
  closeAllDialogs();
  homeVisible = true;
  gameVisible = false;
  home.hidden = false;
  game.hidden = true;
  ending.hidden = true;
  setTheme('night');
  audio.setChapter(3);
  paused = true;
  updateHomeUI();
  updateSoundUI();
  requestAnimationFrame(() => {
    resizeHero();
    startBtn.focus({ preventScroll: true });
  });
}

function updateHomeUI() {
  const done = completedChapters();
  const earned = totalCollectedShards();
  const allDone = save.finished;
  const hasProgress = allDone || done.length > 0 || save.unlockedIndex > 0 || save.currentIndex > 0;

  startBtnLabel.textContent = allDone ? '再看一眼月亮' : hasProgress ? '继续旅程' : '开始旅程';
  startBtn.setAttribute(
    'aria-label',
    allDone ? '再看一眼月亮' : hasProgress ? '继续旅程' : '开始旅程',
  );

  if (allDone) {
    homeMeta.textContent = '月光已经完整。你可以随时回到回廊里再走一走。';
  } else if (hasProgress) {
    const current = CHAPTERS[save.currentIndex];
    homeMeta.textContent = `已走完 ${done.length} / ${CHAPTERS.length} 章 · 下一次从「${current.title}」出发`;
  } else {
    homeMeta.textContent = `${CHAPTERS.length} 章 · 约十分钟 · 没有失败，也没有倒计时`;
  }

  chaptersBtn.hidden = !hasProgress;
}

function resizeHero() {
  if (home.hidden) return;
  const rect = heroCanvas.parentElement.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  heroRenderer.resize(rect.width, rect.height);
  heroReady = true;
}

function startJourney() {
  if (save.finished) {
    showEnding();
    return;
  }
  enterChapter(save.currentIndex);
}

/* ------------------------------------------------------------------ */
/*  章节进入与转场                                                     */
/* ------------------------------------------------------------------ */

function enterChapter(index) {
  if (!isChapterUnlocked(index)) {
    showToast('前面的回廊还没有走完，这一章还没有亮起来。');
    return;
  }
  closeAllDialogs();
  chapterIndex = index;
  chapter = CHAPTERS[index];
  save.currentIndex = index;
  persist();

  rotations = initialRotations(chapter);
  currentNodeId = chapter.start;
  collected = new Set();
  if ((chapter.shards ?? []).includes(chapter.start)) collected.add(chapter.start);
  reachable = new Set();
  busy = null;
  paused = false;
  facing = 1;

  renderer.setChapter(chapter);
  setTheme(chapter.theme);
  home.hidden = true;
  ending.hidden = true;
  game.hidden = false;
  homeVisible = false;
  gameVisible = true;
  resizeGameCanvas();
  updateHud();
  updateSoundUI();
  refreshIdle();
  playChapterIntro();

  audio.setChapter(index);
  if (save.soundOn) {
    audio.enable().then(() => audio.chime('start')).catch(() => {});
  } else {
    audio.disable();
  }
}

function resizeGameCanvas() {
  if (game.hidden) return;
  renderer.resize(window.innerWidth, window.innerHeight);
}

function playChapterIntro() {
  if (!chapterIntro) return;
  chapterIntroLabel.textContent = chapter.label;
  chapterIntroTitle.textContent = chapter.title;
  chapterIntro.classList.remove('is-playing');
  // 让动画可以重新开始。
  void chapterIntro.offsetWidth;
  chapterIntro.classList.add('is-playing');
}

function updateHud() {
  hudLabel.textContent = chapter.label;
  hudChapter.textContent = chapter.title;
  updateShardUI();
}

function updateShardUI() {
  const total = chapter.shards?.length ?? 0;
  shardCountText.textContent = `${collected.size} / ${total}`;
  shardCount.setAttribute('aria-label', `月光碎片：已收集 ${collected.size} / ${total}`);
}

function updateHint() {
  if (!hintText) return;
  const total = chapter.shards?.length ?? 0;
  const missingRequired = Boolean(chapter.requireAllShards) && collected.size < total;
  const goalReachable = reachable.has(chapter.goal);
  const hasMechanism = (chapter.mechanisms ?? []).length > 0;

  let message;
  if (missingRequired) {
    message = `月门还缺 ${total - collected.size} 片月光。找齐它们，门才会亮。`;
  } else if (goalReachable) {
    message = '月门的灯亮了。点击月门，让小灯走进去。';
  } else if (hasMechanism) {
    message = '点击发光的落脚点走路；转动月轮，让分开的回廊在画面里接上。';
  } else {
    message = '点击发光的落脚点，让小灯走过去。';
  }
  hintText.textContent = message;
}

/* ------------------------------------------------------------------ */
/*  当前章节的空闲状态：可达节点、提示、可点击层                       */
/* ------------------------------------------------------------------ */

function refreshIdle() {
  if (game.hidden || busy || paused) return;
  const reach = reachableFrom(chapter, rotations, currentNodeId);
  reach.delete(currentNodeId);
  reachable = reach;
  updateHint();
  updateShardUI();
  rebuildHitLayer();
}

function rebuildHitLayer() {
  if (!hitLayer) return;
  hitLayer.innerHTML = '';
  if (busy || paused) return;

  const nodes = renderer.getNodePositions(rotations);
  const sortedNodes = [...nodes.values()];

  for (const node of sortedNodes) {
    if (!reachable.has(node.id)) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'node-hit';
    button.dataset.node = node.id;
    button.style.left = `${node.x}px`;
    button.style.top = `${node.y}px`;
    button.title = node.id === chapter.goal
      ? '走向月门'
      : (chapter.shards ?? []).includes(node.id) && !collected.has(node.id)
        ? '走到月光碎片旁'
        : '走到这块发光的石板';
    button.setAttribute(
      'aria-label',
      node.id === chapter.goal
        ? '走向月门'
        : (chapter.shards ?? []).includes(node.id) && !collected.has(node.id)
          ? '走到月光碎片旁'
          : '走到这块发光的石板',
    );
    button.addEventListener('click', () => requestNode(node.id));
    hitLayer.appendChild(button);
  }

  for (const mechanism of resolveMechanisms(chapter, rotations)) {
    const pos = renderer.toView(mechanism.screenX, mechanism.screenY);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rotate-orb';
    button.dataset.mechanism = mechanism.id;
    button.style.left = `${pos.x}px`;
    button.style.top = `${pos.y}px`;
    button.innerHTML = icon('rotate');
    button.title = `${mechanism.name}（旋转 90°）`;
    button.setAttribute('aria-label', `${mechanism.name}，旋转 90 度`);
    button.addEventListener('click', () => requestRotate(mechanism.id));
    hitLayer.appendChild(button);
  }
}

function clearHitLayer() {
  if (hitLayer) hitLayer.innerHTML = '';
}

/* ------------------------------------------------------------------ */
/*  请求：行走与转动                                                   */
/* ------------------------------------------------------------------ */

function missingRequiredShards() {
  if (!chapter.requireAllShards) return false;
  return collected.size < (chapter.shards?.length ?? 0);
}

function requestNode(nodeId) {
  if (busy || paused || !gameVisible) return;
  if (nodeId === currentNodeId) return;

  if (nodeId === chapter.goal && missingRequiredShards()) {
    showToast(`月门还缺 ${chapter.shards.length - collected.size} 片月光，再在回廊里找一找。`);
    return;
  }

  let path = findPath(chapter, rotations, currentNodeId, nodeId);
  if (!path || path.length < 2) {
    showToast('这里还走不过去。转动月轮，让回廊接上试试。');
    return;
  }

  const goalIndex = path.indexOf(chapter.goal);
  if (goalIndex > 0 && !missingRequiredShards()) {
    // 经过月门就算抵达，不再继续走向更远的石板。
    path = path.slice(0, goalIndex + 1);
  }

  const nodeMap = new Map(resolveNodes(chapter, rotations).map((node) => [node.id, node]));
  const pathNodes = path.map((id) => nodeMap.get(id)).filter(Boolean);
  if (pathNodes.length < 2) return;

  busy = {
    type: 'walk',
    path: pathNodes.map((node) => node.id),
    pathNodes,
    start: performance.now(),
    visited: 0,
  };
  paused = false;
  clearHitLayer();
  audio.chime('step');
}

function requestRotate(mechanismId) {
  if (busy || paused || !gameVisible) return;
  const mechanism = (chapter.mechanisms ?? []).find((item) => item.id === mechanismId);
  if (!mechanism) return;
  busy = {
    type: 'rotate',
    mechanismId,
    from: rotations[mechanismId] ?? 0,
    start: performance.now(),
  };
  clearHitLayer();
  audio.chime('rotate');
}

/* ------------------------------------------------------------------ */
/*  动画状态机                                                         */
/* ------------------------------------------------------------------ */

function easeInOut(value) {
  return value < 0.5 ? 4 * value * value * value : 1 - (-2 * value + 2) ** 3 / 2;
}

function renderRotationsAt(now) {
  if (!busy || busy.type !== 'rotate') return rotations;
  const progress = Math.min(1, (now - busy.start) / ROTATE_MS);
  return {
    ...rotations,
    [busy.mechanismId]: busy.from + easeInOut(progress),
  };
}

function characterPoseAt(now, currentRenderRotations) {
  if (busy?.type === 'walk') {
    const elapsed = now - busy.start;
    const nodes = busy.pathNodes;
    const stepCount = nodes.length - 1;
    const progress = Math.min(stepCount, elapsed / STEP_MS);
    const segment = Math.min(stepCount - 1, Math.floor(progress));
    const local = easeInOut(Math.min(1, progress - segment));
    const a = nodes[segment];
    const b = nodes[segment + 1];
    return {
      x: a.x + (b.x - a.x) * local,
      y: a.y + (b.y - a.y) * local,
      screenX: a.screenX + (b.screenX - a.screenX) * local,
      screenY: a.screenY + (b.screenY - a.screenY) * local,
      moving: true,
      facing: b.screenX >= a.screenX ? 1 : -1,
    };
  }

  const node = resolveNodes(chapter, currentRenderRotations).find((item) => item.id === currentNodeId);
  if (!node) {
    return {
      x: 0,
      y: 0,
      screenX: 0,
      screenY: 0,
      moving: false,
      facing,
    };
  }
  return {
    x: node.x,
    y: node.y,
    screenX: node.screenX,
    screenY: node.screenY,
    moving: false,
    facing,
  };
}

function updateBusy(now) {
  if (!busy) return;

  if (busy.type === 'rotate') {
    if (now - busy.start >= ROTATE_MS) {
      rotations = {
        ...rotations,
        [busy.mechanismId]: ((busy.from + 1) % 4 + 4) % 4,
      };
      busy = null;
      refreshIdle();
    }
    return;
  }

  if (busy.type === 'walk') {
    const elapsed = now - busy.start;
    const stepCount = busy.pathNodes.length - 1;
    const reached = Math.min(stepCount, Math.floor(elapsed / STEP_MS));

    while (busy.visited < reached) {
      busy.visited += 1;
      const node = busy.pathNodes[busy.visited];
      if (!node) break;
      facing = busy.visited > 0
        ? node.screenX >= busy.pathNodes[busy.visited - 1].screenX ? 1 : -1
        : facing;

      if ((chapter.shards ?? []).includes(node.id) && !collected.has(node.id)) {
        collected.add(node.id);
        updateShardUI();
        updateHint();
        audio.chime('shard');
      }

      if (node.id === chapter.goal && !missingRequiredShards()) {
        currentNodeId = node.id;
        busy = null;
        finishChapter();
        return;
      }
    }

    if (elapsed >= stepCount * STEP_MS) {
      const last = busy.pathNodes[busy.pathNodes.length - 1];
      currentNodeId = last.id;
      busy = null;
      refreshIdle();
    }
  }
}

/* ------------------------------------------------------------------ */
/*  章节完成                                                           */
/* ------------------------------------------------------------------ */

function finishChapter() {
  paused = true;
  clearHitLayer();
  const id = chapter.id;
  const result = {
    shards: collected.size,
    total: chapter.shards?.length ?? 0,
  };
  const previous = save.completed[id];
  if (!previous || result.shards >= previous.shards) save.completed[id] = result;

  save.unlockedIndex = Math.max(
    save.unlockedIndex,
    Math.min(chapterIndex + 1, CHAPTERS.length - 1),
  );
  save.finished = chapterIndex === CHAPTERS.length - 1 ? true : save.finished;
  save.currentIndex = Math.min(chapterIndex + 1, CHAPTERS.length - 1);
  persist();
  audio.chime('chapter');
  openChapterDoneDialog();
}

function openChapterDoneDialog() {
  const isLast = chapterIndex === CHAPTERS.length - 1;
  const total = chapter.shards?.length ?? 0;
  const got = collected.size;
  const allShards = got >= total;
  const primaryLabel = isLast ? '看见月亮' : '前往下一章';

  chapterDoneDialog.innerHTML = `<div class="dialog-panel done-panel">
    <p class="kicker">CHAPTER COMPLETE</p>
    <div class="done-seal" aria-hidden="true">${chapter.number}</div>
    <p class="done-label">${chapter.label}</p>
    <h2 class="done-title">${chapter.title}</h2>
    <p class="done-epigraph">${chapter.epigraph}</p>
    <div class="done-shards">${icon('shard')}<span>月光碎片 ${got} / ${total}</span></div>
    <p class="done-note">${allShards ? (total ? '这一章的月光都回来了。' : '回廊又亮起了一段。') : '还有一些月光留在回廊里，以后也可以回来找。'}</p>
    <div class="dialog-actions">
      <button class="btn-moon" type="button" data-done="primary">${primaryLabel} ${icon('arrowRight')}</button>
      ${isLast ? '' : '<button class="btn-quiet" type="button" data-done="replay">再走一遍</button>'}
    </div>
  </div>`;
  if (!chapterDoneDialog.open) chapterDoneDialog.showModal();
}

function handleChapterDoneAction(action) {
  if (action === 'primary') {
    const next = chapterIndex + 1;
    chapterDoneDialog.close();
    if (next >= CHAPTERS.length) {
      showEnding();
    } else {
      enterChapter(next);
    }
  } else if (action === 'replay') {
    const current = chapterIndex;
    save.currentIndex = current;
    persist();
    chapterDoneDialog.close();
    enterChapter(current);
  }
}

/* ------------------------------------------------------------------ */
/*  结局                                                               */
/* ------------------------------------------------------------------ */

function showEnding() {
  closeAllDialogs();
  homeVisible = false;
  gameVisible = false;
  home.hidden = true;
  game.hidden = true;
  ending.hidden = false;
  setTheme('night');
  paused = true;
  audio.setChapter(3);
  if (save.soundOn) audio.enable().catch(() => {});
  updateSoundUI();
  renderEndingSummary();
}

function renderEndingSummary() {
  if (!endingSummary) return;
  const cards = CHAPTERS.map((item) => {
    const result = save.completed[item.id];
    return `<div class="ending-chapter${result ? ' is-complete' : ''}">
      <span class="ending-chapter-label">${item.label}</span>
      <strong>${item.title}</strong>
      <small>${result ? `月光 ${result.shards} / ${result.total}` : '尚未走完'}</small>
    </div>`;
  }).join('');
  const earned = totalCollectedShards();
  const allShards = earned >= TOTAL_SHARDS;
  endingSummary.innerHTML = `<div class="ending-summary-copy">
      <p class="kicker">THE MOON IS WHOLE</p>
      <p>你走完了 ${completedCount()} / ${CHAPTERS.length} 章，找回 ${earned} / ${TOTAL_SHARDS} 片月光。${allShards ? '月亮又完整地挂在天上了。' : '还有一些月光留在回廊里，随时可以回去找它们。'}</p>
    </div>
    <div class="ending-chapters">${cards}</div>`;
}

/* ------------------------------------------------------------------ */
/*  章节选择                                                           */
/* ------------------------------------------------------------------ */

function chapterStatus(index) {
  const def = CHAPTERS[index];
  const result = save.completed[def.id];
  if (result) return { key: 'done', label: `已完成 · 月光 ${result.shards}/${result.total}`, icon: 'check' };
  if (index === save.currentIndex && isChapterUnlocked(index)) return { key: 'current', label: '继续这一章', icon: 'sparkle' };
  if (isChapterUnlocked(index)) return { key: 'open', label: '可前往', icon: 'arrowRight' };
  return { key: 'locked', label: '尚未解锁', icon: 'lock' };
}

function openChaptersDialog() {
  const fromGame = gameVisible;
  const items = CHAPTERS.map((def, index) => {
    const status = chapterStatus(index);
    const locked = status.key === 'locked';
    return `<button class="chapter-item is-${status.key}" type="button" data-chapter="${index}" ${locked ? 'disabled' : ''}>
      <span class="chapter-number" aria-hidden="true">${String(def.number).padStart(2, '0')}</span>
      <span class="chapter-copy">
        <strong>${def.title}</strong>
        <small>${def.label} · ${def.subtitle}</small>
      </span>
      <span class="chapter-status">${icon(status.icon)}<span>${status.label}</span></span>
    </button>`;
  }).join('');

  chaptersDialog.innerHTML = `<div class="dialog-panel chapters-panel">
    <header class="dialog-head">
      <div>
        <p class="kicker">CHAPTERS</p>
        <h2>回廊的四段路</h2>
      </div>
      <button class="dialog-close" type="button" data-chapters="close" aria-label="关闭章节选择">${icon('close')}</button>
    </header>
    <div class="chapter-list">${items}</div>
    <footer class="dialog-foot">
      ${fromGame ? `<button class="btn-quiet" type="button" data-chapters="restart">重走本章</button>` : '<span></span>'}
      <button class="btn-quiet" type="button" data-chapters="close">关闭</button>
    </footer>
  </div>`;
  if (!chaptersDialog.open) chaptersDialog.showModal();
}

function handleChaptersAction(button) {
  const chapterTarget = button.dataset.chapter;
  const action = button.dataset.chapters;
  if (chapterTarget !== undefined) {
    const index = Number(chapterTarget);
    if (!Number.isInteger(index) || !isChapterUnlocked(index)) return;
    chaptersDialog.close();
    ending.hidden = true;
    enterChapter(index);
    return;
  }
  if (action === 'close') {
    chaptersDialog.close();
    return;
  }
  if (action === 'restart') {
    const current = gameVisible ? chapterIndex : save.currentIndex;
    chaptersDialog.close();
    enterChapter(current);
  }
}

function closeAllDialogs() {
  for (const dialog of [chaptersDialog, chapterDoneDialog]) {
    if (dialog?.open) dialog.close();
  }
}

/* ------------------------------------------------------------------ */
/*  封面小景                                                           */
/* ------------------------------------------------------------------ */

function buildStars() {
  if (!starLayer) return;
  let seed = 20261216;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const stars = Array.from({ length: 70 }, () => {
    const size = 1 + rand() * 2.2;
    return `<span class="star" style="left:${(rand() * 100).toFixed(2)}%;top:${(rand() * 82).toFixed(2)}%;width:${size.toFixed(2)}px;height:${size.toFixed(2)}px;opacity:${(0.25 + rand() * 0.6).toFixed(2)};animation-delay:-${(rand() * 8).toFixed(2)}s;animation-duration:${(4 + rand() * 7).toFixed(2)}s"></span>`;
  }).join('');
  starLayer.innerHTML = stars;
}

/* ------------------------------------------------------------------ */
/*  事件绑定与渲染循环                                                 */
/* ------------------------------------------------------------------ */

function handleStageClick(event) {
  if (busy || paused || !gameVisible) return;
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const positions = renderer.getNodePositions(rotations);
  let closest = null;
  let best = Infinity;
  for (const node of positions.values()) {
    const dx = node.x - x;
    const dy = node.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance < best) {
      best = distance;
      closest = node;
    }
  }
  if (!closest || best > 30) return;
  if (reachable.has(closest.id)) {
    requestNode(closest.id);
  } else if ((chapter.mechanisms ?? []).length) {
    showToast(closest.id === chapter.goal ? '月门现在还不肯打开。' : '这里还走不过去。转动月轮，让回廊接上试试。');
  } else {
    showToast('这里还走不过去。');
  }
}

function bindEvents() {
  startBtn.addEventListener('click', startJourney);
  chaptersBtn.addEventListener('click', openChaptersDialog);
  homeSound.addEventListener('click', toggleSound);
  soundBtn.addEventListener('click', toggleSound);
  menuBtn.addEventListener('click', openChaptersDialog);
  backBtn.addEventListener('click', showHome);
  endingHomeBtn.addEventListener('click', showHome);
  endingChaptersBtn.addEventListener('click', openChaptersDialog);

  stage.addEventListener('click', handleStageClick);

  chaptersDialog.addEventListener('click', (event) => {
    const button = event.target.closest('[data-chapter], [data-chapters]');
    if (button) handleChaptersAction(button);
  });

  chapterDoneDialog.addEventListener('click', (event) => {
    const button = event.target.closest('[data-done]');
    if (button) handleChapterDoneAction(button.dataset.done);
  });

  chapterDoneDialog.addEventListener('cancel', (event) => {
    // 章节完成的那一步需要玩家做出“继续”或“再走一遍”的选择。
    event.preventDefault();
  });

  window.addEventListener('resize', () => {
    if (!game.hidden) {
      renderer.resize(window.innerWidth, window.innerHeight);
      if (!busy && !paused) refreshIdle();
    }
    if (!home.hidden) resizeHero();
  });

  window.addEventListener('beforeunload', () => {
    // 章节选择会改变“下一次从哪里继续”，已经实时写入，无需额外处理。
  });
}

function frame(now) {
  if (!lastTime) lastTime = now;
  const time = now / 1000;

  if (!game.hidden) {
    gameVisible = true;
    updateBusy(now);
    const currentRenderRotations = renderRotationsAt(now);
    const pose = characterPoseAt(now, currentRenderRotations);
    renderer.render({
      rotations: currentRenderRotations,
      character: pose,
      reachable: busy || paused ? EMPTY_SET : reachable,
      collected,
      time,
    });
  }

  if (!home.hidden) {
    homeVisible = true;
    if (heroReady && heroCharacter) {
      heroRenderer.render({
        rotations: heroRotations,
        character: heroCharacter,
        reachable: heroReachable,
        collected: heroCollected,
        time,
      });
    }
  }

  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/*  启动                                                               */
/* ------------------------------------------------------------------ */

function init() {
  hydrateIcons();
  buildStars();
  updateSoundUI();
  bindEvents();

  renderer.setChapter(chapter);
  updateHud();
  chaptersBtn.hidden = false;

  setTheme('night');
  home.hidden = false;
  game.hidden = true;
  ending.hidden = true;
  paused = true;
  updateHomeUI();
  requestAnimationFrame(() => {
    resizeHero();
    requestAnimationFrame(frame);
  });

  if ('serviceWorker' in navigator && !new URLSearchParams(window.location.search).has('nosw')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((error) => {
        console.warn('Service Worker 注册失败：', error);
      });
    });
  }
}

init();
