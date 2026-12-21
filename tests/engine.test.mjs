import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DAY_MS,
  MINUTE_MS,
  INTERVALS_DAYS,
  MAX_LEVEL,
  MASTERED_LEVEL,
  RATINGS,
  ROUND_SIZE,
  NEW_GOAL_OPTIONS,
  primaryMeaningText,
  dateKey,
  previousDateKey,
  createState,
  normalizeState,
  getDaily,
  learnWord,
  reviewWord,
  updateDailyGoal,
  updateSpellingEnabled,
  wordStatus,
  dueCards,
  getDashboard,
  buildQuizOptions,
  buildQuizQuestions,
  startNewRound,
  recordNewQuiz,
  buildReviewSession,
  buildSpellingSession,
  normalizeSpelling,
  isSpellingCorrect,
  recordSpelling,
  nextDueHint,
} from '../yinji/engine.js';
import { WORDS } from '../yinji/words.js';

const words = Array.from({ length: 30 }, (_, index) => {
  const id = `word${index + 1}`;
  return {
    id,
    word: id,
    phonetic: '/test/',
    method: index % 2 === 0 ? 'sound' : 'root',
    hook: `测试口诀 ${index + 1}`,
    story: '测试词条',
    senses: [{ pos: index % 2 === 0 ? 'n.' : 'v.', meaning: `含义 ${index + 1}` }],
    example: { en: 'A test sentence.', zh: '测试例句。' },
  };
});

const manyWords = Array.from({ length: 250 }, (_, index) => ({
  id: `bulk${index + 1}`,
  word: `bulk${index + 1}`,
  method: index % 2 === 0 ? 'sound' : 'root',
  senses: [{ pos: 'n.', meaning: `批量含义 ${index + 1}` }],
}));

function seededRng(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

function at(day, hour = 9) {
  return new Date(2026, 0, 5 + day, hour, 0, 0, 0).getTime();
}

function learnedState(wordId, day = 0, hour = 9) {
  return learnWord(createState(), wordId, at(day, hour));
}

test('初始状态是干净的', () => {
  const state = createState();
  assert.deepEqual(state.cards, {});
  assert.equal(state.streak.current, 0);
  assert.equal(state.settings.dailyNewGoal, 10);
  assert.equal(state.settings.spellingEnabled, false);
});

test('每日新词目标：10 到 200，以 10 为步长', () => {
  assert.equal(NEW_GOAL_OPTIONS.length, 20);
  assert.equal(NEW_GOAL_OPTIONS[0], 10);
  assert.equal(NEW_GOAL_OPTIONS.at(-1), 200);
  assert.ok(NEW_GOAL_OPTIONS.every((value, index) => value === (index + 1) * 10));
  assert.equal(updateDailyGoal(createState(), 200).settings.dailyNewGoal, 200);
  assert.equal(updateDailyGoal(createState(), 10).settings.dailyNewGoal, 10);
  assert.equal(updateDailyGoal(createState(), 50).settings.dailyNewGoal, 50);
  assert.equal(updateDailyGoal(createState(), 15).settings.dailyNewGoal, 10);
  assert.equal(updateDailyGoal(createState(), 210).settings.dailyNewGoal, 10);
  assert.equal(updateDailyGoal(createState(), '50').settings.dailyNewGoal, 10);
});

test('拼写开关按布尔值保存', () => {
  assert.equal(updateSpellingEnabled(createState(), true).settings.spellingEnabled, true);
  assert.equal(updateSpellingEnabled(createState(), false).settings.spellingEnabled, false);
  const enabled = updateSpellingEnabled(createState(), 1);
  assert.equal(enabled.settings.spellingEnabled, true);
});

test('第一次学一个新词：1 天后复习，并留下当天记录', () => {
  const now = at(0);
  let state = learnWord(createState(), 'word1', now);
  const card = state.cards.word1;
  assert.equal(card.level, 1);
  assert.equal(card.dueAt, now + DAY_MS);
  assert.equal(card.reps, 0);
  assert.equal(card.lapses, 0);
  assert.deepEqual(getDaily(state, dateKey(now)).newIds, ['word1']);
  assert.deepEqual(getDaily(state, dateKey(now)).pendingIds, ['word1']);
  assert.equal(state.streak.current, 1);
  assert.equal(wordStatus(state, 'word1'), 'learning');

  state = learnWord(state, 'word1', now + 5000);
  assert.equal(state.cards.word1.dueAt, now + DAY_MS);
  assert.deepEqual(getDaily(state, dateKey(now)).newIds, ['word1']);
});

test('学习新词时记录连续天数，同一天不重复累加', () => {
  let state = learnWord(createState(), 'word1', at(0));
  assert.equal(state.streak.current, 1);
  state = learnWord(state, 'word2', at(0, 20));
  assert.equal(state.streak.current, 1);
  state = learnWord(state, 'word3', at(1));
  assert.equal(state.streak.current, 2);
  assert.equal(state.streak.longest, 2);
  state = learnWord(state, 'word4', at(3));
  assert.equal(state.streak.current, 1);
  assert.equal(state.streak.longest, 2);
});

test('日期键跨月和跨年都能正确回退', () => {
  assert.equal(dateKey(new Date(2026, 1, 28, 9).getTime()), '2026-02-28');
  assert.equal(previousDateKey('2026-03-01'), '2026-02-28');
  assert.equal(previousDateKey('2026-01-01'), '2025-12-31');
});

test('到期卡按到期时间从早到晚排列', () => {
  let state = createState();
  state = learnWord(state, 'word1', at(0));
  state = learnWord(state, 'word2', at(0, 10));
  const due = dueCards(state, at(1, 12));
  assert.deepEqual(
    due.map((card) => card.id),
    ['word1', 'word2'],
  );
  assert.equal(dueCards(state, at(0, 20)).length, 0);
});

test('复习评价：good 升级，fuzzy 降级，again 十分钟后重来', () => {
  const now = at(1);
  let state = learnedState('word1');
  state = reviewWord(state, 'word1', 'good', now);
  assert.equal(state.cards.word1.level, 2);
  assert.equal(state.cards.word1.dueAt, now + INTERVALS_DAYS[1] * DAY_MS);
  assert.equal(state.cards.word1.reps, 1);
  assert.equal(state.cards.word1.lastRating, 'good');
  assert.deepEqual(getDaily(state, dateKey(now)).reviewedIds, ['word1']);
  assert.equal(getDaily(state, dateKey(now)).reviewCount, 1);

  state = reviewWord(state, 'word1', 'fuzzy', now + 1000);
  assert.equal(state.cards.word1.level, 1);
  assert.equal(state.cards.word1.dueAt, now + 1000 + INTERVALS_DAYS[0] * DAY_MS);

  state = reviewWord(state, 'word1', 'again', now + 2000);
  assert.equal(state.cards.word1.level, 1);
  assert.equal(state.cards.word1.dueAt, now + 2000 + 10 * MINUTE_MS);
  assert.equal(state.cards.word1.lapses, 1);
  assert.equal(state.cards.word1.reps, 3);
  assert.equal(getDaily(state, dateKey(now)).reviewCount, 3);
});

test('复习等级不会超过上限，也不会低于 1', () => {
  let state = learnedState('word1');
  for (let i = 0; i < 10; i += 1) state = reviewWord(state, 'word1', 'good', at(2 + i));
  assert.equal(state.cards.word1.level, MAX_LEVEL);
  assert.equal(wordStatus(state, 'word1'), 'mastered');
  assert.equal(MASTERED_LEVEL, 5);
  state = reviewWord(state, 'word1', 'again', at(20));
  assert.equal(state.cards.word1.level, MAX_LEVEL - 1);
  assert.equal(wordStatus(state, 'word1'), 'mastered');

  let low = learnedState('word2');
  low = reviewWord(low, 'word2', 'again', at(2));
  assert.equal(low.cards.word2.level, 1);
});

test('复习未知卡片或未知评价会抛错', () => {
  assert.throws(() => reviewWord(createState(), 'word1', 'good', at(1)), /未找到单词卡/);
  assert.throws(() => reviewWord(learnedState('word1'), 'word1', 'bad', at(1)), /未知的复习评价/);
});

test('新词一轮：默认 10 个，先记 10 个再四选一 10 题', () => {
  const now = at(0);
  const plan = startNewRound(createState(), words, now, dateKey(now), { rng: seededRng(7) });
  assert.equal(plan.round, 1);
  assert.equal(plan.newIds.length, ROUND_SIZE);
  assert.equal(plan.pendingIds.length, 0);
  assert.equal(plan.relearnCount, 0);
  assert.equal(plan.sections.length, 2);
  assert.equal(plan.sections[0].kind, 'learn');
  assert.equal(plan.sections[0].items.length, 10);
  assert.ok(plan.sections[0].items.every((item) => item.mode === 'learn' && !item.relearn));
  assert.equal(plan.sections[1].kind, 'quiz');
  assert.equal(plan.sections[1].items.length, 10);
  assert.ok(plan.sections[1].items.every((item) => item.mode === 'quiz'));
  assert.equal(plan.taskTotal, 20);
  assert.equal(plan.total, 10);
  assert.equal(plan.goal, 10);
  assert.equal(plan.state.daily[dateKey(now)].newRound, 1);
  assert.equal(Object.keys(plan.state.cards).length, 0);

  for (const question of plan.sections[1].items) {
    assert.equal(question.options.length, 4);
    assert.equal(question.options.filter((option) => option.correct).length, 1);
    assert.ok(question.options.some((option) => option.id === question.id && option.correct));
    assert.equal(new Set(question.options.map((option) => option.text)).size, 4);
  }
});

test('新一轮优先重学上一轮选错的词，再用新词补足 10 个', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = updateDailyGoal(createState(), 20);
  const first = startNewRound(state, words, now, key, { rng: seededRng(1) });
  state = first.state;
  for (const item of first.sections[0].items) state = learnWord(state, item.id, now, key);
  for (const item of first.sections[1].items) {
    const wrong = item.id === 'word1' || item.id === 'word5';
    state = recordNewQuiz(state, item.id, !wrong, now, key);
  }
  assert.deepEqual(getDaily(state, key).pendingIds, ['word1', 'word5']);
  assert.equal(getDashboard(state, words, now, key).pendingCount, 2);

  const second = startNewRound(state, words, now, key, { rng: seededRng(2) });
  assert.equal(second.round, 2);
  assert.deepEqual(second.pendingIds, ['word1', 'word5']);
  assert.equal(second.relearnCount, 2);
  assert.equal(second.roundIds.length, 10);
  assert.deepEqual(second.roundIds.slice(0, 2), ['word1', 'word5']);
  assert.deepEqual(second.newIds, ['word11', 'word12', 'word13', 'word14', 'word15', 'word16', 'word17', 'word18']);
  assert.deepEqual(
    second.sections[0].items.slice(0, 2).map((item) => [item.id, item.relearn]),
    [
      ['word1', true],
      ['word5', true],
    ],
  );
  assert.ok(second.sections[0].items.slice(2).every((item) => !item.relearn));
  assert.equal(second.state.daily[key].newRound, 2);
});

test('错词一直留到下一轮，答对后才移出待巩固队列', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = learnWord(createState(), 'word1', now, key);
  state = learnWord(state, 'word2', now, key);
  state = recordNewQuiz(state, 'word1', false, now, key);
  state = recordNewQuiz(state, 'word2', false, now, key);
  assert.deepEqual(getDaily(state, key).pendingIds, ['word1', 'word2']);
  state = recordNewQuiz(state, 'word1', true, now, key);
  assert.deepEqual(getDaily(state, key).pendingIds, ['word2']);
  state = recordNewQuiz(state, 'word2', false, now, key);
  assert.deepEqual(getDaily(state, key).pendingIds, ['word2']);
  state = recordNewQuiz(state, 'word2', true, now, key);
  assert.deepEqual(getDaily(state, key).pendingIds, []);
  assert.equal(recordNewQuiz(state, 'unknown', false, now, key), state);
});

test('每日新词全部学会且无错词时，计划才完成', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = createState();
  for (let index = 1; index <= 10; index += 1) {
    state = learnWord(state, `word${index}`, now, key);
  }
  let dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.todayNewCount, 10);
  assert.equal(dashboard.pendingCount, 10);
  assert.equal(dashboard.newLearningComplete, false);
  assert.equal(dashboard.newGoalRemaining, 0);
  assert.equal(dashboard.newIds.length, 0);

  for (let index = 1; index <= 10; index += 1) {
    state = recordNewQuiz(state, `word${index}`, true, now, key);
  }
  dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.pendingCount, 0);
  assert.equal(dashboard.newLearningComplete, true);
  assert.equal(dashboard.allDone, true);
  assert.equal(dashboard.spellingAvailable, false);
});

test('目标 200：每轮 10 个新词，20 轮正好学完 200 个', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = updateDailyGoal(createState(), 200);
  let rounds = 0;
  let learned = 0;
  while (rounds < 30) {
    const plan = startNewRound(state, manyWords, now, key, { rng: seededRng(rounds + 3) });
    if (!plan) break;
    rounds += 1;
    assert.equal(plan.newIds.length, 10);
    for (const item of plan.sections[0].items) {
      state = learnWord(state, item.id, now, key);
      learned += 1;
    }
    for (const item of plan.sections[1].items) state = recordNewQuiz(state, item.id, true, now, key);
  }
  assert.equal(rounds, 20);
  assert.equal(learned, 200);
  const dashboard = getDashboard(state, manyWords, now, key);
  assert.equal(dashboard.todayNewCount, 200);
  assert.equal(dashboard.newLearningComplete, true);
  assert.equal(dashboard.newIds.length, 0);
  assert.equal(dashboard.unseenCount, 50);
  assert.equal(startNewRound(state, manyWords, now, key), null);
});

test('四选一：真实词库中每个词都有 4 个不重复选项', () => {
  for (const word of WORDS) {
    const options = buildQuizOptions(word, WORDS, { rng: seededRng(9) });
    assert.equal(options.length, 4);
    assert.equal(options.filter((option) => option.correct).length, 1);
    assert.equal(new Set(options.map((option) => option.text)).size, 4);
    assert.ok(options.some((option) => option.id === word.id && option.correct));
  }
  const questions = buildQuizQuestions(
    WORDS.slice(0, 10).map((word) => word.id),
    WORDS,
    { rng: seededRng(11) },
  );
  assert.equal(questions.length, 10);
  assert.ok(questions.every((question) => question.options.length === 4));
});

test('到期复习会话只包含到期卡，并按到期时间排序', () => {
  const now = at(1, 12);
  const key = dateKey(now);
  let state = learnWord(createState(), 'word1', at(0));
  state = learnWord(state, 'word2', at(0, 10));
  state = learnWord(state, 'word3', at(1, 8));
  const session = buildReviewSession(state, words, now, key, { rng: seededRng(4) });
  assert.deepEqual(session.dueIds, ['word1', 'word2']);
  assert.equal(session.total, 2);
  assert.equal(session.sections.length, 1);
  assert.equal(session.sections[0].kind, 'review');
  assert.ok(session.sections[0].items.every((item) => item.mode === 'review'));
  assert.ok(session.sections[0].items.every((item) => item.options.length === 4));

  const empty = buildReviewSession(createState(), words, now, key);
  assert.equal(empty.total, 0);
  assert.deepEqual(empty.sections, []);
});

test('拼写会话：当日新词学完后，只包含还没拼写通过的词', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = createState();
  state = learnWord(state, 'word1', now, key);
  state = learnWord(state, 'word2', now, key);
  state = learnWord(state, 'word3', now, key);

  let session = buildSpellingSession(state, words, now, key);
  assert.equal(session.total, 3);
  assert.deepEqual(
    session.items.map((item) => [item.id, item.mode, item.spellState]),
    [
      ['word1', 'spell', 'input'],
      ['word2', 'spell', 'input'],
      ['word3', 'spell', 'input'],
    ],
  );

  state = recordSpelling(state, 'word2', true, now, key);
  state = recordSpelling(state, 'word2', true, now, key);
  state = recordSpelling(state, 'word3', false, now, key);
  assert.deepEqual(getDaily(state, key).spellingIds, ['word2']);
  session = buildSpellingSession(state, words, now, key);
  assert.deepEqual(session.items.map((item) => item.id), ['word1', 'word3']);
});

test('拼写判分忽略大小写与首尾空白，并且只记录当日新词', () => {
  assert.equal(normalizeSpelling('  Ambition '), 'ambition');
  assert.equal(normalizeSpelling(null), '');
  assert.equal(isSpellingCorrect('ambition', '  AMBITION '), true);
  assert.equal(isSpellingCorrect('ambition', 'ambiton'), false);
  assert.equal(isSpellingCorrect('', ''), false);

  const now = at(0);
  const key = dateKey(now);
  let state = learnWord(createState(), 'word1', now, key);
  state = recordSpelling(state, 'word1', false, now, key);
  assert.deepEqual(getDaily(state, key).spellingIds, []);
  state = recordSpelling(state, 'unknown', true, now, key);
  assert.deepEqual(getDaily(state, key).spellingIds, []);
  state = recordSpelling(state, 'word1', true, now, key);
  assert.deepEqual(getDaily(state, key).spellingIds, ['word1']);
});

test('首页概览：开启拼写后新词完成即提示拼写，拼写完成才 allDone', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = updateSpellingEnabled(createState(), true);
  for (let index = 1; index <= 10; index += 1) state = learnWord(state, `word${index}`, now, key);
  for (let index = 1; index <= 10; index += 1) state = recordNewQuiz(state, `word${index}`, true, now, key);

  let dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.spellingEnabled, true);
  assert.equal(dashboard.spellingAvailable, true);
  assert.equal(dashboard.spellingPendingCount, 10);
  assert.equal(dashboard.spellingDoneCount, 0);
  assert.equal(dashboard.allDone, false);

  for (let index = 1; index <= 10; index += 1) {
    state = recordSpelling(state, `word${index}`, true, now, key);
  }
  dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.spellingAvailable, false);
  assert.equal(dashboard.spellingPendingCount, 0);
  assert.equal(dashboard.spellingDoneCount, 10);
  assert.equal(dashboard.allDone, true);
});

test('首页概览：有错词待重学或目标没学完时不提示拼写', () => {
  const now = at(0);
  const key = dateKey(now);
  let state = updateSpellingEnabled(createState(), true);
  state = learnWord(state, 'word1', now, key);
  let dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.newLearningComplete, false);
  assert.equal(dashboard.spellingAvailable, false);
  assert.equal(dashboard.spellingPendingCount, 1);

  state = recordNewQuiz(state, 'word1', false, now, key);
  dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.spellingAvailable, false);
  assert.equal(dashboard.newGoalRemaining, 9);
});

test('首页概览：新词进度、到期数量和已学统计', () => {
  const now = at(1, 12);
  const key = dateKey(now);
  let state = createState();
  state = learnWord(state, 'word1', at(0));
  state = learnWord(state, 'word2', at(1, 9));
  const dashboard = getDashboard(state, words, now, key);
  assert.equal(dashboard.dueCount, 1);
  assert.deepEqual(dashboard.dueIds, ['word1']);
  assert.equal(dashboard.todayNewCount, 1);
  assert.equal(dashboard.newGoalRemaining, 9);
  assert.equal(dashboard.learnedCount, 2);
  assert.equal(dashboard.masteredCount, 0);
  assert.equal(dashboard.goal, 10);
  assert.equal(dashboard.totalWords, 30);
  assert.equal(dashboard.streak.current, 2);
});

test('复习间隔与提示文案', () => {
  const now = at(2);
  let state = learnedState('word1');
  state = reviewWord(state, 'word1', 'good', now);
  assert.equal(nextDueHint(state.cards.word1, now), '2 天后复习');
  state = reviewWord(state, 'word1', 'again', now);
  assert.equal(nextDueHint(state.cards.word1, now), '10 分钟后再见');
  assert.deepEqual(Object.keys(RATINGS), ['again', 'fuzzy', 'good']);
});

test('normalizeState 能修复旧版存档并保留新字段', () => {
  const now = at(5);
  const raw = {
    version: 1,
    cards: {
      word1: { level: 99, dueAt: 'bad', learnedAt: 'bad', reps: -3, lapses: 'x' },
      word2: { level: 1, dueAt: now - 1, learnedAt: now - 10, lastReviewedAt: now - 5 },
    },
    daily: {
      '2026-01-05': {
        newIds: ['word1', 'word1', 3],
        reviewedIds: ['word2'],
        reviewCount: 2,
        pendingIds: ['word1', 'word2'],
        spellingIds: ['word1'],
        newRound: 2,
      },
      'bad-key': { newIds: ['word1'] },
    },
    streak: { current: 3, longest: 4, lastDay: '2026-01-05' },
    settings: { dailyNewGoal: 999, spellingEnabled: true },
  };
  const state = normalizeState(raw, now);
  assert.equal(state.cards.word1.level, MAX_LEVEL);
  assert.equal(state.cards.word1.dueAt, now + INTERVALS_DAYS[MAX_LEVEL - 1] * DAY_MS);
  assert.equal(state.cards.word1.reps, 0);
  assert.equal(state.cards.word2.dueAt, now - 1);
  assert.deepEqual(getDaily(state, '2026-01-05').newIds, ['word1']);
  assert.deepEqual(getDaily(state, '2026-01-05').pendingIds, ['word1']);
  assert.deepEqual(getDaily(state, '2026-01-05').spellingIds, ['word1']);
  assert.equal(getDaily(state, '2026-01-05').newRound, 2);
  assert.equal(state.daily['bad-key'], undefined);
  assert.equal(state.settings.dailyNewGoal, 10);
  assert.equal(state.settings.spellingEnabled, true);
  assert.equal(state.streak.current, 3);
  assert.equal(state.streak.longest, 4);

  const legacy = normalizeState({
    daily: { '2026-01-05': { newIds: ['word1'], reviewedIds: [], reviewCount: 0 } },
    settings: { dailyNewGoal: 30 },
  });
  const day = getDaily(legacy, '2026-01-05');
  assert.deepEqual(day.pendingIds, []);
  assert.deepEqual(day.spellingIds, []);
  assert.equal(day.newRound, 0);
  assert.equal(legacy.settings.spellingEnabled, false);
  assert.equal(legacy.settings.dailyNewGoal, 30);
  assert.deepEqual(normalizeState(null), createState());
  assert.deepEqual(normalizeState([]), createState());
});

test('状态可以 JSON 往返，词义文本格式稳定', () => {
  let state = updateDailyGoal(createState(), 20);
  state = updateSpellingEnabled(state, true);
  state = learnWord(state, 'word1', at(0));
  state = reviewWord(state, 'word1', 'good', at(1));
  const restored = normalizeState(JSON.parse(JSON.stringify(state)), at(1));
  assert.deepEqual(restored, state);
  assert.equal(primaryMeaningText({ senses: [{ pos: 'n.', meaning: '雄心；野心' }] }), 'n. 雄心；野心');
  assert.equal(primaryMeaningText({ senses: [] }), '');
  assert.equal(primaryMeaningText(null), '');
});
