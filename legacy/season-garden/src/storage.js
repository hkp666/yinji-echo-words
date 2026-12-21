import { SAVE_VERSION, SEASONS, PLANTS, TRANSPLANTS_PER_SEASON } from './game-data.js';
import { createFreshSeason, getLayout } from './engine.js';

export const SAVE_KEY = 'four-seasons-courtyard.save.v1';

export function createNewSave(soundOn = true) {
  const season = SEASONS[0];
  const fresh = createFreshSeason(season);
  return {
    version: SAVE_VERSION,
    seasonIndex: 0,
    seasonId: season.id,
    seeds: fresh.seeds,
    planted: fresh.planted,
    transplantsLeft: fresh.transplantsLeft,
    results: {},
    introsSeen: [],
    soundOn,
    startedAt: Date.now(),
    updatedAt: Date.now(),
    finished: false,
  };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function validateSave(candidate) {
  if (!isPlainObject(candidate) || candidate.version !== SAVE_VERSION) return null;
  if (!Number.isInteger(candidate.seasonIndex)) return null;
  const season = SEASONS[candidate.seasonIndex];
  if (!season) return null;
  if (candidate.seasonId !== season.id) return null;

  if (!isPlainObject(candidate.seeds)) return null;
  if (!Array.isArray(candidate.planted) || candidate.planted.length !== 25) return null;
  if (!Number.isInteger(candidate.transplantsLeft)) return null;
  if (candidate.transplantsLeft < 0 || candidate.transplantsLeft > TRANSPLANTS_PER_SEASON) {
    return null;
  }

  const layout = getLayout(season);
  const plantedCounts = {};
  for (let index = 0; index < candidate.planted.length; index += 1) {
    const plantId = candidate.planted[index];
    if (plantId === null) continue;
    if (!PLANTS[plantId]) return null;
    if (layout.terrain[index] !== 'soil') return null;
    plantedCounts[plantId] = (plantedCounts[plantId] ?? 0) + 1;
  }

  for (const [plantId, initialCount] of Object.entries(season.seeds)) {
    const remaining = candidate.seeds[plantId];
    if (!Number.isInteger(remaining) || remaining < 0) return null;
    if ((plantedCounts[plantId] ?? 0) + remaining !== initialCount) return null;
  }
  for (const plantId of Object.keys(candidate.seeds)) {
    if (!(plantId in season.seeds)) return null;
  }

  if (!isPlainObject(candidate.results)) return null;
  for (const [seasonId, result] of Object.entries(candidate.results)) {
    if (!Object.hasOwn(SEASONS.find((item) => item.id === seasonId) ?? {}, 'id')) return null;
    if (!isPlainObject(result)) return null;
    if (!Number.isInteger(result.stars) || result.stars < 1 || result.stars > 3) return null;
    if (typeof result.harmony !== 'number' || !Number.isFinite(result.harmony)) return null;
    if (result.completedAt !== undefined && typeof result.completedAt !== 'number') return null;
  }

  if (!Array.isArray(candidate.introsSeen)) return null;
  if (!candidate.introsSeen.every((id) => SEASONS.some((item) => item.id === id))) return null;
  if (typeof candidate.soundOn !== 'boolean') return null;
  if (typeof candidate.finished !== 'boolean') return null;

  return candidate;
}

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    return validateSave(JSON.parse(raw));
  } catch (error) {
    console.warn('读取庭院存档失败：', error);
    return null;
  }
}

export function writeSave(state, storage = globalThis.localStorage) {
  try {
    state.version = SAVE_VERSION;
    state.updatedAt = Date.now();
    storage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn('保存庭院存档失败：', error);
    return false;
  }
}

export function clearSave(storage = globalThis.localStorage) {
  try {
    storage.removeItem(SAVE_KEY);
  } catch (error) {
    console.warn('清除庭院存档失败：', error);
  }
}

export function validateSaveShape(candidate) {
  return validateSave(candidate);
}

export { validateSave as validateSaveRecord };
