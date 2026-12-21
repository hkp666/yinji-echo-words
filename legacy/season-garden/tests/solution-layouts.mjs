import { PLANTS } from '../src/game-data.js';
import { indexOf } from '../src/engine.js';

export const SYMBOLS = {
  M: 'mint',
  D: 'daisy',
  F: 'fern',
  S: 'sunflower',
  L: 'lavender',
  U: 'succulent',
  C: 'camellia',
  N: 'narcissus',
};

export function plantedFromRows(rows) {
  if (rows.length !== 5 || rows.some((row) => row.length !== 5)) {
    throw new Error('Planting rows must describe a 5×5 garden.');
  }
  const planted = [];
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const symbol = rows[row][col];
      planted[indexOf(row, col)] = SYMBOLS[symbol] ?? null;
    }
  }
  return planted;
}

/** 每个季节一份已人工推演、并用于自动化测试的可行布局。 */
export const SOLUTION_ROWS = {
  spring: ['SDS..', 'DMM~.', '.....', '.F#..', '.~...'],
  summer: ['#LL..', '.USD.', '.D~~.', '.....', '....#'],
  autumn: ['#SD..', '.D..#', '.C.C.', '.~F~.', '.....'],
  winter: ['#NN..', '.MN..', '..C..', '.F~..', '....#'],
};

export const SOLUTIONS = Object.fromEntries(
  Object.entries(SOLUTION_ROWS).map(([seasonId, rows]) => [seasonId, plantedFromRows(rows)]),
);

export const PLANT_SYMBOLS = Object.fromEntries(
  Object.entries(SYMBOLS).map(([symbol, plantId]) => [plantId, symbol]),
);

export function rowsFromPlanted(planted, season) {
  const layoutTerrain = new Map();
  for (const [row, col] of season.terrain.water) layoutTerrain.set(indexOf(row, col), '~');
  for (const [row, col] of season.terrain.stones) layoutTerrain.set(indexOf(row, col), '#');
  const rows = [];
  for (let row = 0; row < 5; row += 1) {
    let line = '';
    for (let col = 0; col < 5; col += 1) {
      const index = indexOf(row, col);
      const plantId = planted[index];
      line += plantId ? PLANT_SYMBOLS[plantId] : (layoutTerrain.get(index) ?? '.');
    }
    rows.push(line);
  }
  return rows;
}
