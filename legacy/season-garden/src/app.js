import {
  ENDING_LETTER,
  GRID_SIZE,
  PLANTS,
  PLANT_ORDER,
  RULES,
  SEASONS,
  SEASON_UNLOCKS,
  SPIRITS,
  TRANSPLANTS_PER_SEASON,
} from './game-data.js';
import {
  analyzeGarden,
  clamp,
  coordsOf,
  createFreshSeason,
  getEffectiveNeed,
  getEnvironmentWord,
  getLayout,
  getNeedDescription,
  getOrderRequirementText,
  getUnlockedPlantIds,
  indexOf,
  previewPlacement,
} from './engine.js';
import {
  brandMark as brandMarkArt,
  endingSceneArt,
  icon,
  plantArt,
  spiritArt,
  starRow,
  titleSceneArt,
  weatherArt,
} from './art.js';
import { audio } from './audio.js';
import {
  createNewSave,
  loadSave,
  writeSave,
} from './storage.js';

/* ------------------------------------------------------------------ */
/*  DOM                                                                */
/* ------------------------------------------------------------------ */

const $ = (id) => document.getElementById(id);

const html = document.documentElement;
const metaTheme = document.querySelector('meta[name="theme-color"]');
const titleScreen = $('titleScreen');
const app = $('app');
const endingScreen = $('endingScreen');
const titlePrimary = $('titlePrimary');
const titlePrimaryText = $('titlePrimaryText');
const titleHelp = $('titleHelp');
const titleNew = $('titleNew');
const installBtn = $('installBtn');
const titleArt = $('titleArt');
const titlePetals = $('titlePetals');
const brandMark = $('brandMark');
const topSeasonName = $('topSeasonName');
const topProgress = $('topProgress');
const codexCount = $('codexCount');
const soundButton = $('soundButton');
const soundIcon = $('soundIcon');
const seasonSeal = $('seasonSeal');
const seasonEyebrow = $('seasonEyebrow');
const seasonTitle = $('seasonTitle');
const seasonQuote = $('seasonQuote');
const weatherIcon = $('weatherIcon');
const weatherName = $('weatherName');
const weatherDesc = $('weatherDesc');
const harmonyValue = $('harmonyValue');
const harmonyMax = $('harmonyMax');
const harmonyMeta = $('harmonyMeta');
const harmonyMeter = $('harmonyMeter');
const harmonyFill = $('harmonyFill');
const harmonyMark2 = $('harmonyMark2');
const harmonyMark3 = $('harmonyMark3');
const garden = $('garden');
const gardenTip = $('gardenTip');
const seedCount = $('seedCount');
const seedSub = $('seedSub');
const seedList = $('seedList');
const seedDockList = $('seedDockList');
const seedDockHint = $('seedDockHint');
const seedDockSettle = $('seedDockSettle');
const selectionHint = $('selectionHint');
const orders = $('orders');
const orderCount = $('orderCount');
const settleButton = document.querySelector('[data-action="settle"]');
const endingArt = $('endingArt');
const endingStars = $('endingStars');
const endingSub = $('endingSub');
const endingLetter = $('endingLetter');
const toast = $('toast');

const introDialog = $('introDialog');
const helpDialog = $('helpDialog');
const codexDialog = $('codexDialog');
const journalDialog = $('journalDialog');
const plantDialog = $('plantDialog');
const settleDialog = $('settleDialog');
const confirmDialog = $('confirmDialog');
const dialogs = [introDialog, helpDialog, codexDialog, journalDialog, plantDialog, settleDialog, confirmDialog];

const THEME_COLORS = {
  spring: '#f3ecdc',
  summer: '#f4efdc',
  autumn: '#f3e6d7',
  winter: '#eef2f3',
};

const FIELD_LABELS = ['第一行', '第二行', '第三行', '第四行', '第五行'];

/* ------------------------------------------------------------------ */
/*  运行状态                                                           */
/* ------------------------------------------------------------------ */

let state = null;
let selectedSeed = null;
let lastPlantedIndex = null;
let pendingConfirm = null;
let deferredInstallPrompt = null;
let toastTimer = null;
let saveWarned = false;
let screenName = 'title';
let introSeasonId = null;

/* ------------------------------------------------------------------ */
/*  小工具                                                             */
/* ------------------------------------------------------------------ */

function currentSeason() {
  return SEASONS[state.seasonIndex];
}

function persist() {
  if (!state) return false;
  const ok = writeSave(state);
  if (!ok && !saveWarned) {
    saveWarned = true;
    showToast('这个浏览器没能保存进度，不过院子还可以继续照料。');
  }
  return ok;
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

function closeDialog(dialog) {
  if (dialog && dialog.open) dialog.close();
}

function closeAllDialogs() {
  for (const dialog of dialogs) closeDialog(dialog);
}

function openDialog(dialog, markup, { focusSelector = null } = {}) {
  dialog.innerHTML = markup;
  if (!dialog.open) dialog.showModal();
  if (focusSelector) {
    requestAnimationFrame(() => {
      const target = dialog.querySelector(focusSelector);
      if (target && dialog.open) target.focus({ preventScroll: true });
    });
  }
}

function markIntroSeen() {
  if (!state || !introSeasonId) return;
  const seasonId = introSeasonId;
  introSeasonId = null;
  if (!state.introsSeen.includes(seasonId)) {
    state.introsSeen.push(seasonId);
    persist();
  }
}

function hydrateStaticIcons() {
  document.querySelectorAll('[data-icon]').forEach((slot) => {
    if (slot.dataset.iconReady === 'true') return;
    slot.innerHTML = icon(slot.dataset.icon);
    slot.dataset.iconReady = 'true';
  });
}

function joinNames(names) {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]}和${names[1]}`;
  return `${names.slice(0, -1).join('、')}和${names[names.length - 1]}`;
}

function plantName(plantId) {
  return PLANTS[plantId]?.name ?? plantId;
}

function plantNames(ids) {
  return ids.map(plantName);
}

function companionSentence(plant) {
  const parts = [];
  if (plant.likes.length) parts.push(`喜欢和${joinNames(plantNames(plant.likes))}作伴`);
  if (plant.dislikes.length) parts.push(`不喜欢${joinNames(plantNames(plant.dislikes))}的气味`);
  return parts.length ? `${parts.join('，')}。` : '';
}

function summarizeSpecies(ids) {
  if (!ids.length) return '';
  const counts = {};
  for (const id of ids) counts[id] = (counts[id] ?? 0) + 1;
  return Object.entries(counts)
    .map(([id, count]) => (count > 1 ? `${plantName(id)} ×${count}` : plantName(id)))
    .join('、');
}

function formatDate(timestamp) {
  if (!timestamp) return '';
  try {
    return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' }).format(
      new Date(timestamp),
    );
  } catch {
    return '';
  }
}

function applySeasonTheme(seasonId) {
  const theme = SEASONS.find((season) => season.id === seasonId) ? seasonId : 'spring';
  html.dataset.season = theme;
  if (metaTheme) metaTheme.setAttribute('content', THEME_COLORS[theme] ?? THEME_COLORS.spring);
}

function applySeededPetals() {
  if (!titlePetals) return;
  const colors = ['#e6b1ae', '#eecb8e', '#d9e5cd', '#e8c3a5', '#bfd4ca'];
  // 固定种子的伪随机，保证每次打开封面时构图相同。
  let seed = 20261216;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const petals = Array.from({ length: 15 }, () => {
    const size = 8 + Math.floor(random() * 9);
    return `<span class="petal" style="--top:${Math.floor(random() * 88) + 3}%;--left:${Math.floor(random() * 94) + 2}%;--size:${size}px;--rotation:${Math.floor(random() * 360)}deg;--duration:${(10 + random() * 12).toFixed(1)}s;--drift-x:${Math.floor(random() * 70 - 35)}px;--drift-y:${Math.floor(random() * 50 + 10)}px;--petal-opacity:${(0.25 + random() * 0.35).toFixed(2)};--petal-color:${colors[Math.floor(random() * colors.length)]};animation-delay:-${(random() * 12).toFixed(1)}s"></span>`;
  }).join('');
  titlePetals.innerHTML = petals;
}

function totalStars() {
  return Object.values(state?.results ?? {}).reduce((sum, result) => sum + (result.stars ?? 0), 0);
}

/* ------------------------------------------------------------------ */
/*  屏幕与存档                                                         */
/* ------------------------------------------------------------------ */

function setScreen(name) {
  screenName = name;
  titleScreen.hidden = name !== 'title';
  app.hidden = name !== 'game';
  endingScreen.hidden = name !== 'ending';
}

function updateTitleScreen() {
  const hasSave = Boolean(state);
  if (!hasSave) {
    titlePrimary.dataset.mode = 'new';
    titlePrimaryText.textContent = '推开小院的门';
  } else if (state.finished) {
    titlePrimary.dataset.mode = 'ending';
    titlePrimaryText.textContent = '翻开四季的信';
  } else {
    titlePrimary.dataset.mode = 'continue';
    titlePrimaryText.textContent = '继续照料小院';
  }
  titleNew.hidden = !hasSave;
  document.title = '四季庭院 · 把日子，种成花';
}

function showTitle() {
  closeAllDialogs();
  setScreen('title');
  applySeasonTheme('spring');
  updateTitleScreen();
  window.scrollTo({ top: 0, behavior: 'instant' });
  setTimeout(() => titlePrimary?.focus({ preventScroll: true }), 60);
}

function startNewGame(soundOn = true) {
  state = createNewSave(soundOn);
  selectedSeed = null;
  lastPlantedIndex = null;
  pendingConfirm = null;
  introSeasonId = null;
  saveWarned = false;
  persist();

  closeAllDialogs();
  setScreen('game');
  applySeasonTheme(currentSeason().id);
  audio.setSeason(0);
  if (soundOn) audio.enable().catch(() => {});
  else audio.disable();
  renderAll();
  openIntro();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function continueGame() {
  if (!state) {
    startNewGame(true);
    return;
  }
  if (state.finished) {
    showEnding();
    return;
  }
  closeAllDialogs();
  setScreen('game');
  applySeasonTheme(currentSeason().id);
  audio.setSeason(state.seasonIndex);
  if (state.soundOn) audio.enable().catch(() => {});
  else audio.disable();
  renderAll();
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (!state.introsSeen.includes(currentSeason().id)) openIntro();
  else focusGameStart();
}

function showEnding() {
  if (!state) return;
  closeAllDialogs();
  setScreen('ending');
  applySeasonTheme('winter');
  audio.setSeason(3);
  if (state.soundOn) audio.enable().catch(() => {});
  renderEnding();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function compactSeeds() {
  return window.matchMedia('(max-width: 1120px)').matches;
}

function focusGameStart() {
  requestAnimationFrame(() => {
    const compact = compactSeeds();
    const preferred = compact
      ? document.querySelector('.seed-chip:not(.is-empty)')
      : document.querySelector('.seed-card:not(.is-empty)');
    const fallback = compact
      ? document.querySelector('.seed-chip, #garden .cell')
      : document.querySelector('.seed-card, #garden .cell');
    const target = preferred || fallback;
    if (target && screenName === 'game') target.focus({ preventScroll: true });
  });
}

/* ------------------------------------------------------------------ */
/*  封面与结局                                                         */
/* ------------------------------------------------------------------ */

function setupInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBtn) installBtn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installBtn) installBtn.hidden = true;
  });
}

function buildEndingLetter() {
  if (!endingLetter) return;
  endingLetter.innerHTML = ENDING_LETTER.body.map((paragraph) => `<p>${paragraph}</p>`).join('');
}

function renderEnding() {
  if (!endingStars || !endingSub) return;
  const completed = SEASONS.map((season) => state.results[season.id]).filter(Boolean);
  const stars = completed.reduce((sum, result) => sum + result.stars, 0);
  endingStars.innerHTML = SEASONS.map((season) => {
    const result = state.results[season.id];
    return `<span class="ending-star-group"><span class="ending-season-mark">${season.name}</span>${starRow(result?.stars ?? 0, 3)}</span>`;
  }).join('');
  endingSub.textContent = `你陪小院走过了四季，共收下 ${stars} 颗星。`;
  document.title = '四季圆满 · 四季庭院';
}

/* ------------------------------------------------------------------ */
/*  渲染：顶栏与季节                                                   */
/* ------------------------------------------------------------------ */

function renderAll() {
  if (!state) return null;
  const focusInfo = captureFocus();
  const season = currentSeason();
  const analysis = analyzeGarden(season, state.planted);

  applySeasonTheme(season.id);
  renderTopbar(season);
  renderSeasonBanner(season);
  renderGarden(season, analysis);
  renderHarmony(season, analysis);
  renderSeeds(season, analysis);
  renderSeedDock(season, analysis);
  renderSelectionHint(season, analysis);
  renderOrders(season, analysis);
  renderTip(season, analysis);
  updateSettleButton(analysis);
  renderSoundButton();
  restoreFocus(focusInfo);

  return analysis;
}

function renderTopbar(season) {
  topSeasonName.textContent = season.title;
  topProgress.textContent = `${season.name} · ${state.seasonIndex + 1} / ${SEASONS.length}`;
  const unlockedCount = PLANT_ORDER.filter(
    (id) => PLANTS[id].unlockSeason <= state.seasonIndex,
  ).length;
  codexCount.textContent = `${unlockedCount} / ${PLANT_ORDER.length}`;
  document.title = `${season.title} · 四季庭院`;
}

function renderSeasonBanner(season) {
  seasonSeal.textContent = season.name;
  seasonEyebrow.textContent = `${season.eyebrow} · ${season.subTitle}`;
  seasonTitle.textContent = season.title;
  seasonQuote.textContent = season.quote;
  weatherIcon.innerHTML = weatherArt(season.weatherIcon);
  weatherName.textContent = season.weatherName;
  weatherDesc.textContent = season.weatherDesc;
}

/* ------------------------------------------------------------------ */
/*  渲染：庭院                                                         */
/* ------------------------------------------------------------------ */

function envMarkup(env) {
  const sunWord = getEnvironmentWord('sun', env.sun);
  const waterWord = getEnvironmentWord('water', env.water);
  return `<span class="cell-env" aria-hidden="true">
    <span class="env-item env-item--sun" data-level="${env.sun}" title="光照：${sunWord}">${icon('sun')}${env.sun}</span>
    <span class="env-item env-item--water" data-level="${env.water}" title="水分：${waterWord}">${icon('drop')}${env.water}</span>
  </span>`;
}

function renderGarden(season, analysis) {
  const layout = getLayout(season);
  const previewSeed = selectedSeed && state.seeds[selectedSeed] > 0 ? selectedSeed : null;
  const justPlanted = lastPlantedIndex;
  const parts = [];

  for (let index = 0; index < GRID_SIZE * GRID_SIZE; index += 1) {
    const { row, col } = coordsOf(index);
    const terrain = layout.terrain[index];
    const env = analysis.cellAnalyses[index].env;
    const envText = `光照 ${env.sun} ${getEnvironmentWord('sun', env.sun)}，水分 ${env.water} ${getEnvironmentWord('water', env.water)}`;

    if (terrain === 'water') {
      parts.push(
        `<button class="cell cell--water" type="button" data-action="terrain" data-index="${index}" aria-label="清泉，第${row + 1}行第${col + 1}列。为上下左右的土壤多带来 1 点水分。" title="清泉：为上下左右的土地 +1 点水分">
          <span class="cell-water-ripple" aria-hidden="true"></span>
        </button>`,
      );
      continue;
    }

    if (terrain === 'stone') {
      parts.push(
        `<button class="cell cell--stone" type="button" data-action="terrain" data-index="${index}" aria-label="青石，第${row + 1}行第${col + 1}列，不能种植。" title="青石：一块安静的石头">
          <span class="terrain-art terrain-art--stone" aria-hidden="true"></span>
        </button>`,
      );
      continue;
    }

    const cell = analysis.cellAnalyses[index];
    const isPlanted = Boolean(cell.plantId);

    if (isPlanted) {
      const plant = PLANTS[cell.plantId];
      const classes = [
        'cell',
        'cell--soil',
        'cell-planted-cell',
        'is-planted',
        cell.yield === 0 ? 'is-struggling' : '',
        justPlanted === index ? 'is-just-planted' : '',
      ]
        .filter(Boolean)
        .join(' ');
      let bondMarkup = '';
      if (cell.bond > 0) {
        bondMarkup = `<span class="cell-bond cell-bond--plus" title="相伴：好邻居 ${cell.likeCount} 位" aria-hidden="true">${icon('heart')}</span>`;
      } else if (cell.bond < 0) {
        bondMarkup = `<span class="cell-bond cell-bond--minus" title="不合：不喜欢的邻居 ${cell.dislikeCount} 位" aria-hidden="true">${icon('close')}</span>`;
      }
      parts.push(
        `<button class="${classes}" type="button" data-action="cell" data-kind="planted" data-index="${index}" aria-label="第${row + 1}行第${col + 1}列，${plant.name}。${envText}。预计收成 ${cell.yield}，单株生机 ${cell.harmony}。点击查看详情。">
          ${envMarkup(env)}
          <span class="cell-plant">${plantArt(cell.plantId)}</span>
          <span class="cell-yield cell-yield--${cell.yield}" title="预计收成">×${cell.yield}</span>
          ${bondMarkup}
        </button>`,
      );
      continue;
    }

    const preview = previewSeed
      ? previewPlacement(season, state.planted, previewSeed, index)
      : null;
    const previewName = previewSeed ? PLANTS[previewSeed].name : '';
    const classes = ['cell', 'cell--soil', 'cell-empty', preview?.ok ? 'is-possible' : '']
      .filter(Boolean)
      .join(' ');

    let previewMarkup = '';
    let ariaSuffix = '';
    let titleSuffix = '';
    if (preview?.ok) {
      previewMarkup = `<span class="cell-preview cell-preview--${preview.yield}" title="预计收成" aria-hidden="true">${icon('leaf')}×${preview.yield}</span>`;
      ariaSuffix = `种下${previewName}预计收成 ${preview.yield}。`;
      titleSuffix = `种下${previewName}：预计收成 ${preview.yield}${preview.bond ? `，相邻 ${preview.bond > 0 ? '+' : ''}${preview.bond}` : ''}`;
    } else if (previewSeed) {
      ariaSuffix = `这里不能种下${previewName}。`;
      titleSuffix = '这里不能种下种子';
    } else {
      ariaSuffix = '先选一粒种子，再来种植。';
      titleSuffix = '一块空地，先选一粒种子吧';
    }

    parts.push(
      `<button class="${classes}" type="button" data-action="cell" data-kind="empty" data-index="${index}" aria-label="第${row + 1}行第${col + 1}列，空地。${envText}。${ariaSuffix}" title="${titleSuffix}">
        ${envMarkup(env)}
        ${previewMarkup}
      </button>`,
    );
  }

  garden.innerHTML = parts.join('');
  lastPlantedIndex = null;
}

function renderHarmony(season, analysis) {
  const totalSeedCount = Object.values(season.seeds).reduce((sum, count) => sum + count, 0);
  const maxHarmony = Math.max(season.starThresholds[1] + 2, totalSeedCount * 4);
  const percentage = maxHarmony > 0 ? clamp((analysis.harmony / maxHarmony) * 100, 0, 100) : 0;
  const [twoStar, threeStar] = season.starThresholds;

  harmonyValue.textContent = String(analysis.harmony);
  harmonyMax.textContent = `/ ${maxHarmony}`;
  harmonyMeta.textContent = `★★ ${twoStar} · ★★★ ${threeStar}`;
  harmonyFill.style.width = `${percentage}%`;
  harmonyMeter.setAttribute('aria-valuenow', String(analysis.harmony));
  harmonyMeter.setAttribute('aria-valuemax', String(maxHarmony));

  const mark2 = clamp((twoStar / maxHarmony) * 100, 0, 100);
  const mark3 = clamp((threeStar / maxHarmony) * 100, 0, 100);
  harmonyMark2.style.left = `${mark2}%`;
  harmonyMark3.style.left = `${mark3}%`;
  harmonyMark2.title = `二星线：${twoStar} 点生机`;
  harmonyMark3.title = `三星线：${threeStar} 点生机`;
}

function renderSeeds(season) {
  const ids = Object.keys(season.seeds);
  const totalRemaining = ids.reduce((sum, id) => sum + (state.seeds[id] ?? 0), 0);
  seedCount.textContent = `${totalRemaining} 粒`;
  seedSub.textContent =
    totalRemaining === 0
      ? '种子都种下了。点击一株植物，看看它的光照、水分和邻居。'
      : '选一粒种子，再点一块土地。土地会先用小数字告诉你，它预计能收成多少。';

  seedList.innerHTML = ids
    .map((id) => {
      const plant = PLANTS[id];
      const remaining = state.seeds[id] ?? 0;
      const isEmpty = remaining <= 0;
      const isSelected = selectedSeed === id && !isEmpty;
      const need = getEffectiveNeed(season, id);
      const isShade = plant.sun === 0;
      const isDry = plant.water === 0;
      const sunLabel = isShade ? '喜阴' : String(plant.sun);
      const waterLabel = isDry ? '喜干' : String(need.water);
      const aria = `${plant.name}，${isEmpty ? '已经种完' : `还剩 ${remaining} 粒`}，${isShade ? '喜阴' : `需要光照 ${plant.sun}`}，${isDry ? '喜干，不能挨着泉水' : `需要水分 ${need.water}`}${isSelected ? '，已选中' : ''}`;

      return `<button class="seed-card${isSelected ? ' is-selected' : ''}${isEmpty ? ' is-empty' : ''}" type="button" data-action="select-seed" data-seed="${id}" aria-pressed="${isSelected}" aria-disabled="${isEmpty}" aria-label="${aria}" title="${isEmpty ? `${plant.name}的种子已经种完了` : `选择${plant.name}（还剩 ${remaining} 粒）`}">
        <span class="seed-art">${plantArt(id)}</span>
        <span class="seed-name">${plant.name}</span>
        <span class="seed-needs">
          <span class="seed-need${isShade ? ' seed-need--shade' : ''}">${icon('sun')}${sunLabel}</span>
          <span class="seed-need${isDry ? ' seed-need--dry' : ''}">${icon('drop')}${waterLabel}</span>
        </span>
        <span class="seed-count">×${remaining}</span>
      </button>`;
    })
    .join('');
}

function renderSeedDock(season, analysis) {
  if (!seedDockList || !seedDockHint) return;
  const ids = Object.keys(season.seeds);
  const totalRemaining = ids.reduce((sum, id) => sum + (state.seeds[id] ?? 0), 0);
  const selectedPlant = selectedSeed && state.seeds[selectedSeed] > 0 ? PLANTS[selectedSeed] : null;

  if (selectedPlant) {
    const need = getNeedDescription(season, selectedSeed);
    seedDockHint.textContent = `已选 ${selectedPlant.name} · ${need.light} · ${need.water}`;
  } else if (analysis.allOrdersCompleted) {
    seedDockHint.textContent = '来信都齐了';
  } else if (totalRemaining === 0) {
    seedDockHint.textContent = '种子都种下了，点植物看看状态';
  } else {
    seedDockHint.textContent = '选一粒种子，再点土地';
  }

  if (seedDockSettle) seedDockSettle.hidden = !analysis.allOrdersCompleted;

  seedDockList.innerHTML = ids
    .map((id) => {
      const plant = PLANTS[id];
      const remaining = state.seeds[id] ?? 0;
      const isEmpty = remaining <= 0;
      const isSelected = selectedSeed === id && !isEmpty;
      return `<button class="seed-chip${isSelected ? ' is-selected' : ''}${isEmpty ? ' is-empty' : ''}" type="button" data-action="select-seed" data-seed="${id}" data-seed-source="dock" aria-pressed="${isSelected}" aria-disabled="${isEmpty}" aria-label="选择${plant.name}，${isEmpty ? '已经种完' : `还剩 ${remaining} 粒`}${isSelected ? '，已选中' : ''}" title="${isEmpty ? `${plant.name}的种子已经种完了` : `选择${plant.name}（还剩 ${remaining} 粒）`}">
        <span class="seed-chip-art">${plantArt(id)}</span>
        <span class="seed-chip-copy"><b>${plant.name}</b><small>×${remaining}</small></span>
      </button>`;
    })
    .join('');
}

function renderSelectionHint(season, analysis) {
  if (selectedSeed && state.seeds[selectedSeed] > 0) {
    const plant = PLANTS[selectedSeed];
    const need = getNeedDescription(season, selectedSeed);
    selectionHint.classList.add('is-active');
    selectionHint.innerHTML = `<span class="hint-thumb">${plantArt(selectedSeed)}</span><span class="hint-copy"><b>已选 · ${plant.name}</b><small>${need.light}，${need.water}。${companionSentence(plant)}</small></span>`;
    return;
  }

  selectionHint.classList.remove('is-active');
  const remaining = Object.keys(season.seeds).reduce(
    (sum, id) => sum + (state.seeds[id] ?? 0),
    0,
  );

  if (analysis.allOrdersCompleted) {
    selectionHint.innerHTML = '<span>两封来信都备齐了。收下这一季，或者再调一调邻居，让生机更高。</span>';
  } else if (remaining === 0) {
    selectionHint.innerHTML = '<span>种子都种下了。点一株植物，看看它的状态；需要的话，可以移栽到别处。</span>';
  } else {
    selectionHint.innerHTML = '<span><b>选一粒种子</b>，再点一块空土地。右上角的小数字，是它在这块地上的预计收成。</span>';
  }
}

/* ------------------------------------------------------------------ */
/*  渲染：来信、提示与按钮                                             */
/* ------------------------------------------------------------------ */

function renderOrders(season, analysis) {
  orderCount.textContent = `${analysis.completedOrders} / ${season.orders.length}`;

  orders.innerHTML = analysis.orders
    .map((order) => {
      const spirit = SPIRITS[order.from];
      const requirements = order.requirements
        .map(
          (requirement) => `<li class="requirement${requirement.met ? ' is-met' : ''}">
            <span class="req-dot" aria-hidden="true">${icon('check')}</span>
            <span class="req-text">${getOrderRequirementText(requirement)}</span>
            <span class="req-progress">${requirement.current}/${requirement.target}</span>
          </li>`,
        )
        .join('');
      return `<article class="order-card${order.completed ? ' is-complete' : ''}">
        <div class="order-head">
          <span class="spirit-avatar">${spiritArt(order.from)}</span>
          <div class="order-title-wrap">
            <p class="order-from">${spirit.name} · ${spirit.role}</p>
            <h3 class="order-title">${order.title}</h3>
          </div>
          <span class="order-status" role="img" aria-label="${order.completed ? '已完成' : '未完成'}">${icon('check')}</span>
        </div>
        <p class="order-text">「${order.text}」</p>
        <ul class="order-requirements">${requirements}</ul>
      </article>`;
    })
    .join('');
}

function renderTip(season, analysis) {
  const remaining = Object.keys(season.seeds).reduce(
    (sum, id) => sum + (state.seeds[id] ?? 0),
    0,
  );
  let text;

  if (selectedSeed && state.seeds[selectedSeed] > 0) {
    const plant = PLANTS[selectedSeed];
    text = `已选${plant.name}。点一块发亮的土地种下它；格子右上角的小数字，是预计收成。`;
  } else if (analysis.allOrdersCompleted) {
    text = '两封来信都备齐了。可以收下这一季，也可以再调一调位置，让庭院生机更高。';
  } else if (remaining === 0 && analysis.plants > 0) {
    text = '种子都种下了。点一株植物，看看它的光照、水分和邻居；需要的话，可以移栽到别处。';
  } else if (analysis.plants === 0) {
    text = '先选一粒种子，再点一块土地。上面两行向阳，下面两行荫凉，泉水会让旁边的土壤更湿润。';
  } else if (analysis.completedOrders > 0) {
    text = `已经完成 ${analysis.completedOrders} 封来信，还有 ${season.orders.length - analysis.completedOrders} 封在等你的花儿。`;
  } else {
    text = '点一株植物，可以查看它为什么长得好或不好。把喜欢的植物种在彼此身边，生机会更高。';
  }

  gardenTip.textContent = text;
}

function updateSettleButton(analysis) {
  if (!settleButton) return;
  settleButton.classList.toggle('is-ready', analysis.allOrdersCompleted);
  if (analysis.allOrdersCompleted) {
    settleButton.setAttribute('aria-label', '收下这一季。全部来信已经完成。');
  } else {
    settleButton.setAttribute('aria-label', '收下这一季。还有来信未完成。');
  }
}

/* ------------------------------------------------------------------ */
/*  焦点保留                                                           */
/* ------------------------------------------------------------------ */

function captureFocus() {
  const active = document.activeElement;
  if (!active) return null;
  if (active.matches?.('.seed-card')) {
    return { type: 'seed', id: active.dataset.seed };
  }
  if (active.matches?.('.seed-chip')) {
    return { type: 'dock-seed', id: active.dataset.seed };
  }
  if (active.matches?.('.cell')) {
    return { type: 'cell', index: active.dataset.index };
  }
  return null;
}

function restoreFocus(info) {
  if (!info) return;
  let target = null;
  if (info.type === 'seed') {
    target = seedList.querySelector(`[data-seed="${info.id}"]`);
  } else if (info.type === 'dock-seed') {
    target = seedDockList.querySelector(`[data-seed="${info.id}"]`);
  } else if (info.type === 'cell') {
    target = garden.querySelector(`[data-index="${info.index}"]`);
  }
  if (target) target.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ */
/*  声音                                                               */
/* ------------------------------------------------------------------ */

function renderSoundButton() {
  if (!soundButton) return;
  const on = state ? state.soundOn : true;
  soundButton.classList.toggle('is-off', !on);
  soundButton.setAttribute('aria-pressed', String(on));
  soundButton.title = `环境音：${on ? '开' : '关'}`;
  if (soundIcon) soundIcon.innerHTML = icon(on ? 'sound-on' : 'sound-off');
  const label = $('soundLabel');
  if (label) label.textContent = on ? '环境音' : '静音';
}

async function toggleSound() {
  if (!state) return;
  state.soundOn = !state.soundOn;
  persist();
  if (state.soundOn) {
    await audio.enable();
    showToast('环境音打开了。');
  } else {
    audio.disable();
    showToast('环境音关掉了，院子安静下来了。');
  }
  renderSoundButton();
}

/* ------------------------------------------------------------------ */
/*  交互：种植、移栽、选择                                             */
/* ------------------------------------------------------------------ */

function handleSelectSeed(seedId) {
  if (!state) return;
  if (!PLANTS[seedId]) return;
  if ((state.seeds[seedId] ?? 0) <= 0) {
    showToast(`${PLANTS[seedId].name}的种子已经种完了。`);
    return;
  }
  selectedSeed = selectedSeed === seedId ? null : seedId;
  renderAll();
}

function handleCellClick(index) {
  if (!state || screenName !== 'game') return;
  const season = currentSeason();
  const layout = getLayout(season);
  if (!Number.isInteger(index) || index < 0 || index >= GRID_SIZE * GRID_SIZE) return;

  if (layout.terrain[index] !== 'soil') {
    const message =
      layout.terrain[index] === 'water'
        ? '清泉：为上下左右的土地 +1 点水分，不能种东西。'
        : '青石：一块安静的石头，不能种东西。';
    showToast(message);
    return;
  }

  if (state.planted[index]) {
    openPlantDialog(index);
    return;
  }

  if (selectedSeed && state.seeds[selectedSeed] > 0) {
    plantSeed(index);
    return;
  }

  showToast(
    selectedSeed
      ? '这粒种子已经种完了，换一粒试试。'
      : '先点一粒种子，再来选一块土地。',
  );
}

function plantSeed(index) {
  const seedId = selectedSeed;
  if (!seedId || !state.seeds[seedId] || state.planted[index]) return;
  const season = currentSeason();
  const before = analyzeGarden(season, state.planted);

  state.seeds[seedId] -= 1;
  state.planted[index] = seedId;
  if (state.seeds[seedId] <= 0) selectedSeed = null;
  lastPlantedIndex = index;
  persist();

  const analysis = renderAll();
  const cell = analysis.cellAnalyses[index];
  audio.chime('plant');

  if (analysis.allOrdersCompleted && !before.allOrdersCompleted) {
    showToast('两封来信都备齐了，可以收下这一季了。');
    audio.chime('complete');
  } else if (cell.yield === 0) {
    showToast(`${PLANTS[seedId].name}在这里有点吃力，预计没有收成。`);
  }
}

function handleTransplant(index) {
  if (!state || !Number.isInteger(index)) return;
  if (!state.planted[index]) return;
  if (state.transplantsLeft <= 0) {
    showToast('这一季的移栽次数用完了。需要的话，可以重新播种。');
    return;
  }
  const plantId = state.planted[index];
  const plant = PLANTS[plantId];

  closeDialog(plantDialog);
  state.planted[index] = null;
  state.seeds[plantId] = (state.seeds[plantId] ?? 0) + 1;
  state.transplantsLeft -= 1;
  lastPlantedIndex = null;
  persist();
  renderAll();
  audio.chime('move');
  showToast(`${plant.name}回到了种子篮，还剩 ${state.transplantsLeft} 次移栽机会。`);

  if (!selectedSeed) {
    requestAnimationFrame(() => {
      const card = compactSeeds()
        ? seedDockList?.querySelector(`[data-seed="${plantId}"]`)
        : seedList.querySelector(`[data-seed="${plantId}"]`);
      if (card) card.focus({ preventScroll: true });
    });
  }
}

/* ------------------------------------------------------------------ */
/*  重新开始 / 重新播种                                                */
/* ------------------------------------------------------------------ */

function openConfirm({ title, text, confirmLabel, onConfirm, danger = false }) {
  pendingConfirm = onConfirm;
  openDialog(
    confirmDialog,
    `<div class="modal-card confirm-card">
      <h2>${title}</h2>
      <p>${text}</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" type="button" data-action="close-dialog">再想想</button>
        <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-action="confirm-yes">${confirmLabel}</button>
      </div>
    </div>`,
  );
}

function handleConfirmYes() {
  const callback = pendingConfirm;
  pendingConfirm = null;
  closeDialog(confirmDialog);
  if (typeof callback === 'function') callback();
}

function resetCurrentSeason() {
  if (!state) return;
  const season = currentSeason();
  const fresh = createFreshSeason(season);
  state.seasonId = season.id;
  state.seeds = fresh.seeds;
  state.planted = fresh.planted;
  state.transplantsLeft = fresh.transplantsLeft;
  selectedSeed = null;
  lastPlantedIndex = null;
  persist();
  renderAll();
  audio.chime('reset');
  showToast('这一季重新开始了。种子回到了篮子里。');
  focusGameStart();
}

function openResetSeasonConfirm({ fromSettle = false } = {}) {
  openConfirm({
    title: '重新播种？',
    text: '这一季的种子会回到种子篮，已经种下的植物会被收回，来信进度也会重新开始。已经收下的季节不会受影响。',
    confirmLabel: '重新播种',
    onConfirm: () => {
      if (fromSettle) closeDialog(settleDialog);
      resetCurrentSeason();
    },
  });
}

function openResetGameConfirm() {
  const soundOn = state?.soundOn ?? true;
  openConfirm({
    title: '重新开始四季？',
    text: '春夏秋冬会从头再来，已经收下的季节、星级和图鉴都会清空。不过，外婆的信一直会在终点等你。',
    confirmLabel: '重新开始',
    danger: true,
    onConfirm: () => {
      startNewGame(soundOn);
    },
  });
}

/* ------------------------------------------------------------------ */
/*  季节开场、规则、图鉴                                               */
/* ------------------------------------------------------------------ */

function openIntro() {
  if (!state) return;
  const season = currentSeason();
  const spirit = SPIRITS[season.orders[0].from];
  const newPlants = SEASON_UNLOCKS[season.id] ?? [];
  const newPlantNames = plantNames(newPlants);
  introSeasonId = season.id;

  openDialog(
    introDialog,
    `<div class="modal-card intro-card">
      <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭季节开场">${icon('close')}</button>
      <div class="intro-hero">
        <span class="intro-seal" aria-hidden="true">${season.name}</span>
        <div class="intro-hero-copy">
          <p class="eyebrow">${season.eyebrow} · ${season.subTitle}</p>
          <h2>${season.title}</h2>
          <p>${spirit.line}</p>
        </div>
        <span class="intro-hero-spirit" aria-hidden="true">${spiritArt(season.orders[0].from)}</span>
      </div>
      <p class="intro-quote">${season.quote}</p>
      <p class="intro-story">${season.story}</p>
      <div class="intro-info-grid">
        <div class="info-tile">
          <div class="info-tile-label">${icon(season.weatherIcon)} 本季天气</div>
          <strong>${season.weatherName}</strong>
          <p>${season.weatherDesc}</p>
        </div>
        <div class="info-tile">
          <div class="info-tile-label">${icon('mail')} 花灵来信</div>
          <strong>${season.orders.length} 封来信</strong>
          <p>${joinNames(season.orders.map((order) => `「${order.title}」`))}</p>
        </div>
      </div>
      ${
        newPlants.length
          ? `<div class="unlock-strip">
              <span class="unlock-plants">${newPlants.map((id) => `<span class="unlock-gem">${plantArt(id)}</span>`).join('')}</span>
              <span class="unlock-copy"><b>${joinNames(newPlantNames)}</b>会在这一季住进小院。${season.index === 0 ? '它们已经在种子篮和图鉴里等你了。' : '它们已经加入种子篮和图鉴。'}</span>
            </div>`
          : ''
      }
      <div class="intro-actions">
        <button class="btn btn-primary" type="button" data-action="start-season">开始这一季 ${icon('arrow')}</button>
        <button class="text-btn" type="button" data-action="open-help-from-intro">先看看怎么玩</button>
      </div>
      <p class="modal-footnote">没有倒计时。种错了可以移栽，或者重新播种。</p>
    </div>`,
    { focusSelector: '[data-action="start-season"]' },
  );
}

function openHelp() {
  openDialog(
    helpDialog,
    `<div class="modal-card">
      <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭玩法说明">${icon('close')}</button>
      <div class="modal-head">
        <p class="eyebrow">照料小院</p>
        <h2 class="modal-title">怎么玩</h2>
        <p class="modal-sub">不用赶时间。先看土地，再看植物想要什么，最后才决定把它种在哪里。</p>
      </div>
      <p class="rules-intro">每株植物都有自己喜欢的光照、水分和邻居。光照看它在第几行，水分看它离泉水有多近，邻居看它周围八格住了谁。格子上左上角的小太阳和小水滴，就是这块土地的实时条件。</p>
      <ul class="rules-list">
        ${RULES.map(
          (rule) => `<li class="rule-item">
            <span class="rule-icon">${icon(rule.icon)}</span>
            <div class="rule-copy"><h3>${rule.title}</h3><p>${rule.text}</p></div>
          </li>`,
        ).join('')}
      </ul>
      <p class="rules-tip">小提示：一株植物的生机 = 收成 + 好邻居 − 不喜欢的邻居。完成所有来信就能收下这一季；生机越高，季末的星星越多。</p>
      <div class="modal-actions">
        <button class="btn btn-primary" type="button" data-action="close-dialog">知道了</button>
      </div>
    </div>`,
  );
}

function openCodex() {
  if (!state) return;
  const unlockedIds = getUnlockedPlantIds(state.seasonIndex);
  const lockedUnlockedCount = unlockedIds.length;

  const cards = PLANT_ORDER.map((id, index) => {
    const plant = PLANTS[id];
    const unlocked = unlockedIds.includes(id);

    if (!unlocked) {
      const season = SEASONS[plant.unlockSeason];
      return `<article class="codex-card is-locked">
        <span class="codex-locked-icon">${icon('seed')}</span>
        <h3 class="codex-locked-title">还未相遇</h3>
        <p class="codex-locked-text">会在「${season.title}」走进小院，<br>到时候再把它的故事写在这里。</p>
      </article>`;
    }

    const likes = plantNames(plant.likes);
    const dislikes = plantNames(plant.dislikes);
    return `<article class="codex-card">
      <div class="codex-art">${plantArt(id)}</div>
      <div class="codex-topline">
        <span class="codex-index">${String(index + 1).padStart(2, '0')}</span>
        <span class="codex-latin">${plant.latin}</span>
      </div>
      <h3 class="codex-name">${plant.name}</h3>
      <p class="codex-epithet">${plant.epithet}</p>
      <p class="codex-blurb">${plant.blurb}</p>
      <div class="codex-tags">
        <span class="codex-tag">${icon('sun')} ${plant.sun === 0 ? '喜阴' : `光照 ≥ ${plant.sun}`}</span>
        <span class="codex-tag">${icon('drop')} ${plant.water === 0 ? '喜干' : `水分 ≥ ${plant.water}`}</span>
        ${likes.length ? `<span class="codex-tag codex-tag--like">${icon('heart')} 相伴：${joinNames(likes)}</span>` : ''}
        ${dislikes.length ? `<span class="codex-tag codex-tag--dislike">${icon('close')} 不合：${joinNames(dislikes)}</span>` : ''}
      </div>
    </article>`;
  }).join('');

  openDialog(
    codexDialog,
    `<div class="modal-card">
      <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭植物图鉴">${icon('close')}</button>
      <div class="modal-head">
        <p class="eyebrow">植物图鉴</p>
        <h2 class="modal-title">小院里的住客</h2>
        <p class="modal-sub">已经认识 ${lockedUnlockedCount} / ${PLANT_ORDER.length} 位。每到一个新的季节，就会有新的植物住进种子篮。</p>
      </div>
      <div class="codex-grid">${cards}</div>
      <div class="modal-actions">
        <button class="btn btn-primary" type="button" data-action="close-dialog">合上图鉴</button>
      </div>
    </div>`,
  );
}

/* ------------------------------------------------------------------ */
/*  四季日记                                                           */
/* ------------------------------------------------------------------ */

function openJournal() {
  if (!state) return;
  const completedCount = SEASONS.filter((season) => state.results[season.id]).length;
  const stars = totalStars();

  const entries = SEASONS.map((season, index) => {
    const result = state.results[season.id];
    const isCurrent = !state.finished && !result && index === state.seasonIndex;

    if (result) {
      return `<article class="journal-entry is-complete">
        <div class="journal-seal" aria-hidden="true">${season.name}</div>
        <h3>${season.title}</h3>
        <p>${season.quote}</p>
        <div class="journal-meta">
          <span class="journal-meta-stars">${starRow(result.stars)}<span>庭院生机 ${result.harmony}</span></span>
          <span>${formatDate(result.completedAt)} 收下</span>
        </div>
      </article>`;
    }

    if (isCurrent) {
      return `<article class="journal-entry is-current">
        <div class="journal-seal" aria-hidden="true">${season.name}</div>
        <h3>${season.title}</h3>
        <p>${season.quote}</p>
        <div class="journal-meta">
          <span>第 ${index + 1} 季 · 正在照料</span>
          <span>还有 ${season.orders.length} 封花灵来信</span>
        </div>
      </article>`;
    }

    return `<article class="journal-entry is-locked">
      <div class="journal-seal" aria-hidden="true">${season.name}</div>
      <h3>${season.title}</h3>
      <p>等前面的季节走完，它才会慢慢到来。</p>
      <div class="journal-meta">
        <span>第 ${index + 1} 季</span>
        <span>尚未抵达</span>
      </div>
    </article>`;
  }).join('');

  openDialog(
    journalDialog,
    `<div class="modal-card">
      <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭四季日记">${icon('close')}</button>
      <div class="modal-head">
        <p class="eyebrow">四季日记</p>
        <h2 class="modal-title">${state.finished ? '四季已圆满' : '小院的日子'}</h2>
        <p class="modal-sub">${state.finished ? '雪落过，花也开过。小院把你的照料都记在了年轮里。' : '每收下一季，这里就会多一枚季节印章。'}</p>
      </div>
      <div class="journal-summary">
        <div class="journal-stars">${starRow(stars, 12)}<span class="journal-stars-label">${stars} / 12 颗星</span></div>
        <p>已收下 ${completedCount} / ${SEASONS.length} 个季节</p>
      </div>
      <div class="journal-list">${entries}</div>
      ${
        state.finished && screenName !== 'ending'
          ? `<div class="journal-ending-link"><span>外婆的信，还放在小院的桌上。</span><button class="btn btn-ghost btn-small" type="button" data-action="journal-open-ending">去读信</button></div>`
          : ''
      }
      <div class="journal-footer">
        <button class="text-btn" type="button" data-action="journal-reset">重新开始四季</button>
        <div class="journal-footer-right">
          <button class="text-btn" type="button" data-action="journal-to-cover">回到封面</button>
          <button class="btn btn-ghost btn-small" type="button" data-action="close-dialog">合上日记</button>
        </div>
      </div>
    </div>`,
  );
}

/* ------------------------------------------------------------------ */
/*  植物详情                                                           */
/* ------------------------------------------------------------------ */

function openPlantDialog(index) {
  if (!state || !state.planted[index]) return;
  const season = currentSeason();
  const analysis = analyzeGarden(season, state.planted);
  const cell = analysis.cellAnalyses[index];
  const plant = PLANTS[cell.plantId];
  const { row, col } = coordsOf(index);

  const lightDescription =
    plant.sun === 0
      ? '喜欢荫凉，需要光照为 0 的背阴处。'
      : `需要光照不低于 ${cell.need.sun}。`;
  const waterDescription =
    plant.water === 0
      ? '喜欢干燥，不能挨着上下左右的泉水。'
      : cell.need.water !== plant.water
        ? `雪被让需水量从 ${plant.water} 降到 ${cell.need.water}。`
        : `需要水分不低于 ${cell.need.water}。`;

  const likedText = summarizeSpecies(cell.likedSpecies);
  const dislikedText = summarizeSpecies(cell.dislikedSpecies);
  const likesMark = Math.min(2, cell.likeCount);
  const dislikesMark = Math.min(2, cell.dislikeCount);

  const rows = [
    `<div class="analysis-row${cell.lightOk ? '' : ' is-no'}">
      <span class="analysis-icon">${icon('sun')}</span>
      <span class="analysis-copy"><b>光照 ${cell.env.sun} · ${getEnvironmentWord('sun', cell.env.sun)}</b><small>${lightDescription}</small></span>
      <span class="analysis-mark${cell.lightOk ? '' : ' is-no'}">${cell.lightOk ? '+1' : '+0'}</span>
    </div>`,
    `<div class="analysis-row${cell.waterOk ? '' : ' is-no'}">
      <span class="analysis-icon">${icon('drop')}</span>
      <span class="analysis-copy"><b>水分 ${cell.env.water} · ${getEnvironmentWord('water', cell.env.water)}</b><small>${waterDescription}</small></span>
      <span class="analysis-mark${cell.waterOk ? '' : ' is-no'}">${cell.waterOk ? '+1' : '+0'}</span>
    </div>`,
    cell.likeCount > 0
      ? `<div class="analysis-row">
          <span class="analysis-icon">${icon('heart')}</span>
          <span class="analysis-copy"><b>好邻居 ${cell.likeCount} 位</b><small>${likedText}</small></span>
          <span class="analysis-mark">+${likesMark}</span>
        </div>`
      : `<div class="analysis-row">
          <span class="analysis-icon">${icon('heart')}</span>
          <span class="analysis-copy"><b>还没有喜欢的邻居</b><small>把它种在喜欢的植物旁边，会增加生机。</small></span>
          <span class="analysis-mark is-text">0</span>
        </div>`,
    cell.dislikeCount > 0
      ? `<div class="analysis-row is-no">
          <span class="analysis-icon">${icon('close')}</span>
          <span class="analysis-copy"><b>不喜欢的邻居 ${cell.dislikeCount} 位</b><small>${dislikedText}</small></span>
          <span class="analysis-mark is-no">−${dislikesMark}</span>
        </div>`
      : '',
  ].join('');

  const canTransplant = state.transplantsLeft > 0;

  openDialog(
    plantDialog,
    `<div class="modal-card plant-card">
      <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭植物详情">${icon('close')}</button>
      <div class="plant-hero">
        <div class="plant-hero-art">${plantArt(cell.plantId)}</div>
        <div class="plant-hero-copy">
          <p class="eyebrow">${FIELD_LABELS[row]} · 第 ${col + 1} 列</p>
          <h2>${plant.name}<small> ${plant.latin}</small></h2>
          <p class="plant-epithet">${plant.epithet}</p>
          <p class="plant-coord">${plantNames(plant.likes).length ? `喜欢 ${joinNames(plantNames(plant.likes))}${plant.dislikes.length ? `，不喜欢 ${joinNames(plantNames(plant.dislikes))}` : ''}` : ''}</p>
        </div>
      </div>
      <div class="plant-stat-row">
        <div class="plant-stat"><span>预计收成</span><strong>×${cell.yield}</strong></div>
        <div class="plant-stat"><span>单株生机</span><strong>+${cell.harmony}</strong></div>
      </div>
      <div class="plant-analysis">${rows}</div>
      <p class="plant-note">${plant.blurb}</p>
      <p class="modal-footnote">收成和好邻居会一起变成生机；不喜欢的邻居会扣掉生机。生机影响季末的星星。</p>
      <div class="modal-actions">
        <button class="btn btn-ghost" type="button" data-action="close-dialog">先这样</button>
        <button class="btn btn-primary" type="button" data-action="transplant" data-index="${index}" ${canTransplant ? '' : 'disabled'} aria-disabled="${!canTransplant}">
          ${canTransplant ? `移栽回种子篮（剩 ${state.transplantsLeft} 次）` : '本季移栽次数已用完'}
        </button>
      </div>
    </div>`,
  );
}

/* ------------------------------------------------------------------ */
/*  收下这一季与结局                                                   */
/* ------------------------------------------------------------------ */

function recordSeasonResult(analysis) {
  const season = currentSeason();
  state.results[season.id] = {
    stars: analysis.stars,
    harmony: analysis.harmony,
    completedAt: Date.now(),
  };
}

function openSettleDialog() {
  if (!state) return;
  const season = currentSeason();
  const analysis = analyzeGarden(season, state.planted);

  if (!analysis.allOrdersCompleted) {
    const missing = analysis.orders
      .flatMap((order) =>
        order.requirements
          .filter((requirement) => !requirement.met)
          .map(
            (requirement) =>
              `<li><span class="missing-dot"></span><span>${order.title} · ${getOrderRequirementText(requirement)}</span><b>${requirement.current}/${requirement.target}</b></li>`,
          ),
      )
      .join('');

    openDialog(
      settleDialog,
      `<div class="modal-card settle-card">
        <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭">${icon('close')}</button>
        <p class="eyebrow">${season.eyebrow} · 还差一点点</p>
        <h2 class="modal-title">院子不着急</h2>
        <p class="settle-sub">还有几封来信没有备齐。慢慢调整一下，它们会在你准备好时再来敲门。</p>
        <ul class="settle-missing">${missing}</ul>
        <div class="settle-actions">
          <button class="btn btn-primary" type="button" data-action="close-dialog">回去照料</button>
          <button class="btn btn-ghost" type="button" data-action="reset-from-settle">重新播种</button>
        </div>
        <p class="modal-footnote">已经种下的植物会保留；重新播种会退回本季的全部种子。</p>
      </div>`,
    );
    return;
  }

  const isFinal = state.seasonIndex === SEASONS.length - 1;
  const nextSeason = SEASONS[state.seasonIndex + 1];
  const orderList = analysis.orders
    .map(
      (order) => `<li class="settle-order">
        <span class="order-dot" aria-hidden="true">${icon('check')}</span>
        <span><b>${order.title}</b> · ${SPIRITS[order.from].name}</span>
        <span>已完成</span>
      </li>`,
    )
    .join('');

  if (isFinal) {
    openDialog(
      settleDialog,
      `<div class="modal-card settle-card">
        <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭">${icon('close')}</button>
        <p class="eyebrow">第四季 · 已收下</p>
        <div class="settle-seal" aria-hidden="true">${season.name}</div>
        <h2 class="modal-title">${season.title}</h2>
        <p class="settle-sub">雪落在屋檐上，小院安安静静地醒了。</p>
        <div class="settle-stars">${starRow(analysis.stars)}</div>
        <div class="settle-stats"><span>庭院生机 <b>${analysis.harmony}</b></span><span>完成来信 <b>${analysis.completedOrders}/${season.orders.length}</b></span></div>
        <ul class="settle-order-list">${orderList}</ul>
        <article class="settle-letter">
          ${ENDING_LETTER.body
            .map((paragraph, idx) => `<p${idx === 0 ? ' style="font-size:16px;color:var(--ink)"' : ''}>${paragraph}</p>`)
            .join('')}
        </article>
        <div class="settle-actions">
          <button class="btn btn-primary" type="button" data-action="finish-game">把四季收进日记 ${icon('arrow')}</button>
          <button class="text-btn" type="button" data-action="close-dialog">再看看小院</button>
        </div>
        <p class="modal-footnote">收下之后，这封信会一直留在四季日记里。</p>
      </div>`,
    );
    return;
  }

  const nextUnlocks = SEASON_UNLOCKS[nextSeason.id] ?? [];
  openDialog(
    settleDialog,
    `<div class="modal-card settle-card">
      <button class="modal-close" type="button" data-action="close-dialog" aria-label="关闭">${icon('close')}</button>
      <p class="eyebrow">${season.eyebrow} · 已收下</p>
      <div class="settle-seal" aria-hidden="true">${season.name}</div>
      <h2 class="modal-title">${season.title}</h2>
      <p class="settle-sub">${season.quote}</p>
      <div class="settle-stars">${starRow(analysis.stars)}</div>
      <div class="settle-stats"><span>庭院生机 <b>${analysis.harmony}</b></span><span>完成来信 <b>${analysis.completedOrders}/${season.orders.length}</b></span></div>
      <ul class="settle-order-list">${orderList}</ul>
      ${
        nextUnlocks.length
          ? `<div class="settle-unlock">
              <span class="settle-unlock-gems">${nextUnlocks.map((id) => `<span class="settle-unlock-gem">${plantArt(id)}</span>`).join('')}</span>
              <span><b>${joinNames(plantNames(nextUnlocks))}</b>会在下一季加入种子篮和图鉴。</span>
            </div>`
          : ''
      }
      <div class="settle-actions">
        <button class="btn btn-primary" type="button" data-action="settle-next">走进${nextSeason.name}天 ${icon('arrow')}</button>
        <button class="text-btn" type="button" data-action="close-dialog">再看看小院</button>
      </div>
      <p class="modal-footnote">下一季会换上新的种子和天气。已经认识的植物会一直留在图鉴里。</p>
    </div>`,
  );
}

function handleSettleNext() {
  if (!state) return;
  const season = currentSeason();
  const analysis = analyzeGarden(season, state.planted);
  if (!analysis.allOrdersCompleted) {
    closeDialog(settleDialog);
    return;
  }

  const nextIndex = state.seasonIndex + 1;
  if (nextIndex >= SEASONS.length) {
    handleFinishGame(analysis);
    return;
  }

  recordSeasonResult(analysis);
  const next = SEASONS[nextIndex];
  const fresh = createFreshSeason(next);

  state.seasonIndex = nextIndex;
  state.seasonId = next.id;
  state.seeds = fresh.seeds;
  state.planted = fresh.planted;
  state.transplantsLeft = fresh.transplantsLeft;
  state.finished = false;
  selectedSeed = null;
  lastPlantedIndex = null;

  persist();
  closeDialog(settleDialog);
  applySeasonTheme(next.id);
  audio.setSeason(nextIndex);
  renderAll();
  audio.chime('season');
  window.scrollTo({ top: 0, behavior: 'instant' });

  if (!state.introsSeen.includes(next.id)) openIntro();
  else focusGameStart();
}

function handleFinishGame(providedAnalysis = null) {
  if (!state) return;
  const season = currentSeason();
  const analysis = providedAnalysis ?? analyzeGarden(season, state.planted);
  if (!analysis.allOrdersCompleted) {
    closeDialog(settleDialog);
    return;
  }

  recordSeasonResult(analysis);
  state.finished = true;
  persist();
  closeDialog(settleDialog);
  showEnding();
  audio.chime('season');
}

/* ------------------------------------------------------------------ */
/*  全局点击分发                                                       */
/* ------------------------------------------------------------------ */

function handleAction(trigger, event) {
  const action = trigger.dataset.action;

  switch (action) {
    case 'go-home':
      showTitle();
      break;
    case 'open-help':
      openHelp();
      break;
    case 'open-codex':
      openCodex();
      break;
    case 'open-journal':
      openJournal();
      break;
    case 'toggle-sound':
      toggleSound();
      break;
    case 'select-seed':
      handleSelectSeed(trigger.dataset.seed);
      break;
    case 'cell':
      handleCellClick(Number(trigger.dataset.index));
      break;
    case 'terrain':
      handleCellClick(Number(trigger.dataset.index));
      break;
    case 'reset-season':
      openResetSeasonConfirm();
      break;
    case 'settle':
      openSettleDialog();
      break;
    case 'close-dialog': {
      const dialog = trigger.closest('dialog');
      closeDialog(dialog);
      break;
    }
    case 'start-season':
      closeDialog(introDialog);
      audio.chime('season');
      break;
    case 'open-help-from-intro':
      openHelp();
      break;
    case 'transplant':
      handleTransplant(Number(trigger.dataset.index));
      break;
    case 'settle-next':
      handleSettleNext();
      break;
    case 'finish-game':
      handleFinishGame();
      break;
    case 'reset-from-settle':
      openResetSeasonConfirm({ fromSettle: true });
      break;
    case 'confirm-yes':
      handleConfirmYes();
      break;
    case 'journal-reset':
      openResetGameConfirm();
      break;
    case 'journal-to-cover':
      closeDialog(journalDialog);
      showTitle();
      break;
    case 'journal-open-ending':
      closeDialog(journalDialog);
      showEnding();
      break;
    case 'open-journal-from-ending':
      openJournal();
      break;
    case 'new-game-from-ending':
      openResetGameConfirm();
      break;
    case 'ending-to-cover':
      showTitle();
      break;
    default:
      break;
  }
}

/* ------------------------------------------------------------------ */
/*  启动                                                               */
/* ------------------------------------------------------------------ */

function init() {
  hydrateStaticIcons();
  brandMark.innerHTML = brandMarkArt();
  titleArt.innerHTML = titleSceneArt();
  endingArt.innerHTML = endingSceneArt();
  buildEndingLetter();
  applySeededPetals();
  setupInstallPrompt();

  state = loadSave();

  setScreen('title');
  applySeasonTheme('spring');
  updateTitleScreen();
  renderSoundButton();

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-action]');
    if (!trigger) return;
    handleAction(trigger, event);
  });

  titlePrimary.addEventListener('click', () => {
    const mode = titlePrimary.dataset.mode;
    if (mode === 'new') startNewGame(true);
    else if (mode === 'ending') showEnding();
    else continueGame();
  });

  titleHelp.addEventListener('click', openHelp);

  titleNew.addEventListener('click', () => {
    if (state) openResetGameConfirm();
    else startNewGame(true);
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    try {
      await deferredInstallPrompt.userChoice;
    } finally {
      deferredInstallPrompt = null;
      installBtn.hidden = true;
    }
  });

  introDialog.addEventListener('close', () => {
    markIntroSeen();
    if (screenName === 'game') focusGameStart();
  });

  confirmDialog.addEventListener('close', () => {
    pendingConfirm = null;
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
