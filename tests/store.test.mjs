import test from 'node:test';
import assert from 'node:assert/strict';

import {
  STORAGE_KEY,
  loadState,
  saveState,
  clearState,
} from '../yinji/store.js';
import { createState, learnWord, updateDailyGoal } from '../yinji/engine.js';

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }

  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }

  setItem(key, value) {
    this.map.set(key, String(value));
  }

  removeItem(key) {
    this.map.delete(key);
  }
}

test('没有记录或记录损坏时回到全新状态', () => {
  const storage = new MemoryStorage();
  assert.deepEqual(loadState(storage), createState());

  storage.setItem(STORAGE_KEY, '{not json');
  assert.deepEqual(loadState(storage), createState());

  storage.setItem(STORAGE_KEY, JSON.stringify({ cards: [], daily: 'oops' }));
  assert.deepEqual(loadState(storage), createState());
});

test('学习记录可以保存后重新读出', () => {
  const storage = new MemoryStorage();
  const now = new Date(2026, 0, 5, 9).getTime();
  let state = updateDailyGoal(createState(), 30);
  state = learnWord(state, 'word1', now);

  assert.equal(saveState(state, storage), true);
  assert.deepEqual(loadState(storage), state);
});

test('浏览器存储写满时保存会返回 false，而不是中断学习', () => {
  const blockedStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {
      throw new Error('SecurityError');
    },
  };

  const state = learnWord(createState(), 'word1', new Date(2026, 0, 5, 9).getTime());
  assert.equal(saveState(state, blockedStorage), false);
  assert.equal(clearState(blockedStorage), false);
  assert.deepEqual(loadState(blockedStorage), createState());
});

test('清空记录后重新读取为空状态', () => {
  const storage = new MemoryStorage();
  saveState(learnWord(createState(), 'word1', new Date(2026, 0, 5, 9).getTime()), storage);
  assert.equal(clearState(storage), true);
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.deepEqual(loadState(storage), createState());
});
