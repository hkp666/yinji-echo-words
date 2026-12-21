import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GRID_SIZE,
  PLANTS,
  PLANT_ORDER,
  SEASONS,
  SEASON_BY_ID,
  TRANSPLANTS_PER_SEASON,
} from '../src/game-data.js';
import {
  analyzeGarden,
  createFreshSeason,
  emptyPlanted,
  getEffectiveNeed,
  getLayout,
  getOrderRequirementText,
  harvestOnCell,
  indexOf,
  previewPlacement,
} from '../src/engine.js';
import { SOLUTIONS } from './solution-layouts.mjs';

const spring = SEASON_BY_ID.spring;
const summer = SEASON_BY_ID.summer;
const autumn = SEASON_BY_ID.autumn;
const winter = SEASON_BY_ID.winter;

test('植物数据完整且所有引用都有效', () => {
  assert.deepEqual([...PLANT_ORDER].sort(), Object.keys(PLANTS).sort());
  for (const plant of Object.values(PLANTS)) {
    assert.ok(PLANT_ORDER.includes(plant.id));
    assert.ok(plant.sun >= 0 && plant.sun <= 2);
    assert.ok(plant.water >= 0 && plant.water <= 2);
    for (const id of [...plant.likes, ...plant.dislikes]) {
      assert.ok(PLANTS[id], `${plant.id} 引用了不存在的植物 ${id}`);
    }
  }
});

test('季节数据自洽：坐标、种子、订单和星级阈值', () => {
  const orderIds = new Set();
  for (const season of SEASONS) {
    for (const [row, col] of [...season.terrain.water, ...season.terrain.stones]) {
      assert.ok(row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE);
    }
    const cells = new Set();
    for (const key of ['water', 'stones']) {
      for (const [row, col] of season.terrain[key]) {
        const index = indexOf(row, col);
        assert.ok(!cells.has(index), `${season.id} 的地块重叠`);
        cells.add(index);
      }
    }

    for (const [plantId, count] of Object.entries(season.seeds)) {
      assert.ok(PLANTS[plantId], `${season.id} 的种子不存在：${plantId}`);
      assert.ok(count > 0);
      assert.ok(PLANTS[plantId].unlockSeason <= season.index, `${plantId} 尚未解锁`);
    }

    assert.equal(season.starThresholds.length, 2);
    assert.ok(season.starThresholds[0] < season.starThresholds[1]);

    for (const order of season.orders) {
      assert.ok(!orderIds.has(order.id), `订单 id 重复：${order.id}`);
      orderIds.add(order.id);
      assert.ok(order.requirements.length >= 2);
      for (const requirement of order.requirements) {
        assert.ok(PLANTS[requirement.plant]);
        assert.ok(requirement.near === undefined || PLANTS[requirement.near]);
        assert.ok(requirement.count > 0);
      }
    }
  }
});

test('光照按行变化，泉水会给上下左右的土壤补水', () => {
  const layout = getLayout(spring);
  assert.equal(layout.environment[indexOf(0, 0)].sun, 2);
  assert.equal(layout.environment[indexOf(2, 0)].sun, 1);
  assert.equal(layout.environment[indexOf(3, 0)].sun, 0);
  assert.equal(layout.environment[indexOf(0, 0)].water, 1, '春雨让所有土壤 +1 水分');
  assert.equal(layout.environment[indexOf(0, 3)].water, 2, '泉边的土地得到额外 1 点水分');
  assert.equal(layout.environment[indexOf(3, 1)].water, 2, '泉边 + 春雨');
  assert.equal(layout.environment[indexOf(1, 3)].terrain, 'water');
  assert.equal(layout.environment[indexOf(3, 3)].terrain, 'stone');
});

test('夏季增加光照并封顶为 2', () => {
  const layout = getLayout(summer);
  assert.equal(layout.environment[indexOf(0, 1)].sun, 2);
  assert.equal(layout.environment[indexOf(4, 0)].sun, 1);
  assert.equal(layout.environment[indexOf(0, 1)].water, 0);
  assert.equal(layout.environment[indexOf(1, 2)].water, 1);
});

test('冬季的雪被会降低需水量，但不会低于 0', () => {
  assert.deepEqual(getEffectiveNeed(winter, 'narcissus'), { sun: 1, water: 0 });
  assert.deepEqual(getEffectiveNeed(winter, 'camellia'), { sun: 1, water: 1 });
  assert.deepEqual(getEffectiveNeed(winter, 'lavender'), { sun: 2, water: 0 });
  assert.deepEqual(getEffectiveNeed(summer, 'lavender'), { sun: 2, water: 0 });
  assert.deepEqual(getEffectiveNeed(spring, 'fern'), { sun: 0, water: 2 });
});

test('收成 = 光照满足 + 水分满足，最多 2 点', () => {
  // 春季：向日葵在向阳的第一行，光照 2、水分 1（春雨），两项都满足。
  const good = harvestOnCell(spring, 'sunflower', indexOf(0, 0));
  assert.equal(good.yield, 2);
  assert.equal(good.lightOk, true);
  assert.equal(good.waterOk, true);

  // 蕨在荫凉处、春雨后的泉边：光照 0、水分 2，两项都满足。
  const fern = harvestOnCell(spring, 'fern', indexOf(3, 1));
  assert.equal(fern.yield, 2);

  // 夏季薰衣草放在泉边会太湿，只能得到光照 1 分。
  const overwateredLavender = harvestOnCell(summer, 'lavender', indexOf(1, 2));
  assert.equal(overwateredLavender.lightOk, true);
  assert.equal(overwateredLavender.waterOk, false);
  assert.equal(overwateredLavender.yield, 1);
});

test('喜欢的邻居增加生机，不喜欢的邻居减少生机', () => {
  const liked = emptyPlanted();
  liked[indexOf(0, 1)] = 'daisy';
  liked[indexOf(1, 1)] = 'mint';
  const likedResult = analyzeGarden(spring, liked);
  const mintCell = likedResult.cellAnalyses[indexOf(1, 1)];
  assert.equal(mintCell.likeCount, 1);
  assert.equal(mintCell.dislikeCount, 0);
  assert.equal(mintCell.bond, 1);
  assert.equal(mintCell.yield, 2);
  assert.equal(mintCell.harmony, 3);

  const disliked = emptyPlanted();
  disliked[indexOf(0, 1)] = 'lavender';
  disliked[indexOf(1, 1)] = 'mint';
  const dislikedResult = analyzeGarden(spring, disliked);
  const unhappyMint = dislikedResult.cellAnalyses[indexOf(1, 1)];
  assert.equal(unhappyMint.likeCount, 0);
  assert.equal(unhappyMint.dislikeCount, 1);
  assert.equal(unhappyMint.bond, -1);
  assert.equal(unhappyMint.harmony, 1);
});

test('相伴加成最多计 2 点，不喜欢的邻居最多扣 2 点', () => {
  const planted = emptyPlanted();
  const center = indexOf(2, 1);
  planted[center] = 'mint';
  planted[indexOf(1, 0)] = 'daisy';
  planted[indexOf(1, 1)] = 'daisy';
  planted[indexOf(1, 2)] = 'daisy';
  planted[indexOf(3, 0)] = 'lavender';
  planted[indexOf(3, 1)] = 'lavender';
  planted[indexOf(3, 2)] = 'lavender';
  const result = analyzeGarden(spring, planted);
  const cell = result.cellAnalyses[center];
  assert.equal(cell.likeCount, 3);
  assert.equal(cell.dislikeCount, 3);
  assert.equal(cell.bond, 0);
  assert.equal(cell.harmony, cell.yield);
});

test('订单的“相伴”条件只统计八格内有指定邻居的植株', () => {
  const planted = emptyPlanted();
  // 薄荷与雏菊相邻，但向日葵离得太远。
  planted[indexOf(0, 1)] = 'daisy';
  planted[indexOf(1, 1)] = 'mint';
  planted[indexOf(4, 4)] = 'sunflower';
  const result = analyzeGarden(spring, planted);
  const order = result.orders.find((item) => item.id === 'spring-dew');
  const daisyRequirement = order.requirements.find((requirement) => requirement.near === 'mint');
  assert.equal(daisyRequirement.current, 2);
  assert.equal(daisyRequirement.met, true);
  assert.equal(order.completed, false, '还缺薄荷的 3 份收成，订单不应完成');
});

test('需求文案会带上相伴植物与目标数量', () => {
  assert.equal(
    getOrderRequirementText({ plant: 'daisy', count: 2, near: 'mint' }),
    '与薄荷相伴的雏菊花露 ×2',
  );
  assert.equal(getOrderRequirementText({ plant: 'fern', count: 2 }), '蕨叶 ×2');
});

test('每季的示范布局都能完成全部订单并拿到三星', () => {
  for (const season of SEASONS) {
    const result = analyzeGarden(season, SOLUTIONS[season.id]);
    assert.equal(result.completedOrders, season.orders.length, `${season.id} 应完成全部订单`);
    assert.equal(result.allOrdersCompleted, true);
    assert.equal(result.stars, 3, `${season.id} 的示范布局应达到三星`);
    assert.ok(result.harmony >= season.starThresholds[1]);
    // 示范布局用完了本季全部种子。
    const plantedCounts = {};
    for (const plantId of SOLUTIONS[season.id]) {
      if (plantId) plantedCounts[plantId] = (plantedCounts[plantId] ?? 0) + 1;
    }
    assert.deepEqual(plantedCounts, season.seeds, `${season.id} 的示范布局应使用全部种子`);
  }
});

test('未完成订单时没有星级', () => {
  const result = analyzeGarden(spring, emptyPlanted());
  assert.equal(result.allOrdersCompleted, false);
  assert.equal(result.stars, 0);
  assert.equal(result.orders.length, 2);
});

test('某个订单未完成时，即使已完成另一个也没有星级', () => {
  const partial = emptyPlanted();
  partial[indexOf(0, 1)] = 'daisy';
  partial[indexOf(1, 1)] = 'mint';
  const result = analyzeGarden(spring, partial);
  assert.ok(result.completedOrders < result.orders.length);
  assert.equal(result.stars, 0);
});

test('预览落点会返回环境、收成和相邻加成', () => {
  const preview = previewPlacement(spring, emptyPlanted(), 'daisy', indexOf(0, 1));
  assert.equal(preview.ok, true);
  assert.equal(preview.yield, 2);
  assert.equal(preview.harmony, 2);

  assert.equal(previewPlacement(spring, emptyPlanted(), 'daisy', indexOf(1, 3)).reason, 'terrain');
  assert.equal(previewPlacement(spring, emptyPlanted(), 'daisy', indexOf(3, 3)).reason, 'terrain');

  const occupied = emptyPlanted();
  occupied[indexOf(0, 1)] = 'mint';
  assert.equal(previewPlacement(spring, occupied, 'daisy', indexOf(0, 1)).reason, 'occupied');
});

test('新的一季会重置种子和移栽机会', () => {
  const fresh = createFreshSeason(autumn);
  assert.equal(fresh.seasonId, 'autumn');
  assert.equal(fresh.seeds.camellia, 2);
  assert.equal(fresh.transplantsLeft, TRANSPLANTS_PER_SEASON);
  assert.equal(fresh.planted.length, GRID_SIZE * GRID_SIZE);
  assert.ok(fresh.planted.every((plant) => plant === null));
  // 修改新一季的种子不应污染季节配置。
  fresh.seeds.camellia = 0;
  assert.equal(autumn.seeds.camellia, 2);
});
