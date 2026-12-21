/**
 * 《音记》学习引擎（纯逻辑，不依赖浏览器）。
 *
 * 设计目标：
 * - 首次学习：记住一条联想线索，把词加入复习队列；
 * - 新词每 10 个一组，学完立刻做一轮四选一；选错的词进入下一轮再记一次；
 * - 新词计划完成后，可以按设置进入当日新词拼写；
 * - 到期复习用四选一检查：答对升一级，答错 10 分钟后再见；
 * - 今日计划：按每日目标（10–200，每 10 个一档）学新词，复习单独安排到期词；
 * - 连续学习：只要当天完成过任意一张卡，就算当天来过。
 *
 * 状态全部是可 JSON 序列化的普通对象，方便直接存进 localStorage。
 */

export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

/** 等级 1–6 对应的复习间隔（天）。等级越高，间隔越长。 */
export const INTERVALS_DAYS = [1, 2, 4, 7, 15, 30];
export const MAX_LEVEL = INTERVALS_DAYS.length;
/** 到达等级 5（间隔 15 天）后，界面上显示为「已掌握」。 */
export const MASTERED_LEVEL = 5;
export const NEW_GOAL_OPTIONS = Array.from({ length: 20 }, (_, index) => (index + 1) * 10);
export const DEFAULT_DAILY_NEW_GOAL = 10;
/** 每学完多少个新词，插入一轮四选一巩固。 */
export const ROUND_SIZE = 10;

export const RATINGS = Object.freeze({
  again: { label: '没想起来', nextHint: '10 分钟后再见' },
  fuzzy: { label: '有点模糊', nextHint: '缩短间隔，明天再见' },
  good: { label: '想起来了', nextHint: '拉长间隔，下次再见' },
});

function emptyDaily() {
  return {
    newIds: [],
    reviewedIds: [],
    reviewCount: 0,
    pendingIds: [],
    spellingIds: [],
    newRound: 0,
  };
}

function normalizeGoal(goal) {
  return NEW_GOAL_OPTIONS.includes(goal) ? goal : DEFAULT_DAILY_NEW_GOAL;
}

function uniqueStrings(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item) => typeof item === 'string' && item))];
}

function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

function isFiniteNumber(value) {
  return Number.isFinite(Number(value));
}

/** 生成本地日期键，例如 2026-12-16。 */
export function dateKey(timestamp = Date.now()) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 取本地日期的前一天，用于判断连续学习。 */
export function previousDateKey(key) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() - 1);
  return dateKey(date.getTime());
}

export function createState() {
  return {
    version: 1,
    cards: {},
    daily: {},
    streak: { current: 0, longest: 0, lastDay: null },
    settings: { dailyNewGoal: DEFAULT_DAILY_NEW_GOAL, spellingEnabled: false },
  };
}

/**
 * 把从 localStorage 读到的任意值整理成合法状态。
 * 未知字段会被丢弃，坏掉的日期会退回到「现在」。
 */
export function normalizeState(raw, now = Date.now()) {
  const base = createState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const cards = {};
  if (raw.cards && typeof raw.cards === 'object' && !Array.isArray(raw.cards)) {
    for (const [id, value] of Object.entries(raw.cards)) {
      if (!id || !value || typeof value !== 'object' || Array.isArray(value)) continue;

      const level = clampInt(value.level, 1, MAX_LEVEL, 1);
      const dueAt = isFiniteNumber(value.dueAt)
        ? Number(value.dueAt)
        : now + INTERVALS_DAYS[level - 1] * DAY_MS;
      const learnedAt = isFiniteNumber(value.learnedAt) ? Number(value.learnedAt) : now;
      const lastReviewedAt = isFiniteNumber(value.lastReviewedAt)
        ? Number(value.lastReviewedAt)
        : learnedAt;

      cards[id] = {
        level,
        dueAt,
        learnedAt,
        lastReviewedAt,
        reps: Math.max(0, clampInt(value.reps, 0, 100000, 0)),
        lapses: Math.max(0, clampInt(value.lapses, 0, 100000, 0)),
        ...(typeof value.lastRating === 'string' ? { lastRating: value.lastRating } : {}),
      };
    }
  }

  const daily = {};
  if (raw.daily && typeof raw.daily === 'object' && !Array.isArray(raw.daily)) {
    for (const [key, value] of Object.entries(raw.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const newIds = uniqueStrings(value.newIds);
      const reviewedIds = uniqueStrings(value.reviewedIds);
      const pendingIds = uniqueStrings(value.pendingIds).filter((id) => newIds.includes(id));
      const spellingIds = uniqueStrings(value.spellingIds).filter((id) => newIds.includes(id));
      daily[key] = {
        newIds,
        reviewedIds,
        reviewCount: Math.max(0, clampInt(value.reviewCount, 0, 100000, reviewedIds.length)),
        pendingIds,
        spellingIds,
        newRound: Math.max(0, clampInt(value.newRound, 0, 100000, 0)),
      };
    }
  }

  const rawStreak = raw.streak && typeof raw.streak === 'object' ? raw.streak : {};
  const lastDay =
    typeof rawStreak.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawStreak.lastDay)
      ? rawStreak.lastDay
      : null;
  const current = lastDay ? Math.max(0, clampInt(rawStreak.current, 0, 100000, 0)) : 0;
  const longest = Math.max(current, Math.max(0, clampInt(rawStreak.longest, 0, 100000, 0)));

  return {
    version: 1,
    cards,
    daily,
    streak: { current, longest, lastDay },
    settings: {
      dailyNewGoal: normalizeGoal(
        raw.settings && typeof raw.settings === 'object'
          ? Number(raw.settings.dailyNewGoal)
          : undefined,
      ),
      spellingEnabled: Boolean(
        raw.settings && typeof raw.settings === 'object' && raw.settings.spellingEnabled,
      ),
    },
  };
}

/** 读取某天的记录；不会修改 state。 */
export function getDaily(state, key) {
  const day = state.daily && state.daily[key];
  if (!day) return emptyDaily();
  return {
    newIds: Array.isArray(day.newIds) ? day.newIds : [],
    reviewedIds: Array.isArray(day.reviewedIds) ? day.reviewedIds : [],
    reviewCount: Number.isFinite(day.reviewCount) ? day.reviewCount : 0,
    pendingIds: Array.isArray(day.pendingIds) ? day.pendingIds : [],
    spellingIds: Array.isArray(day.spellingIds) ? day.spellingIds : [],
    newRound: Number.isFinite(day.newRound) ? day.newRound : 0,
  };
}

function withDaily(state, key, update) {
  const current = getDaily(state, key);
  return {
    ...state,
    daily: { ...state.daily, [key]: update(current) },
  };
}

/** 把某天加入连续学习记录。当天重复触发不会重复计数。 */
function touchStreak(state, key) {
  const lastDay = state.streak.lastDay;
  if (lastDay === key) return state;

  const current = lastDay && previousDateKey(key) === lastDay ? state.streak.current + 1 : 1;
  return {
    ...state,
    streak: {
      current,
      longest: Math.max(state.streak.longest, current),
      lastDay: key,
    },
  };
}

/**
 * 第一次学会一个新词：加入卡片并安排在 1 天后复习。
 * 已经存在的词不会被重置，避免重复点击把进度清空。
 */
export function learnWord(state, wordId, now = Date.now(), key = dateKey(now)) {
  if (!wordId) return state;
  if (state.cards[wordId]) return state;

  const card = {
    level: 1,
    dueAt: now + INTERVALS_DAYS[0] * DAY_MS,
    learnedAt: now,
    lastReviewedAt: now,
    reps: 0,
    lapses: 0,
  };

  let next = {
    ...state,
    cards: { ...state.cards, [wordId]: card },
  };
  next = withDaily(next, key, (daily) => {
    return {
      ...daily,
      newIds: daily.newIds.includes(wordId) ? daily.newIds : [...daily.newIds, wordId],
      pendingIds: daily.pendingIds.includes(wordId)
        ? daily.pendingIds
        : [...daily.pendingIds, wordId],
    };
  });
  return touchStreak(next, key);
}

/**
 * 复习一张卡。rating 只能是 RATINGS 里的三个键之一。
 * - again：退一级，10 分钟后再见；
 * - fuzzy：退一级，用短间隔明天再见；
 * - good：升一级，按新等级拉长间隔（最高 30 天）。
 */
export function reviewWord(state, wordId, rating, now = Date.now(), key = dateKey(now)) {
  const current = state.cards[wordId];
  if (!current) throw new Error(`未找到单词卡：${wordId}`);
  if (!RATINGS[rating]) throw new Error(`未知的复习评价：${rating}`);

  let level = current.level;
  let dueAt;
  let lapses = current.lapses;

  if (rating === 'again') {
    level = Math.max(1, current.level - 1);
    dueAt = now + 10 * MINUTE_MS;
    lapses += 1;
  } else if (rating === 'fuzzy') {
    level = Math.max(1, current.level - 1);
    dueAt = now + INTERVALS_DAYS[level - 1] * DAY_MS;
  } else {
    level = Math.min(MAX_LEVEL, current.level + 1);
    dueAt = now + INTERVALS_DAYS[level - 1] * DAY_MS;
  }

  let next = {
    ...state,
    cards: {
      ...state.cards,
      [wordId]: {
        ...current,
        level,
        dueAt,
        lastReviewedAt: now,
        reps: current.reps + 1,
        lapses,
        lastRating: rating,
      },
    },
  };

  next = withDaily(next, key, (daily) => ({
    ...daily,
    reviewedIds: daily.reviewedIds.includes(wordId)
      ? daily.reviewedIds
      : [...daily.reviewedIds, wordId],
    reviewCount: daily.reviewCount + 1,
  }));
  return touchStreak(next, key);
}

export function updateDailyGoal(state, goal) {
  const dailyNewGoal = NEW_GOAL_OPTIONS.includes(goal) ? goal : DEFAULT_DAILY_NEW_GOAL;
  return { ...state, settings: { ...state.settings, dailyNewGoal } };
}

export function updateSpellingEnabled(state, enabled) {
  return { ...state, settings: { ...state.settings, spellingEnabled: Boolean(enabled) } };
}

export function wordStatus(state, wordId) {
  const card = state.cards[wordId];
  if (!card) return 'new';
  return card.level >= MASTERED_LEVEL ? 'mastered' : 'learning';
}

/** 到期卡片，按到期时间从早到晚排。 */
export function dueCards(state, now = Date.now()) {
  return Object.entries(state.cards)
    .map(([id, card]) => ({ id, ...card }))
    .filter((card) => card.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt);
}

/**
 * 首页与学习会话共用的今日概览。
 * - newIds：今天还没开始学的新词；
 * - dueIds：此刻到期的复习卡（新词当天到期前不会混进来）；
 * - pendingIds：今天已经第一次记住、但还没通过四选一的词；
 * - spellingAvailable：新词计划完成且开启拼写时，还有当天新词待拼写。
 */
export function getDashboard(state, words, now = Date.now(), key = dateKey(now)) {
  const today = getDaily(state, key);
  const goal = state.settings.dailyNewGoal;
  const knownIds = new Set(words.map((word) => word.id));
  const due = dueCards(state, now).filter((card) => knownIds.has(card.id));
  const learnedCards = Object.entries(state.cards).filter(([id]) => knownIds.has(id));
  const unseen = words.filter((word) => !state.cards[word.id]);
  const todayNewIds = today.newIds.filter((id) => knownIds.has(id));
  const todayNewCount = todayNewIds.length;
  const pendingIds = today.pendingIds.filter(
    (id) => todayNewIds.includes(id) && state.cards[id],
  );
  const remainingNew = Math.max(0, goal - todayNewCount);
  const newWords = unseen.slice(0, remainingNew);
  const newLearningComplete =
    pendingIds.length === 0 && (todayNewCount >= goal || unseen.length === 0);
  const spellingEnabled = Boolean(state.settings.spellingEnabled);
  const spelledIds = today.spellingIds.filter((id) => todayNewIds.includes(id));
  const spellingPendingIds = todayNewIds.filter((id) => !spelledIds.includes(id));
  const spellingAvailable =
    spellingEnabled && newLearningComplete && spellingPendingIds.length > 0;

  return {
    dueIds: due.map((card) => card.id),
    newIds: newWords.map((word) => word.id),
    dueCount: due.length,
    newCount: newWords.length,
    sessionCount: due.length + newWords.length,
    allDone: due.length === 0 && newLearningComplete && !spellingAvailable,
    unseenCount: unseen.length,
    todayNewCount,
    todayReviewCount: today.reviewedIds.length,
    pendingIds,
    pendingCount: pendingIds.length,
    newGoalRemaining: remainingNew,
    newLearningComplete,
    spellingEnabled,
    spellingAvailable,
    spellingPendingCount: spellingPendingIds.length,
    spellingDoneCount: spelledIds.length,
    learnedCount: learnedCards.length,
    masteredCount: learnedCards.filter(([, card]) => card.level >= MASTERED_LEVEL).length,
    streak: { ...state.streak },
    goal,
    totalWords: words.length,
  };
}

/** 一个词在四选一里使用的主词义文本，例如「n. 雄心；野心；抱负」。 */
export function primaryMeaningText(word) {
  const sense = word?.senses?.[0];
  return sense ? `${sense.pos} ${sense.meaning}`.trim() : '';
}

function shuffle(items, rng = Math.random) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const random = Math.min(1, Math.max(0, Number(rng()) || 0));
    const swapIndex = Math.min(index, Math.floor(random * (index + 1)));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

/**
 * 为一个单词生成四选一选项：一个正确词义 + 三个来自其他词条的干扰词义。
 * 优先从同一组 / 同一种记忆法 / 同词性的词里挑干扰项，让选项更像真的会混。
 */
export function buildQuizOptions(target, words, options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const preferredIds = new Set(options.preferredIds || []);
  const targetText = primaryMeaningText(target);
  if (!targetText) throw new Error(`无法为 ${target?.id || '未知词条'} 生成题目：缺少词义`);

  const groups = new Map();
  const addToGroup = (rank, word) => {
    if (!groups.has(rank)) groups.set(rank, []);
    groups.get(rank).push(word);
  };

  for (const word of words) {
    if (!word || word.id === target.id) continue;
    if (!primaryMeaningText(word)) continue;

    const inPreferred = preferredIds.has(word.id);
    const sameMethod = word.method === target.method;
    const samePos = word.senses?.[0]?.pos === target.senses?.[0]?.pos;
    const rank = inPreferred
      ? sameMethod && samePos
        ? 0
        : sameMethod
          ? 1
          : 2
      : sameMethod && samePos
        ? 3
        : sameMethod
          ? 4
          : samePos
            ? 5
            : 6;
    addToGroup(rank, word);
  }

  const chosen = [];
  const usedTexts = new Set([targetText]);
  for (const rank of [...groups.keys()].sort((a, b) => a - b)) {
    for (const word of shuffle(groups.get(rank), rng)) {
      const text = primaryMeaningText(word);
      if (usedTexts.has(text)) continue;
      usedTexts.add(text);
      chosen.push({ id: word.id, text, correct: false });
      if (chosen.length === 3) break;
    }
    if (chosen.length === 3) break;
  }

  if (chosen.length < 3) {
    throw new Error(`词库不足以给 ${target.word || target.id} 生成四选一题目`);
  }

  return shuffle([{ id: target.id, text: targetText, correct: true }, ...chosen], rng);
}

/**
 * 为一组单词生成四选一题目，题目顺序与传入的 targetIds 一致，
 * 选项顺序是随机的。
 */
export function buildQuizQuestions(targetIds, words, options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const preferredIds = options.preferredIds || targetIds;
  const wordById = new Map(words.map((word) => [word.id, word]));

  return [...new Set(targetIds)].map((id) => {
    const target = wordById.get(id);
    if (!target) throw new Error(`题目中的单词不存在：${id}`);
    return {
      id,
      correctId: id,
      options: buildQuizOptions(target, words, { rng, preferredIds }),
    };
  });
}

/**
 * 开始今天的一轮新词学习。
 * 上一轮四选一选错的词（pendingIds）排在本轮最前面，再用还没学的新词补足
 * ROUND_SIZE 个；新词总数始终不超过每日计划。
 * 返回的 state 只把当天轮次加一；真正的“学会”仍发生在用户点“记住了”时。
 */
export function startNewRound(state, words, now = Date.now(), key = dateKey(now), options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const today = getDaily(state, key);
  const goal = state.settings.dailyNewGoal;
  const knownIds = new Set(words.map((word) => word.id));
  const pending = today.pendingIds
    .filter((id) => today.newIds.includes(id) && knownIds.has(id) && state.cards[id])
    .slice(0, ROUND_SIZE);
  const pendingSet = new Set(pending);
  const remainingNew = Math.max(0, goal - today.newIds.length);
  const newIds = words
    .filter((word) => !state.cards[word.id] && !pendingSet.has(word.id))
    .slice(0, Math.min(remainingNew, Math.max(0, ROUND_SIZE - pending.length)))
    .map((word) => word.id);
  const roundIds = [...pending, ...newIds];
  if (roundIds.length === 0) return null;

  const questions = buildQuizQuestions(roundIds, words, { rng, preferredIds: roundIds });
  const round = (Number(today.newRound) || 0) + 1;
  const sections = [
    {
      kind: 'learn',
      round,
      items: roundIds.map((id) => ({
        key: `learn:${id}`,
        id,
        mode: 'learn',
        relearn: pendingSet.has(id),
      })),
    },
    {
      kind: 'quiz',
      round,
      items: questions.map((question) => ({
        ...question,
        key: `quiz:${question.id}`,
        mode: 'quiz',
      })),
    },
  ];

  const next = withDaily(state, key, (daily) => ({ ...daily, newRound: round }));
  return {
    state: next,
    round,
    roundIds,
    pendingIds: pending,
    relearnCount: pending.length,
    newIds,
    sections,
    taskTotal: sections.reduce((sum, section) => sum + section.items.length, 0),
    total: roundIds.length,
    goal,
  };
}

/**
 * 记录新词四选一的结果：答对移出待巩固队列，答错留到下一轮重新记。
 */
export function recordNewQuiz(state, wordId, correct, now = Date.now(), key = dateKey(now)) {
  if (!wordId) return state;
  const today = getDaily(state, key);
  if (!today.newIds.includes(wordId)) return state;
  const wasPending = today.pendingIds.includes(wordId);
  if (correct && !wasPending) return state;
  if (!correct && wasPending) return state;
  return withDaily(state, key, (daily) => ({
    ...daily,
    pendingIds: correct
      ? daily.pendingIds.filter((id) => id !== wordId)
      : [...daily.pendingIds, wordId],
  }));
}

/**
 * 到期复习会话：只包含此刻到期的词，不含今天新学的词（它们明天才到期）。
 */
export function buildReviewSession(state, words, now = Date.now(), key = dateKey(now), options = {}) {
  const rng = typeof options.rng === 'function' ? options.rng : Math.random;
  const knownIds = new Set(words.map((word) => word.id));
  const dueIds = dueCards(state, now)
    .filter((card) => knownIds.has(card.id))
    .map((card) => card.id);
  const sections = [];

  if (dueIds.length > 0) {
    const questions = buildQuizQuestions(dueIds, words, { rng, preferredIds: dueIds });
    sections.push({
      kind: 'review',
      items: questions.map((question) => ({
        ...question,
        key: `review:${question.id}`,
        mode: 'review',
      })),
    });
  }

  return {
    dueIds,
    sections,
    taskTotal: dueIds.length,
    total: dueIds.length,
  };
}

/**
 * 当日新词拼写会话：今天第一次学过、还没有拼写通过的词。
 */
export function buildSpellingSession(state, words, now = Date.now(), key = dateKey(now)) {
  const today = getDaily(state, key);
  const knownIds = new Set(words.map((word) => word.id));
  const ids = today.newIds.filter(
    (id) => knownIds.has(id) && !today.spellingIds.includes(id),
  );
  return {
    items: ids.map((id) => ({ key: `spell:${id}`, id, mode: 'spell', spellState: 'input' })),
    total: ids.length,
  };
}

export function normalizeSpelling(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

export function isSpellingCorrect(answer, input) {
  const target = normalizeSpelling(answer);
  return target.length > 0 && normalizeSpelling(input) === target;
}

/** 拼写通过后把词记入当天拼写完成列表；拼错不改状态。 */
export function recordSpelling(state, wordId, correct, now = Date.now(), key = dateKey(now)) {
  if (!wordId || !correct) return state;
  const today = getDaily(state, key);
  if (!today.newIds.includes(wordId) || today.spellingIds.includes(wordId)) return state;
  return withDaily(state, key, (daily) => ({
    ...daily,
    spellingIds: [...daily.spellingIds, wordId],
  }));
}

/** 给复习按钮生成一句确定的反馈，例如「2 天后复习」。 */
export function nextDueHint(card, now = Date.now()) {
  const diff = Math.max(0, card.dueAt - now);
  if (diff <= 15 * MINUTE_MS) return '10 分钟后再见';
  if (diff < DAY_MS) return `${Math.max(1, Math.round(diff / (60 * 60 * 1000)))} 小时后见`;
  const days = Math.max(1, Math.round(diff / DAY_MS));
  return `${days} 天后复习`;
}
