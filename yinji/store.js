import { createState, normalizeState } from './engine.js';

export const STORAGE_KEY = 'yinji.state.v1';

/**
 * 读取学习记录。任何异常都退回到一盒全新的卡片，
 * 不让一条坏数据把整个应用拦在门外。
 */
export function loadState(storage = globalThis.localStorage) {
  if (!storage) return createState();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createState();
  }
}

/** 写入学习记录；返回是否保存成功，交给界面决定要不要提醒。 */
export function saveState(state, storage = globalThis.localStorage) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(storage = globalThis.localStorage) {
  if (!storage) return true;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
