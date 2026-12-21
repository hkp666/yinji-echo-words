import {
  BASE_SUN_BY_ROW,
  GRID_SIZE,
  PLANTS,
  SEASONS,
} from './game-data.js';

const layoutCache = new WeakMap();

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function indexOf(row, col) {
  return row * GRID_SIZE + col;
}

export function coordsOf(index) {
  return { row: Math.floor(index / GRID_SIZE), col: index % GRID_SIZE };
}

export function isInside(row, col) {
  return row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE;
}

export function orthNeighborIndices(index) {
  const { row, col } = coordsOf(index);
  const result = [];
  for (const [dr, dc] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    if (isInside(row + dr, col + dc)) result.push(indexOf(row + dr, col + dc));
  }
  return result;
}

export function neighborIndices(index) {
  const { row, col } = coordsOf(index);
  const result = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      if (isInside(row + dr, col + dc)) result.push(indexOf(row + dr, col + dc));
    }
  }
  return result;
}

/**
 * 地形、光照与水分只由季节决定，且一局中不变，所以按季节对象缓存。
 */
export function getLayout(season) {
  const cached = layoutCache.get(season);
  if (cached) return cached;

  const terrain = Array(GRID_SIZE * GRID_SIZE).fill('soil');
  for (const [row, col] of season.terrain.water) terrain[indexOf(row, col)] = 'water';
  for (const [row, col] of season.terrain.stones) terrain[indexOf(row, col)] = 'stone';

  const environment = terrain.map((cellTerrain, index) => {
    const { row } = coordsOf(index);
    const waterNeighbors = orthNeighborIndices(index).filter(
      (neighbor) => terrain[neighbor] === 'water',
    ).length;
    return {
      terrain: cellTerrain,
      sun: clamp(BASE_SUN_BY_ROW[row] + season.bonus.sun, 0, 2),
      water: clamp(waterNeighbors + season.bonus.water, 0, 2),
    };
  });

  const layout = { terrain, environment };
  layoutCache.set(season, layout);
  return layout;
}

export function getEffectiveNeed(season, plantId) {
  const plant = PLANTS[plantId];
  return {
    sun: plant.sun,
    water: clamp(plant.water + season.need.water, 0, 2),
  };
}

export function harvestOnCell(season, plantId, index) {
  const env = getLayout(season).environment[index];
  const plant = PLANTS[plantId];
  const need = getEffectiveNeed(season, plantId);
  // 喜阴 / 喜干的植物需要真正的荫凉与干燥；其余植物达到数字需求即可。
  const lightOk = plant.sun === 0 ? env.sun === 0 : env.sun >= need.sun;
  const waterOk = plant.water === 0 ? env.water === 0 : env.water >= need.water;
  return {
    env,
    need,
    lightOk,
    waterOk,
    yield: Number(lightOk) + Number(waterOk),
  };
}

export function getNeedDescription(season, plantId) {
  const plant = PLANTS[plantId];
  const need = getEffectiveNeed(season, plantId);
  const light = plant.sun === 0 ? '喜阴（光照 0）' : `光照 ≥ ${need.sun}`;
  const water =
    plant.water === 0 ? '喜干（水分 0）' : `水分 ≥ ${need.water}`;
  return { light, water, effective: need };
}

export function getEnvironmentWord(kind, value) {
  if (kind === 'sun') return value === 0 ? '稀疏' : value === 1 ? '柔和' : '充足';
  return value === 0 ? '干燥' : value === 1 ? '微润' : '湿润';
}

export function getNeighborPlantIds(planted, index) {
  return neighborIndices(index)
    .map((neighbor) => planted[neighbor])
    .filter(Boolean);
}

function companionInfo(planted, index, plantId) {
  const plant = PLANTS[plantId];
  const neighborPlants = getNeighborPlantIds(planted, index);
  const likeCount = neighborPlants.filter((id) => plant.likes.includes(id)).length;
  const dislikeCount = neighborPlants.filter((id) => plant.dislikes.includes(id)).length;
  const likedSpecies = neighborPlants.filter((id) => plant.likes.includes(id));
  const dislikedSpecies = neighborPlants.filter((id) => plant.dislikes.includes(id));
  return {
    likeCount,
    dislikeCount,
    likedSpecies,
    dislikedSpecies,
    bond: clamp(likeCount, 0, 2) - clamp(dislikeCount, 0, 2),
  };
}

function hasNearSpecies(planted, index, species) {
  return getNeighborPlantIds(planted, index).includes(species);
}

function evaluateRequirement(requirement, season, planted, cellAnalyses) {
  let current = 0;
  const contributions = [];

  planted.forEach((plantId, index) => {
    if (plantId !== requirement.plant) return;
    if (requirement.near && !hasNearSpecies(planted, index, requirement.near)) return;
    const yieldAmount = cellAnalyses[index].yield;
    if (yieldAmount > 0) {
      contributions.push({ index, amount: yieldAmount });
      current += yieldAmount;
    }
  });

  return {
    ...requirement,
    current,
    target: requirement.count,
    met: current >= requirement.count,
    contributions,
  };
}

export function analyzeGarden(season, planted) {
  const { environment } = getLayout(season);
  const cellAnalyses = environment.map((env, index) => {
    const plantId = planted[index] ?? null;
    if (!plantId) {
      return {
        index,
        env,
        terrain: env.terrain,
        plantId: null,
        yield: 0,
        harmony: 0,
      };
    }

    const harvest = harvestOnCell(season, plantId, index);
    const companion = companionInfo(planted, index, plantId);
    return {
      index,
      env,
      terrain: env.terrain,
      plantId,
      ...harvest,
      ...companion,
      harmony: Math.max(0, harvest.yield + companion.bond),
    };
  });

  const orders = season.orders.map((order) => {
    const requirements = order.requirements.map((requirement) =>
      evaluateRequirement(requirement, season, planted, cellAnalyses),
    );
    return {
      ...order,
      requirements,
      completed: requirements.every((requirement) => requirement.met),
    };
  });

  const allOrdersCompleted = orders.every((order) => order.completed);
  const completedOrders = orders.filter((order) => order.completed).length;
  const harmony = cellAnalyses.reduce((total, cell) => total + cell.harmony, 0);
  const totalYield = cellAnalyses.reduce((total, cell) => total + cell.yield, 0);
  const plants = cellAnalyses.filter((cell) => cell.plantId).length;

  let stars = 0;
  if (allOrdersCompleted) {
    stars = 1 + season.starThresholds.filter((threshold) => harmony >= threshold).length;
  }

  return {
    cellAnalyses,
    orders,
    harmony,
    totalYield,
    plants,
    completedOrders,
    allOrdersCompleted,
    stars,
  };
}

export function previewPlacement(season, planted, plantId, index) {
  const { terrain, environment } = getLayout(season);
  if (!Number.isInteger(index) || index < 0 || index >= terrain.length) {
    return { ok: false, reason: 'outside' };
  }
  if (terrain[index] !== 'soil') return { ok: false, reason: 'terrain' };
  if (planted[index]) return { ok: false, reason: 'occupied' };

  const env = environment[index];
  const harvest = harvestOnCell(season, plantId, index);
  const companion = companionInfo(planted, index, plantId);
  return {
    ok: true,
    env,
    ...harvest,
    ...companion,
    harmony: Math.max(0, harvest.yield + companion.bond),
  };
}

export function getOrderRequirementText(requirement) {
  const plant = PLANTS[requirement.plant];
  if (!requirement.near) return `${plant.produceName} ×${requirement.count}`;
  const nearPlant = PLANTS[requirement.near];
  return `与${nearPlant.name}相伴的${plant.produceName} ×${requirement.count}`;
}

export function getUnlockedPlantIds(seasonIndex) {
  return Object.values(PLANTS)
    .filter((plant) => plant.unlockSeason <= seasonIndex)
    .map((plant) => plant.id)
    .sort((a, b) => PLANTS[a].unlockSeason - PLANTS[b].unlockSeason);
}

export function getSeasonById(id) {
  return SEASONS.find((season) => season.id === id);
}

export function emptyPlanted() {
  return Array(GRID_SIZE * GRID_SIZE).fill(null);
}

export function createFreshSeason(season) {
  return {
    seasonId: season.id,
    seeds: { ...season.seeds },
    planted: emptyPlanted(),
    transplantsLeft: 2,
  };
}
