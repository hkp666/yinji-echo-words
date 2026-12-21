import { WORDS, WORD_BY_ID, METHOD_META, TIER_META, WORD_STATS } from './words.js';
import {
  createState,
  learnWord,
  reviewWord,
  updateDailyGoal,
  updateSpellingEnabled,
  wordStatus,
  getDashboard,
  startNewRound,
  recordNewQuiz,
  buildReviewSession,
  buildSpellingSession,
  recordSpelling,
  isSpellingCorrect,
  nextDueHint,
} from './engine.js';
import { loadState, saveState, clearState } from './store.js';
import { canSpeak, speakWord } from './audio.js';
import { APP_BUILD_ID, APP_CHANNEL, APP_VERSION } from './version.js';
import {
  CHECK_INTERVAL_MS,
  FIRST_CHECK_DELAY_MS,
  UPDATE_STATUS,
  createUpdateController,
  describeStatus,
} from './update.js';

const VIEW_NAMES = ['home', 'vocabulary', 'settings'];
const VIEW_ALIASES = { today: 'home', library: 'vocabulary', method: 'settings' };
const STATUS_LABEL = { new: '新词', learning: '学习中', mastered: '已掌握' };
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const LIBRARY_PAGE = 60;
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

const ICONS = {
  speaker: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5v5h3.8l4.7 3.7V5.8L7.8 9.5H4Z" fill="currentColor"></path><path d="M15.6 8.6a4.8 4.8 0 0 1 0 6.8M18.2 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg>`,
  arrow: `<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  check: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12.5 4.4 4.4L19 6.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>`,
  cross: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>`,
};

let data = loadState();
let toastTimer = null;

const ui = {
  view: 'home',
  library: { query: '', status: 'all', tier: 'all', method: 'all', limit: LIBRARY_PAGE },
  session: null,
  storageWarned: false,
};

const els = {
  views: [...document.querySelectorAll('.view')],
  topStreak: document.getElementById('topStreak'),
  topStreakLabel: document.querySelector('#topStreak span'),
  newDate: document.getElementById('newDate'),
  newState: document.getElementById('newState'),
  newRemaining: document.getElementById('newRemaining'),
  newPendingWrap: document.getElementById('newPendingWrap'),
  newPending: document.getElementById('newPending'),
  newBtn: document.getElementById('newBtn'),
  newLabel: document.getElementById('newLabel'),
  newProgressText: document.getElementById('newProgressText'),
  newProgressBar: document.getElementById('newProgressBar'),
  newFoot: document.getElementById('newFoot'),
  reviewState: document.getElementById('reviewState'),
  reviewDue: document.getElementById('reviewDue'),
  reviewBtn: document.getElementById('reviewBtn'),
  reviewLabel: document.getElementById('reviewLabel'),
  reviewFoot: document.getElementById('reviewFoot'),
  reviewMeta: document.getElementById('reviewMeta'),
  statStreak: document.getElementById('statStreak'),
  statLearned: document.getElementById('statLearned'),
  statLearnedTotal: document.getElementById('statLearnedTotal'),
  statMastered: document.getElementById('statMastered'),
  statTodayNew: document.getElementById('statTodayNew'),
  statTodayGoal: document.getElementById('statTodayGoal'),
  librarySummary: document.getElementById('librarySummary'),
  libraryCount: document.getElementById('libraryCount'),
  wordGrid: document.getElementById('wordGrid'),
  libraryMoreWrap: document.getElementById('libraryMoreWrap'),
  libraryMore: document.getElementById('libraryMore'),
  libraryMoreNote: document.getElementById('libraryMoreNote'),
  searchInput: document.getElementById('searchInput'),
  clearSearch: document.getElementById('clearSearch'),
  goalHint: document.getElementById('goalHint'),
  goalBankNote: document.getElementById('goalBankNote'),
  spellingToggle: document.getElementById('spellingToggle'),
  spellingStateLabel: document.getElementById('spellingStateLabel'),
  resetBtn: document.getElementById('resetBtn'),
  updateStatus: document.getElementById('updateStatus'),
  updateMeta: document.getElementById('updateMeta'),
  updateNotes: document.getElementById('updateNotes'),
  autoUpdateToggle: document.getElementById('autoUpdateToggle'),
  autoUpdateLabel: document.getElementById('autoUpdateLabel'),
  checkUpdateBtn: document.getElementById('checkUpdateBtn'),
  applyUpdateBtn: document.getElementById('applyUpdateBtn'),
  skipUpdateBtn: document.getElementById('skipUpdateBtn'),
  updateBar: document.getElementById('updateBar'),
  updateBarTitle: document.getElementById('updateBarTitle'),
  updateBarText: document.getElementById('updateBarText'),
  updateBarApply: document.getElementById('updateBarApply'),
  updateBarLater: document.getElementById('updateBarLater'),
  updateBarClose: document.getElementById('updateBarClose'),
  studyDialog: document.getElementById('studyDialog'),
  studyKicker: document.getElementById('studyKicker'),
  studyTitle: document.getElementById('studyTitle'),
  studyProgressFill: document.getElementById('studyProgressFill'),
  studyProgressText: document.getElementById('studyProgressText'),
  studyBody: document.getElementById('studyBody'),
  studyActions: document.getElementById('studyActions'),
  studyClose: document.getElementById('studyClose'),
  wordDialog: document.getElementById('wordDialog'),
  wordDialogBody: document.getElementById('wordDialogBody'),
  wordDialogClose: document.getElementById('wordDialogClose'),
  confirmDialog: document.getElementById('confirmDialog'),
  confirmCancel: document.getElementById('confirmCancel'),
  confirmOk: document.getElementById('confirmOk'),
  toast: document.getElementById('toast'),
};

/* ---------- 小工具 ---------- */

function escapeHtml(value) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value).replace(/[&<>"']/g, (char) => map[char]);
}

function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function formatDateCN(timestamp) {
  const date = new Date(timestamp);
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${WEEKDAYS[date.getDay()]}`;
}

function dueInText(card, now) {
  return nextDueHint(card, now).replace(/复习$/, '').replace(/再见$/, '后');
}

function setStatusPill(element, status, label) {
  element.classList.remove('status-new', 'status-learning', 'status-mastered');
  element.classList.add(`status-${status}`);
  element.textContent = label;
}

function showToast(message, duration = 2600) {
  const openDialog = [...document.querySelectorAll('dialog[open]')].pop();
  const parent = openDialog || document.body;
  if (els.toast.parentElement !== parent) parent.appendChild(els.toast);
  els.toast.textContent = message;
  els.toast.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.classList.remove('is-show');
  }, duration);
}

function syncBodyModal() {
  const anyOpen = [...document.querySelectorAll('dialog')].some((dialog) => dialog.open);
  document.body.classList.toggle('modal-open', anyOpen);
}

function showDialog(dialog) {
  if (!dialog.open) dialog.showModal();
  syncBodyModal();
}

/* ---------- 模板 ---------- */

function methodPillTemplate(entry) {
  const label = METHOD_META[entry.method].long;
  return `<span class="method-pill method-pill--${entry.method}">${escapeHtml(label)}</span>`;
}

function statusPillTemplate(status) {
  return `<span class="status-pill status-${status}">${STATUS_LABEL[status]}</span>`;
}

function speakButtonTemplate(word) {
  return `<button class="speak-button" type="button" data-speak="${escapeHtml(word)}" aria-label="朗读 ${escapeHtml(word)}" title="听读音">${ICONS.speaker}</button>`;
}

function rootPartsTemplate(entry) {
  const parts = Array.isArray(entry.parts) ? entry.parts : [];
  if (parts.length < 2) return '';
  const chips = parts
    .map(
      (part) =>
        `<span class="root-part"><span class="root-kind">${escapeHtml(part.kind)}</span><strong>${escapeHtml(part.text)}</strong><small>${escapeHtml(part.meaning)}</small></span>`,
    )
    .join('');
  return `<div class="root-parts">${chips}</div>`;
}

function methodPanelTemplate(entry, { compact = false } = {}) {
  const meta = METHOD_META[entry.method] || METHOD_META.sound;
  const panelClass = compact ? 'method-panel method-panel--compact' : 'method-panel';
  const isRoot = entry.method === 'root';
  const parts = isRoot ? rootPartsTemplate(entry) : '';
  const lead = isRoot
    ? parts
      ? ''
      : `<p class="method-equation">${escapeHtml(entry.hook)}</p>`
    : `<p class="method-hook${[...entry.hook].length > 7 ? ' is-long' : ''}">${escapeHtml(entry.hook)}</p>`;

  return `<section class="${panelClass} method-panel--${entry.method}" aria-label="${escapeHtml(meta.long)}记忆线索">
    <div class="method-panel-head">
      <span class="chip chip-${entry.method}">${escapeHtml(meta.long)}</span>
      <span>${escapeHtml(meta.heading)}</span>
    </div>
    ${lead}
    ${parts}
    <p class="method-story">${escapeHtml(entry.story)}</p>
  </section>`;
}

function exampleBlockTemplate(entry) {
  return `<div class="example-block">
    <p class="example-en">${escapeHtml(entry.example.en)}</p>
    <p class="example-zh">${escapeHtml(entry.example.zh)}</p>
  </div>`;
}

function meaningPanelTemplate(entry) {
  const senses = entry.senses
    .map(
      (sense) =>
        `<p class="sense-row"><span class="pos">${escapeHtml(sense.pos)}</span><span>${escapeHtml(sense.meaning)}</span></p>`,
    )
    .join('');

  return `<section class="meaning-panel" aria-label="词性与词义">
    <p class="section-label">词性 · 词义</p>
    ${senses}
    ${exampleBlockTemplate(entry)}
  </section>`;
}

function lockedMeaningTemplate() {
  return `<div class="meaning-locked">
    <span class="locked-icon" aria-hidden="true">?</span>
    <p>先把声音和口诀在心里停三秒，再看它的词性与词义。</p>
  </div>`;
}

function studyWordTemplate(entry, { relearn = false } = {}) {
  return `<div class="study-word">
    <div class="study-word-top">
      ${methodPillTemplate(entry)}
      <span class="study-step-label">${relearn ? '再记一次' : '第一次见'}</span>
    </div>
    <div class="study-word-line">
      <h3>${escapeHtml(entry.word)}</h3>
      ${speakButtonTemplate(entry.word)}
    </div>
    <p class="study-phonetic">${escapeHtml(entry.phonetic)}</p>
  </div>`;
}

function quizWordTemplate(entry, label) {
  return `<div class="study-word">
    <div class="study-word-top">
      <span class="study-step-label">${escapeHtml(label)}</span>
      <span class="study-step-label">看英文 · 选词义</span>
    </div>
    <div class="study-word-line">
      <h3>${escapeHtml(entry.word)}</h3>
      ${speakButtonTemplate(entry.word)}
    </div>
    <p class="study-phonetic">${escapeHtml(entry.phonetic)}</p>
  </div>`;
}

function quizOptionsTemplate(task) {
  const answered = Boolean(task.selectedId);
  const options = task.options.map((option, index) => {
    const isCorrect = answered && option.correct;
    const isWrong = answered && !option.correct && option.id === task.selectedId;
    const classes = ['quiz-option'];

    if (isCorrect) classes.push('is-correct');
    else if (isWrong) classes.push('is-wrong');
    else if (answered) classes.push('is-dim');

    const mark = isCorrect ? ICONS.check : isWrong ? ICONS.cross : '';

    return `<button class="${classes.join(' ')}" type="button" data-quiz-option="${escapeHtml(option.id)}"${answered ? ' disabled' : ''}>
      <span class="quiz-letter">${OPTION_LETTERS[index]}</span>
      <span class="quiz-text">${escapeHtml(option.text)}</span>
      ${mark ? `<span class="quiz-mark" aria-hidden="true">${mark}</span>` : ''}
    </button>`;
  });

  return `<div class="quiz-options" role="group" aria-label="请选择正确词义">${options.join('')}</div>`;
}

function quizFeedbackTemplate(entry, task) {
  const correctOption = task.options.find((option) => option.correct);
  const card = data.cards[entry.id];
  let schedule = '';

  if (task.mode === 'quiz' && !task.correct) {
    schedule = '这个词会放进下一轮，再记一次。';
  } else if (card) {
    schedule =
      task.mode === 'review'
        ? `下次复习：${dueInText(card, Date.now())}`
        : `按计划复习：${dueInText(card, Date.now())}`;
  }

  return `<div class="quiz-feedback ${task.correct ? 'is-correct' : 'is-wrong'}" role="status">
    <p class="quiz-feedback-title">${task.correct ? '答对了' : '这题没选对'}</p>
    <p class="quiz-feedback-answer">正确答案：<strong>${escapeHtml(correctOption?.text || '')}</strong></p>
    ${schedule ? `<p class="quiz-feedback-schedule">${escapeHtml(schedule)}</p>` : ''}
  </div>`;
}

function quizBodyTemplate(entry, task, label, answered) {
  let body = quizWordTemplate(entry, label) + quizOptionsTemplate(task);
  if (answered) {
    body +=
      quizFeedbackTemplate(entry, task) +
      methodPanelTemplate(entry) +
      `<div class="quiz-example">${exampleBlockTemplate(entry)}</div>`;
  }
  return body;
}

function spellingPromptTemplate(entry) {
  const senses = entry.senses
    .map(
      (sense) =>
        `<p class="sense-row"><span class="pos">${escapeHtml(sense.pos)}</span><span>${escapeHtml(sense.meaning)}</span></p>`,
    )
    .join('');
  return `<section class="spelling-prompt" aria-label="拼写提示">
    <p class="section-label">词性 · 词义</p>
    ${senses}
    <p class="spelling-length">${[...entry.word].length} 个字母</p>
  </section>`;
}

function spellingAnswerTemplate(entry) {
  return `<div class="spelling-answer">
    <div class="study-word-line">
      <h3>${escapeHtml(entry.word)}</h3>
      ${speakButtonTemplate(entry.word)}
    </div>
    <p class="study-phonetic">${escapeHtml(entry.phonetic)}</p>
  </div>`;
}

function spellingBodyTemplate(entry, task) {
  const state = task.spellState || 'input';
  const prompt = spellingPromptTemplate(entry);

  if (state === 'correct') {
    return `${prompt}
      ${spellingAnswerTemplate(entry)}
      <div class="quiz-feedback" role="status">
        <p class="quiz-feedback-title">拼写正确</p>
        <p class="quiz-feedback-answer">字母顺序记住了。</p>
      </div>`;
  }

  if (state === 'wrong') {
    return `${prompt}
      ${spellingAnswerTemplate(entry)}
      <div class="quiz-feedback is-wrong" role="status">
        <p class="quiz-feedback-title">还差一点</p>
        <p class="quiz-feedback-answer">正确拼写是 <strong>${escapeHtml(entry.word)}</strong>，再拼一次。</p>
      </div>`;
  }

  return `${prompt}
    <label class="spell-input-wrap" for="spellInput">
      <span class="section-label">拼写单词</span>
      <input id="spellInput" class="spell-input" type="text" value="${escapeHtml(task.spellValue || '')}" placeholder="输入单词" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="拼写单词">
    </label>`;
}

function wordCardTemplate(entry) {
  const status = wordStatus(data, entry.id);
  const firstSense = entry.senses[0];
  const tierLabel = TIER_META[entry.tier]?.label || '';
  return `<button class="word-card method-${entry.method}" type="button" data-open-word="${escapeHtml(entry.id)}" aria-label="查看 ${escapeHtml(entry.word)} 的完整词卡">
    <span class="word-card-top">
      <span class="word-card-tags">
        <span class="method-pill method-pill--${entry.method}">${escapeHtml(METHOD_META[entry.method].long)}</span>
        ${tierLabel ? `<span class="tier-tag tier-${entry.tier}">${escapeHtml(tierLabel)}</span>` : ''}
      </span>
      ${statusPillTemplate(status)}
    </span>
    <span class="word-card-word">${escapeHtml(entry.word)}</span>
    <span class="word-card-phonetic">${escapeHtml(entry.phonetic)}</span>
    <span class="word-card-hook">${escapeHtml(entry.hook)}</span>
    <span class="word-card-sense"><span class="pos">${escapeHtml(firstSense.pos)}</span> ${escapeHtml(firstSense.meaning)}</span>
  </button>`;
}

function wordDetailTemplate(entry) {
  const status = wordStatus(data, entry.id);
  const card = data.cards[entry.id];
  const now = Date.now();
  const dueText = card ? (card.dueAt <= now ? '现在' : dueInText(card, now)) : '';
  const metaRight = card
    ? `<span><strong>下次复习</strong> · ${escapeHtml(dueText)}</span>`
    : '<span>还没有学，第一次学习时会先看记忆线索。</span>';

  return `<div class="word-detail">
    <div class="word-detail-head">
      ${methodPillTemplate(entry)}
      ${statusPillTemplate(status)}
    </div>
    <div class="word-detail-word">
      <h2 id="wordDialogTitle">${escapeHtml(entry.word)}</h2>
      ${speakButtonTemplate(entry.word)}
    </div>
    <p class="word-detail-phonetic">${escapeHtml(entry.phonetic)}</p>
    ${methodPanelTemplate(entry)}
    ${meaningPanelTemplate(entry)}
    <div class="detail-meta">
      <span><strong>学习状态</strong> · ${STATUS_LABEL[status]}</span>
      ${metaRight}
    </div>
  </div>`;
}

/* ---------- 首页 ---------- */

function renderHome() {
  const now = Date.now();
  const dashboard = getDashboard(data, WORDS, now);
  const {
    dueCount,
    todayNewCount,
    todayReviewCount,
    pendingCount,
    newGoalRemaining,
    unseenCount,
    newLearningComplete,
    spellingAvailable,
    spellingPendingCount,
    spellingDoneCount,
    goal,
  } = dashboard;

  els.newDate.textContent = formatDateCN(now);
  els.newRemaining.textContent = String(Math.min(newGoalRemaining, unseenCount));
  els.newPending.textContent = String(pendingCount);
  els.newPendingWrap.hidden = pendingCount === 0;

  if (spellingAvailable) {
    setStatusPill(els.newState, 'learning', '拼写待完成');
  } else if (newLearningComplete) {
    setStatusPill(els.newState, 'mastered', '已完成');
  } else if (todayNewCount > 0 || pendingCount > 0) {
    setStatusPill(els.newState, 'learning', '进行中');
  } else {
    setStatusPill(els.newState, 'new', '待开始');
  }

  let action = 'new';
  let label = '开始学新词';
  let disabled = false;

  if (spellingAvailable) {
    action = 'spell';
    label = '开始拼写';
  } else if (newLearningComplete) {
    action = 'none';
    label = '今日新词已完成';
    disabled = true;
  } else if (todayNewCount > 0 || pendingCount > 0) {
    label = '继续学新词';
  }

  els.newBtn.dataset.action = action;
  els.newBtn.disabled = disabled;
  els.newLabel.textContent = label;

  els.newProgressText.textContent =
    todayNewCount > goal
      ? `今日新词 ${todayNewCount}（目标 ${goal}）`
      : `今日新词 ${todayNewCount} / ${goal}`;
  els.newProgressBar.style.width = `${Math.min(
    100,
    (todayNewCount / Math.max(1, goal)) * 100,
  )}%`;

  if (spellingAvailable) {
    els.newFoot.textContent = `今日新词已经学完，还有 ${spellingPendingCount} 个词待拼写（已完成 ${spellingDoneCount} 个）。`;
  } else if (newLearningComplete) {
    els.newFoot.textContent = '今天的新词计划完成了。明天会按复习间隔再见。';
  } else if (pendingCount > 0) {
    els.newFoot.textContent = `有 ${pendingCount} 个词在四选一里选错了，会放进下一轮再记一次。`;
  } else if (todayNewCount > 0) {
    els.newFoot.textContent = '每 10 个新词一组；学完一组，四选一；选错的进下一轮。';
  } else {
    els.newFoot.textContent = `每天 ${goal} 个新词，每 10 个一组；学完一组，马上四选一。`;
  }

  els.reviewDue.textContent = String(dueCount);
  els.reviewMeta.textContent = `今天已复习 ${todayReviewCount} 个`;

  if (dueCount > 0) {
    setStatusPill(els.reviewState, 'learning', '待复习');
  } else if (todayReviewCount > 0) {
    setStatusPill(els.reviewState, 'mastered', '已完成');
  } else {
    setStatusPill(els.reviewState, 'new', '今日无复习');
  }

  els.reviewBtn.dataset.action = dueCount > 0 ? 'review' : 'none';
  els.reviewBtn.disabled = dueCount === 0;
  els.reviewLabel.textContent =
    dueCount > 0 ? '开始复习' : todayReviewCount > 0 ? '今日复习已完成' : '今日无复习';
  els.reviewFoot.textContent =
    dueCount > 0
      ? '复习昨天及更早学过的词；答对拉长间隔，答错 10 分钟后再见。'
      : '没有到期的复习。昨天学过的词会在到期时出现在这里。';

  els.statStreak.textContent = String(dashboard.streak.current);
  els.statLearned.textContent = String(dashboard.learnedCount);
  els.statLearnedTotal.textContent = `/ ${dashboard.totalWords}`;
  els.statMastered.textContent = String(dashboard.masteredCount);
  els.statTodayNew.textContent = String(todayNewCount);
  els.statTodayGoal.textContent = `/ ${goal}`;

  const streak = dashboard.streak.current;
  els.topStreakLabel.textContent = streak > 0 ? `连续 ${streak} 天` : '今天开始';
  els.topStreak.setAttribute(
    'aria-label',
    streak > 0 ? `已连续学习 ${streak} 天` : '连续学习：今天开始',
  );
}

/* ---------- 词库 ---------- */

function renderLibrary() {
  document.querySelectorAll('[data-filter-status]').forEach((button) => {
    const active = button.dataset.filterStatus === ui.library.status;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-filter-tier]').forEach((button) => {
    const active = button.dataset.filterTier === ui.library.tier;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-filter-method]').forEach((button) => {
    const active = button.dataset.filterMethod === ui.library.method;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  const query = ui.library.query.trim().toLowerCase();
  const filtered = WORDS.filter((entry) => {
    const status = wordStatus(data, entry.id);
    if (ui.library.status !== 'all' && status !== ui.library.status) return false;
    if (ui.library.tier !== 'all' && entry.tier !== ui.library.tier) return false;
    if (ui.library.method !== 'all' && entry.method !== ui.library.method) return false;
    if (!query) return true;

    const haystack = [
      entry.word,
      entry.phonetic,
      entry.hook,
      entry.story,
      entry.example?.en || '',
      entry.example?.zh || '',
      ...entry.senses.map((sense) => `${sense.pos} ${sense.meaning}`),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  const allFilters =
    !query && ui.library.status === 'all' && ui.library.tier === 'all' && ui.library.method === 'all';
  const shown = filtered.slice(0, ui.library.limit);

  if (els.libraryCount) els.libraryCount.textContent = `${WORDS.length} 个词`;
  els.librarySummary.textContent = allFilters
    ? `共 ${WORDS.length} 个词 · 谐音 ${WORD_STATS.sound} 个 · 词根 ${WORD_STATS.root} 个 · 按真题高频排序`
    : `找到 ${filtered.length} 个词${filtered.length > shown.length ? ` · 显示前 ${shown.length} 个` : ''}`;

  els.clearSearch.hidden = ui.library.query.length === 0;

  if (filtered.length === 0) {
    els.wordGrid.innerHTML = `<div class="library-empty">
      <div class="empty-glyph" aria-hidden="true">?</div>
      <h3>没有找到匹配的词</h3>
      <p>换个关键词，或者把筛选放宽一点。</p>
      <button class="btn btn-ghost" type="button" data-clear-filters>清除筛选</button>
    </div>`;
    els.libraryMoreWrap.hidden = true;
    return;
  }

  els.wordGrid.innerHTML = shown.map(wordCardTemplate).join('');

  const hasMore = filtered.length > shown.length;
  els.libraryMoreWrap.hidden = !hasMore;
  if (hasMore) {
    els.libraryMoreNote.textContent = `已显示 ${shown.length} / ${filtered.length} 个词`;
  }
}

function clearSearch() {
  ui.library.query = '';
  els.searchInput.value = '';
  renderLibrary();
  els.searchInput.focus({ preventScroll: true });
}

function clearLibraryFilters() {
  ui.library.query = '';
  ui.library.status = 'all';
  ui.library.tier = 'all';
  ui.library.method = 'all';
  ui.library.limit = LIBRARY_PAGE;
  els.searchInput.value = '';
  renderLibrary();
  els.searchInput.focus({ preventScroll: true });
}

/* ---------- 设置 ---------- */

function renderSettings() {
  const goal = data.settings.dailyNewGoal;

  document.querySelectorAll('[data-goal]').forEach((button) => {
    const active = Number(button.dataset.goal) === goal;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  els.goalHint.textContent = `每天学 ${goal} 个新词（以词库剩余数量为限）；每 10 个一组，学完四选一；选错的进下一轮，直到全部记住。`;
  els.goalBankNote.textContent = `当前词库 ${WORDS.length} 个考研大纲词，其中 ${WORD_STATS.tiers.core || 0} 个核心词排在最前；当天可学数量不会超过剩余词数。`;
  els.spellingToggle.checked = Boolean(data.settings.spellingEnabled);
  els.spellingStateLabel.textContent = data.settings.spellingEnabled ? '已开启' : '未开启';
}

/* ---------- 版本与更新 ---------- */

const CHANNEL_LABEL = { stable: '正式版', beta: '测试版' };

// 提示条可以被关掉（关掉后本次使用不再弹），下次启动重新判断。
let updateBarDismissed = false;
let updater = null;

function currentVersionLabel() {
  return `当前 v${APP_VERSION} · 构建 ${APP_BUILD_ID} · ${CHANNEL_LABEL[APP_CHANNEL] || APP_CHANNEL}`;
}

function updateBarTitle(state) {
  if (!state.remote) return '发现新版本';
  return state.remote.kind === 'build' ? `v${state.remote.version} 有新构建` : `发现新版本 v${state.remote.version}`;
}

function updateBarText() {
  return isNativeApp()
    ? '点「立即更新」打开安装包下载页，下载后覆盖安装即可。'
    : '点「立即更新」换上新版，页面会自动刷新。';
}

function renderUpdateCard(state) {
  els.updateStatus.textContent = describeStatus(state);
  els.updateMeta.textContent = currentVersionLabel();

  const notes = state.remote?.notes || [];
  const showNotes = Boolean(notes.length) && (state.status === UPDATE_STATUS.available || state.status === UPDATE_STATUS.skipped);
  els.updateNotes.hidden = !showNotes;
  els.updateNotes.innerHTML = showNotes ? notes.slice(0, 6).map((note) => `<li>${escapeHtml(note)}</li>`).join('') : '';

  els.autoUpdateToggle.checked = Boolean(state.settings?.autoCheck);
  els.autoUpdateLabel.textContent = state.settings?.autoCheck ? '自动检查更新' : '自动检查已关闭';

  const canApply = Boolean(state.canApply) && (state.status === UPDATE_STATUS.available || state.status === UPDATE_STATUS.skipped);
  els.applyUpdateBtn.hidden = !canApply;
  els.skipUpdateBtn.hidden = state.status !== UPDATE_STATUS.available;
  els.checkUpdateBtn.disabled = state.status === UPDATE_STATUS.checking || state.status === UPDATE_STATUS.applying;
  els.checkUpdateBtn.textContent = state.status === UPDATE_STATUS.checking ? '检查中…' : '检查更新';
}

function renderUpdateBar(state) {
  const show = !updateBarDismissed && state.status === UPDATE_STATUS.available && Boolean(state.canApply);
  els.updateBar.hidden = !show;
  if (!show) return;
  els.updateBarTitle.textContent = updateBarTitle(state);
  els.updateBarText.textContent = updateBarText();
}

function renderUpdate(state) {
  renderUpdateCard(state);
  renderUpdateBar(state);
}

function dismissUpdateBar() {
  updateBarDismissed = true;
  els.updateBar.hidden = true;
}

function setupUpdater() {
  updater = createUpdateController({
    isNativeApp,
    onState: renderUpdate,
    reload: () => window.location.reload(),
    nativeApply: async ({ url }) => {
      if (!url) throw new Error('还没有放出安装包');
      window.open(url, '_blank', 'noopener');
    },
  });

  updater.init();
  renderUpdate(updater.getState());

  // 打开应用、切回前台、恢复联网各查一次，平时每 30 分钟一次。
  window.setTimeout(() => updater?.maybeAutoCheck(), FIRST_CHECK_DELAY_MS);
  window.setInterval(() => updater?.maybeAutoCheck(), CHECK_INTERVAL_MS);
  window.addEventListener('online', () => updater?.maybeAutoCheck());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updater?.maybeAutoCheck();
  });
}

/* ---------- 词卡详情 ---------- */

function openWordDialog(id) {
  const entry = WORD_BY_ID.get(id);
  if (!entry) return;
  els.wordDialogBody.innerHTML = wordDetailTemplate(entry);
  showDialog(els.wordDialog);
}

function closeWordDialog() {
  if (els.wordDialog.open) els.wordDialog.close();
}

/* ---------- 学习会话 ---------- */

function cloneSections(sections) {
  return sections.map((section) => ({
    ...section,
    items: section.items.map((item) => ({ ...item })),
  }));
}

function createSession(kind) {
  return {
    kind,
    sections: [],
    items: [],
    sectionIndex: 0,
    current: null,
    stage: null,
    initialTotal: 0,
    doneKeys: new Set(),
    round: 0,
    stats: {
      learned: 0,
      relearned: 0,
      reviewed: 0,
      reviewedCorrect: 0,
      quizAnswered: 0,
      quizCorrect: 0,
      spellingCorrect: 0,
    },
    complete: false,
  };
}

function takeNextTask(session) {
  if (session.kind === 'spell') {
    const next = session.items.shift();
    if (next) {
      session.current = next;
      session.stage = 'input';
      return true;
    }
    session.current = null;
    session.stage = null;
    session.complete = true;
    return false;
  }

  while (session.sectionIndex < session.sections.length) {
    const section = session.sections[session.sectionIndex];
    const next = section.items.shift();
    if (next) {
      session.current = next;
      session.stage = next.mode === 'learn' ? 'method' : 'question';
      return true;
    }
    session.sectionIndex += 1;
  }

  session.current = null;
  session.stage = null;
  session.complete = true;
  return false;
}

function setStudyActions(html) {
  els.studyActions.innerHTML = html;
  els.studyActions.hidden = html.trim().length === 0;
}

function showStudyDialog() {
  if (!els.studyDialog.open) {
    els.studyDialog.showModal();
    syncBodyModal();
  }
}

function applyNewRound(session, plan) {
  session.sections = cloneSections(plan.sections);
  session.sectionIndex = 0;
  session.current = null;
  session.stage = null;
  session.round = plan.round;
  session.initialTotal = plan.taskTotal;
  session.doneKeys = new Set();
  session.complete = false;
  takeNextTask(session);
}

function beginSpelling(session, plan) {
  session.kind = 'spell';
  session.sections = [];
  session.sectionIndex = 0;
  session.items = plan.items.map((item) => ({ ...item, spellState: 'input' }));
  session.current = null;
  session.stage = null;
  session.initialTotal = plan.total;
  session.doneKeys = new Set();
  session.complete = false;
  takeNextTask(session);
}

function openNewStudy() {
  const now = Date.now();
  const dashboard = getDashboard(data, WORDS, now);

  if (dashboard.newLearningComplete) {
    if (dashboard.spellingAvailable) {
      openSpellingStudy();
      return;
    }
    showToast('今天的新词计划已经完成了。');
    renderHome();
    return;
  }

  const plan = startNewRound(data, WORDS, now);
  if (!plan) {
    showToast('今天没有待学的新词了。');
    renderHome();
    return;
  }

  commitState(plan.state);
  const session = createSession('new');
  applyNewRound(session, plan);
  ui.session = session;
  showStudyDialog();
  renderStudy('action', true);
}

function openReviewStudy() {
  const plan = buildReviewSession(data, WORDS, Date.now());
  if (plan.taskTotal === 0) {
    showToast('今天没有到期的复习。');
    renderHome();
    return;
  }

  const session = createSession('review');
  session.sections = cloneSections(plan.sections);
  session.initialTotal = plan.taskTotal;
  ui.session = session;
  takeNextTask(session);
  showStudyDialog();
  renderStudy('action', true);
}

function openSpellingStudy() {
  const plan = buildSpellingSession(data, WORDS, Date.now());
  if (plan.total === 0) {
    showToast('今天没有需要拼写的新词。');
    renderHome();
    return;
  }

  const session = createSession('spell');
  beginSpelling(session, plan);
  ui.session = session;
  showStudyDialog();
  renderStudy('action', true);
}

function handleNewRoundFinished(session) {
  const now = Date.now();
  const dashboard = getDashboard(data, WORDS, now);

  if (!dashboard.newLearningComplete) {
    const plan = startNewRound(data, WORDS, now);
    if (plan) {
      commitState(plan.state);
      applyNewRound(session, plan);
      if (plan.relearnCount > 0) {
        showToast(`有 ${plan.relearnCount} 个词要再记一次，已放进下一轮。`, 2400);
      }
      return;
    }
  }

  if (dashboard.spellingAvailable) {
    const plan = buildSpellingSession(data, WORDS, now);
    if (plan.total > 0) {
      beginSpelling(session, plan);
      return;
    }
  }

  session.complete = true;
}

function renderCompletion(session, focusMode, resetScroll) {
  const dashboard = getDashboard(data, WORDS, Date.now());
  const stats = [];

  if (session.stats.learned > 0) {
    stats.push({ value: String(session.stats.learned), label: '个新词第一次记住' });
  }
  if (session.stats.relearned > 0) {
    stats.push({ value: String(session.stats.relearned), label: '个词再记一次' });
  }
  if (session.stats.reviewed > 0) {
    stats.push({ value: String(session.stats.reviewed), label: '道到期复习' });
  }
  if (session.stats.quizAnswered > 0) {
    stats.push({
      value: `${session.stats.quizCorrect} / ${session.stats.quizAnswered}`,
      label: '四选一答对',
    });
  }
  if (session.stats.spellingCorrect > 0) {
    stats.push({ value: String(session.stats.spellingCorrect), label: '个词拼写正确' });
  }

  let kicker = '本轮完成';
  let title = '这些词，又见了一面';
  let heading = '这一轮，收好了。';
  let message = '记住的，会把间隔拉长；答错的，会更快回来。下一次见面，它们会比这次更熟一点。';
  let next = '下一批复习已经按间隔排好，首页会提醒你。';

  if (session.kind === 'new') {
    kicker = '新词完成';
    title = '今天的新词，学完了。';
    heading = '这一轮，收好了。';
    message = '每 10 个一组的四选一都通过了。记住的，会按间隔再见面。';
    next = '首页的复习会按间隔提醒你。';
  } else if (session.kind === 'review') {
    kicker = '复习完成';
    title = '到期的词，复习完了。';
    heading = '到期复习，清完了。';
    message = '记住的，会把间隔拉长；答错的，10 分钟后会再回来。';
    next = '下一次到期时，它们会再出现在复习里。';
  } else if (session.kind === 'spell') {
    kicker = '拼写完成';
    title = '今天的拼写，也收好了。';
    heading = '字母，也记住了。';
    message = '词性和词义记住了，字母也拼出来了。';
    next = '明天复习时，再和它们见一面。';
  }

  els.studyKicker.textContent = kicker;
  els.studyTitle.textContent = title;
  els.studyProgressFill.style.width = '100%';
  els.studyProgressText.textContent = '全部完成';
  els.studyBody.innerHTML = `<div class="completion">
    <div class="completion-mark" aria-hidden="true">${ICONS.check}</div>
    <h3>${escapeHtml(heading)}</h3>
    <p>${escapeHtml(message)}</p>
    <div class="completion-stats">
      ${stats
        .map(
          (stat) =>
            `<div class="completion-stat"><strong>${escapeHtml(stat.value)}</strong><span>${escapeHtml(stat.label)}</span></div>`,
        )
        .join('')}
    </div>
    <p class="completion-next">${escapeHtml(next)}</p>
  </div>`;

  const actions = [];
  if (session.kind === 'review') {
    if (!dashboard.newLearningComplete) {
      actions.push('<button class="btn btn-ghost" type="button" data-study-action="go-new">去学新词</button>');
    } else if (dashboard.spellingAvailable) {
      actions.push('<button class="btn btn-ghost" type="button" data-study-action="go-spell">去拼写</button>');
    }
  } else if (dashboard.dueCount > 0) {
    actions.push(
      `<button class="btn btn-ghost" type="button" data-study-action="go-review">去复习 ${dashboard.dueCount} 个到期词</button>`,
    );
  }
  actions.push('<button class="btn btn-primary" type="button" data-study-action="finish">回到首页</button>');
  setStudyActions(actions.join(''));

  if (resetScroll) els.studyBody.scrollTop = 0;
  focusStudy(focusMode);
}

function renderStudy(focusMode = 'action', resetScroll = false) {
  const session = ui.session;
  if (!session) return;

  if (session.complete) {
    renderCompletion(session, focusMode, resetScroll);
    return;
  }

  const current = session.current;
  const entry = current ? WORD_BY_ID.get(current.id) : null;
  if (!current || !entry) return;

  const isLearn = current.mode === 'learn';
  const isQuiz = current.mode === 'review' || current.mode === 'quiz';
  const isSpell = current.mode === 'spell';
  const revealed = isLearn
    ? session.stage === 'revealed'
    : isQuiz && session.stage === 'feedback';

  let percent = 0;
  let progressText = '';

  if (session.kind === 'new') {
    const dashboard = getDashboard(data, WORDS, Date.now());
    percent = Math.min(
      100,
      Math.round((dashboard.todayNewCount / Math.max(1, dashboard.goal)) * 100),
    );
    progressText = `今日新词 ${dashboard.todayNewCount} / ${dashboard.goal}`;
  } else {
    const remaining = Math.max(0, session.initialTotal - session.doneKeys.size);
    percent = session.initialTotal
      ? Math.round((session.doneKeys.size / session.initialTotal) * 100)
      : 0;
    progressText = session.kind === 'spell' ? `还剩 ${remaining} 个词` : `还剩 ${remaining} 项`;
  }

  if (isLearn) {
    els.studyKicker.textContent = `新词 · 第 ${session.round} 轮${current.relearn ? ' · 再记一次' : ''}`;
    els.studyTitle.textContent =
      entry.method === 'root' ? '先看词根线索，再看词义' : '先记声音，再看词义';
  } else if (current.mode === 'review') {
    els.studyKicker.textContent = '到期复习 · 4 选 1';
    els.studyTitle.textContent = '看英文，选出词义';
  } else if (current.mode === 'quiz') {
    els.studyKicker.textContent = `新词复习 · 第 ${session.round} 轮`;
    els.studyTitle.textContent = '刚学完，趁热再认一遍';
  } else {
    els.studyKicker.textContent = '拼写 · 今日新词';
    els.studyTitle.textContent = '看词性和词义，拼出单词';
  }

  els.studyProgressFill.style.width = `${percent}%`;
  els.studyProgressText.textContent = progressText;

  let body = '';

  if (isLearn) {
    body = studyWordTemplate(entry, { relearn: Boolean(current.relearn) });
    body += revealed
      ? meaningPanelTemplate(entry) + methodPanelTemplate(entry, { compact: true })
      : methodPanelTemplate(entry) + lockedMeaningTemplate();
  } else if (isSpell) {
    body = spellingBodyTemplate(entry, current);
  } else {
    body = quizBodyTemplate(
      entry,
      current,
      current.mode === 'review' ? '到期复习' : '新词复习',
      Boolean(current.selectedId),
    );
  }

  els.studyBody.innerHTML = body;

  els.studyBody.dataset.wordId = entry.id;

  els.studyBody.dataset.mode = current.mode;

  if (isLearn && !revealed) {
    setStudyActions(
      `<button class="btn btn-primary btn-full" type="button" data-study-action="reveal">看词性与词义${ICONS.arrow}</button>`,
    );
  } else if (isLearn) {
    setStudyActions(`<button class="btn btn-ghost" type="button" data-study-action="later">还没记牢 · 稍后再看</button>
      <button class="btn btn-primary" type="button" data-study-action="remember">记住了 · 下一个</button>`);
  } else if (isSpell) {
    if (current.spellState === 'correct') {
      const isLast = session.doneKeys.size + 1 >= session.initialTotal;
      setStudyActions(
        `<button class="btn btn-primary btn-full" type="button" data-study-action="next">${
          isLast ? '完成拼写' : '下一个'
        }${ICONS.arrow}</button>`,
      );
    } else if (current.spellState === 'wrong') {
      setStudyActions(
        `<button class="btn btn-primary btn-full" type="button" data-study-action="spell-retry">再拼一次${ICONS.arrow}</button>`,
      );
    } else {
      setStudyActions(
        `<button class="btn btn-primary btn-full" type="button" data-study-action="spell-check">检查拼写${ICONS.arrow}</button>`,
      );
    }
  } else if (!revealed) {
    setStudyActions('');
  } else {
    const isLast = session.doneKeys.size + 1 >= session.initialTotal;
    const label = isLast ? (session.kind === 'new' ? '完成本轮' : '查看结果') : '下一个';
    setStudyActions(
      `<button class="btn btn-primary btn-full" type="button" data-study-action="next">${label}${ICONS.arrow}</button>`,
    );
  }

  if (resetScroll) els.studyBody.scrollTop = 0;
  focusStudy(focusMode);
}

function focusStudy(mode) {
  window.requestAnimationFrame(() => {
    if (!els.studyDialog.open) return;

    const session = ui.session;
    if (
      mode === 'action' &&
      session &&
      session.kind === 'spell' &&
      session.stage === 'input'
    ) {
      els.studyBody.querySelector('#spellInput')?.focus({ preventScroll: true });
      return;
    }

    if (mode === 'body') {
      els.studyBody.focus({ preventScroll: true });
      return;
    }

    if (mode === 'action') {
      let target = null;

      if (!els.studyActions.hidden) {
        target =
          els.studyActions.querySelector('.btn-primary') ||
          els.studyActions.querySelector('button');
      }

      if (!target) {
        target =
          els.studyBody.querySelector('.quiz-option:not([disabled])') ||
          els.studyBody.querySelector('.quiz-option') ||
          els.studyBody;
      }

      target?.focus({ preventScroll: true });
    }
  });
}

function advanceSession({ requeue = false } = {}) {
  const session = ui.session;
  if (!session || !session.current) return;

  const finished = session.current;

  if (session.kind === 'spell') {
    session.doneKeys.add(finished.key);
  } else {
    const section = session.sections[session.sectionIndex];
    if (requeue && section) {
      section.items.push(finished);
    } else {
      session.doneKeys.add(finished.key);
    }
  }

  session.current = null;
  session.stage = null;
  takeNextTask(session);

  if (session.kind === 'new' && session.complete) {
    handleNewRoundFinished(session);
  }

  renderStudy('action', true);
}

function submitSpelling() {
  const session = ui.session;
  if (!session || session.kind !== 'spell' || !session.current) return;
  const current = session.current;
  if (current.mode !== 'spell' || current.spellState !== 'input') return;

  const entry = WORD_BY_ID.get(current.id);
  if (!entry) return;

  const input = els.studyBody.querySelector('#spellInput');
  const value = input ? input.value : '';
  current.spellValue = value;

  if (isSpellingCorrect(entry.word, value)) {
    const next = recordSpelling(data, entry.id, true, Date.now());
    if (next !== data) commitState(next);
    session.stats.spellingCorrect += 1;
    current.spellState = 'correct';
  } else {
    current.spellState = 'wrong';
  }

  session.stage = 'feedback';
  renderStudy('action');
  playWordAudio(entry.word);
}

function handleStudyAction(action) {
  const session = ui.session;
  if (!session) return;

  if (action === 'finish') {
    els.studyDialog.close();
    return;
  }

  if (action === 'go-review') {
    openReviewStudy();
    return;
  }

  if (action === 'go-new') {
    openNewStudy();
    return;
  }

  if (action === 'go-spell') {
    openSpellingStudy();
    return;
  }

  if (session.complete || !session.current) return;

  const current = session.current;

  if (session.kind === 'spell') {
    if (action === 'spell-check') {
      submitSpelling();
      return;
    }
    if (action === 'spell-retry') {
      current.spellState = 'input';
      current.spellValue = '';
      session.stage = 'input';
      renderStudy('action');
      return;
    }
    if (action === 'next' && session.stage === 'feedback' && current.spellState === 'correct') {
      advanceSession({ requeue: false });
    }
    return;
  }

  const isLearn = current.mode === 'learn';

  if (isLearn && action === 'reveal') {
    const entry = WORD_BY_ID.get(current.id);
    session.stage = 'revealed';
    renderStudy('body');
    if (entry) playWordAudio(entry.word);
    return;
  }

  if (isLearn && action === 'later') {
    advanceSession({ requeue: true });
    return;
  }

  if (isLearn && action === 'remember') {
    const now = Date.now();
    if (current.relearn) {
      session.stats.relearned += 1;
    } else if (!data.cards[current.id]) {
      const next = learnWord(data, current.id, now);
      if (next !== data) {
        session.stats.learned += 1;
        commitState(next);
      }
    }
    advanceSession({ requeue: false });
    return;
  }

  if (!isLearn && action === 'next' && session.stage === 'feedback') {
    advanceSession({ requeue: false });
  }
}

function handleQuizOption(optionId) {
  const session = ui.session;
  if (!session || session.complete || !session.current) return;

  const current = session.current;
  if (current.mode !== 'review' && current.mode !== 'quiz') return;
  if (session.stage !== 'question') return;

  const option = current.options?.find((item) => item.id === optionId);
  if (!option) return;

  const correct = option.id === current.correctId;
  current.selectedId = option.id;
  current.correct = correct;

  if (current.mode === 'review') {
    const next = reviewWord(data, current.id, correct ? 'good' : 'again', Date.now());
    session.stats.reviewed += 1;
    session.stats.reviewedCorrect += correct ? 1 : 0;
    commitState(next);
  } else {
    const next = recordNewQuiz(data, current.id, correct, Date.now());
    if (next !== data) commitState(next);
    session.stats.quizAnswered += 1;
    session.stats.quizCorrect += correct ? 1 : 0;
  }

  session.stage = 'feedback';
  renderStudy('body');

  const entry = WORD_BY_ID.get(current.id);
  if (entry) playWordAudio(entry.word);
}

function handleStudyClosed() {
  syncBodyModal();
  if (els.studyDialog.open) return;
  ui.session = null;
  refreshBackground();
}

/* ---------- 状态保存 ---------- */

function refreshBackground() {
  renderHome();
  if (ui.view === 'vocabulary') renderLibrary();
  if (ui.view === 'settings') renderSettings();
}

function commitState(next) {
  data = next;
  const saved = saveState(data);
  refreshBackground();
  if (!saved && !ui.storageWarned) {
    ui.storageWarned = true;
    showToast('记录暂时只保存在当前页面，刷新后会丢失。请检查浏览器的本地存储权限。');
  }
  return saved;
}

function setDailyGoal(value) {
  if (!Number.isFinite(value) || value === data.settings.dailyNewGoal) return;
  commitState(updateDailyGoal(data, value));
  showToast(`每日新词已改为 ${data.settings.dailyNewGoal} 个`);
}

function setSpellingEnabled(enabled) {
  commitState(updateSpellingEnabled(data, enabled));
  renderSettings();
  showToast(enabled ? '拼写功能已开启' : '拼写功能已关闭');
}

function resetProgress() {
  const cleared = clearState();
  data = createState();
  els.confirmDialog.close('confirm');
  refreshBackground();
  renderSettings();
  showToast(cleared ? '学习记录已清空。' : '清空没有完全成功，请检查浏览器的本地存储权限。');
}

/* ---------- 导航 ---------- */

function normalizeView(name) {
  const target = VIEW_ALIASES[name] || name;
  return VIEW_NAMES.includes(target) ? target : 'home';
}

function getViewFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  return normalizeView(raw);
}

function syncNav(name) {
  document.querySelectorAll('.top-nav [data-nav], .tabbar [data-nav]').forEach((button) => {
    const active = button.dataset.nav === name;
    button.classList.toggle('is-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function setView(name, { scroll = true } = {}) {
  const target = normalizeView(name);
  ui.view = target;

  for (const view of els.views) {
    view.hidden = view.dataset.view !== target;
  }

  syncNav(target);

  if (target === 'home') renderHome();
  else if (target === 'vocabulary') renderLibrary();
  else renderSettings();

  if (scroll) {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }
}

function navigate(name) {
  const target = normalizeView(name);

  if (ui.view === target) {
    setView(target);
    return;
  }

  if (window.location.hash === `#${target}`) {
    setView(target);
  } else {
    window.location.hash = target;
  }
}

/* ---------- 朗读与点击事件 ---------- */

function playWordAudio(word, { notify = true } = {}) {
  if (!word) return Promise.resolve(false);

  return speakWord(word).then((ok) => {
    if (!ok && notify) {
      showToast('朗读没有启动，请检查设备音量后再试一次。');
    }
    return ok;
  });
}

function handleSpeak(button) {
  const word = button.dataset.speak;
  if (!word) return;

  if (!canSpeak()) {
    showToast('当前浏览器不支持播放音频，换一个浏览器再试试。');
    return;
  }

  button.classList.remove('is-speaking');
  void button.offsetWidth;
  button.classList.add('is-speaking');

  playWordAudio(word).then((ok) => {
    if (ok) {
      window.setTimeout(() => button.classList.remove('is-speaking'), 900);
    } else {
      button.classList.remove('is-speaking');
    }
  });
}

function handleDocumentClick(event) {
  if (!(event.target instanceof Element)) return;

  const navButton = event.target.closest('[data-nav]');
  if (navButton) {
    navigate(navButton.dataset.nav);
    return;
  }

  const speakButton = event.target.closest('[data-speak]');
  if (speakButton) {
    handleSpeak(speakButton);
    return;
  }

  const wordButton = event.target.closest('[data-open-word]');
  if (wordButton) {
    openWordDialog(wordButton.dataset.openWord);
    return;
  }

  const quizOption = event.target.closest('[data-quiz-option]');
  if (quizOption) {
    handleQuizOption(quizOption.dataset.quizOption);
    return;
  }

  const studyButton = event.target.closest('[data-study-action]');
  if (studyButton) {
    handleStudyAction(studyButton.dataset.studyAction, studyButton);
    return;
  }

  const statusButton = event.target.closest('[data-filter-status]');
  if (statusButton) {
    ui.library.status = statusButton.dataset.filterStatus;
    ui.library.limit = LIBRARY_PAGE;
    renderLibrary();
    return;
  }

  const tierButton = event.target.closest('[data-filter-tier]');
  if (tierButton) {
    ui.library.tier = tierButton.dataset.filterTier;
    ui.library.limit = LIBRARY_PAGE;
    renderLibrary();
    return;
  }

  const methodButton = event.target.closest('[data-filter-method]');
  if (methodButton) {
    ui.library.method = methodButton.dataset.filterMethod;
    ui.library.limit = LIBRARY_PAGE;
    renderLibrary();
    return;
  }

  const clearButton = event.target.closest('[data-clear-filters]');
  if (clearButton) {
    clearLibraryFilters();
    return;
  }

  const goalButton = event.target.closest('[data-goal]');
  if (goalButton) {
    setDailyGoal(Number(goalButton.dataset.goal));
  }
}

function bindEvents() {
  els.newBtn.addEventListener('click', () => {
    const action = els.newBtn.dataset.action;
    if (action === 'new') openNewStudy();
    else if (action === 'spell') openSpellingStudy();
  });

  els.reviewBtn.addEventListener('click', () => {
    if (els.reviewBtn.dataset.action === 'review') openReviewStudy();
  });

  els.spellingToggle.addEventListener('change', () => {
    setSpellingEnabled(els.spellingToggle.checked);
  });

  els.studyClose.addEventListener('click', () => {
    if (els.studyDialog.open) els.studyDialog.close();
  });

  els.studyDialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    if (!(event.target instanceof HTMLElement) || event.target.id !== 'spellInput') return;
    event.preventDefault();
    submitSpelling();
  });

  els.wordDialogClose.addEventListener('click', closeWordDialog);

  els.wordDialog.addEventListener('click', (event) => {
    if (event.target === els.wordDialog) closeWordDialog();
  });

  els.confirmDialog.addEventListener('click', (event) => {
    if (event.target === els.confirmDialog) els.confirmDialog.close('cancel');
  });

  els.resetBtn.addEventListener('click', () => showDialog(els.confirmDialog));
  els.confirmCancel.addEventListener('click', () => els.confirmDialog.close('cancel'));
  els.confirmOk.addEventListener('click', resetProgress);

  els.searchInput.addEventListener('input', () => {
    ui.library.query = els.searchInput.value;
    ui.library.limit = LIBRARY_PAGE;
    renderLibrary();
  });
  els.clearSearch.addEventListener('click', clearSearch);
  els.libraryMore.addEventListener('click', () => {
    ui.library.limit += LIBRARY_PAGE;
    renderLibrary();
  });

  els.wordDialog.addEventListener('close', syncBodyModal);
  els.confirmDialog.addEventListener('close', syncBodyModal);
  els.studyDialog.addEventListener('close', handleStudyClosed);

  document.addEventListener('click', handleDocumentClick);

  window.addEventListener('hashchange', () => {
    setView(getViewFromHash());
  });

  els.checkUpdateBtn.addEventListener('click', () => {
    updater?.check({ manual: true });
  });

  els.applyUpdateBtn.addEventListener('click', () => {
    updater?.apply();
  });

  els.skipUpdateBtn.addEventListener('click', () => {
    updater?.skipVersion();
    showToast('这一版不再提醒，下次发版再说。');
  });

  els.autoUpdateToggle.addEventListener('change', () => {
    updater?.setAutoCheck(els.autoUpdateToggle.checked);
    showToast(els.autoUpdateToggle.checked ? '已开启自动检查更新' : '已关闭自动检查更新');
  });

  els.updateBarApply.addEventListener('click', () => {
    updater?.apply();
  });

  els.updateBarLater.addEventListener('click', dismissUpdateBar);
  els.updateBarClose.addEventListener('click', dismissUpdateBar);
}

/* ---------- 启动 ---------- */

function isNativeApp() {
  return (
    Boolean(window.Capacitor?.isNativePlatform?.()) ||
    (window.location.protocol === 'https:' && window.location.hostname === 'localhost')
  );
}

function registerServiceWorker() {
  // Android 打包版本身就把静态资源放在安装包内，不需要再套一层 Service Worker。
  if (isNativeApp() || !('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then(watchServiceWorker)
      .catch(() => {
        // 离线安装失败不影响在线的学习流程。
      });
  };

  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}

/** Service Worker 装了新缓存时顺手复查一次版本，两条更新路径互不依赖。 */
function watchServiceWorker(registration) {
  const report = () => {
    if (navigator.serviceWorker.controller) updater?.noteServiceWorkerUpdate(true);
  };

  if (registration.waiting) report();

  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') report();
    });
  });
}

function init() {
  renderSettings();
  renderHome();
  bindEvents();
  setupUpdater();
  setView(getViewFromHash(), { scroll: false });
  registerServiceWorker();

  window.setInterval(() => {
    if (
      !document.hidden &&
      !els.studyDialog.open &&
      !els.wordDialog.open &&
      !els.confirmDialog.open &&
      ui.view === 'home'
    ) {
      renderHome();
    }
  }, 60_000);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (ui.view === 'home') renderHome();
    if (ui.view === 'vocabulary') renderLibrary();
    if (ui.view === 'settings') renderSettings();
  });
}

init();
