import test from 'node:test';
import assert from 'node:assert/strict';

import { CHAPTERS, HERO_SCENE, THEMES, TOTAL_SHARDS } from '../moon/levels.js';
import {
  initialRotations,
  validateChapter,
  solveChapter,
  resolveNodes,
  resolveStructures,
  resolveMechanisms,
  rotateAround,
  rotateState,
  buildGraph,
  reachableFrom,
  findPath,
  collectViewBounds,
  project,
} from '../moon/engine.js';

test('四季章节与封面小景的数据都是自洽的', () => {
  assert.ok(CHAPTERS.length >= 3);
  for (const chapter of CHAPTERS) {
    assert.deepEqual(validateChapter(chapter), [], `${chapter.id} 数据错误`);
    assert.ok(THEMES[chapter.theme], `${chapter.id} 的主题不存在`);
    assert.ok(chapter.label && chapter.title && chapter.epigraph);
    assert.ok(chapter.nodes.length >= 6);
  }
  assert.equal(validateChapter(HERO_SCENE).length, 0);
});

test('章节 id 唯一，机关与碎片数量合法', () => {
  const ids = new Set();
  for (const chapter of CHAPTERS) {
    assert.ok(!ids.has(chapter.id));
    ids.add(chapter.id);
    for (const shard of chapter.shards ?? []) {
      assert.ok(chapter.nodes.some((node) => node.id === shard));
    }
  }
  assert.equal(TOTAL_SHARDS, CHAPTERS.reduce((sum, chapter) => sum + chapter.shards.length, 0));
});

test('旋转组里的可行走节点保持在同一层，避免旋转后 stair 断开', () => {
  for (const chapter of CHAPTERS) {
    for (const mechanism of chapter.mechanisms ?? []) {
      const nodes = chapter.nodes.filter((node) => node.group === mechanism.group);
      const levels = new Set(nodes.map((node) => node.z));
      assert.equal(levels.size, 1, `${chapter.id} 的旋转组 ${mechanism.group} 跨了层`);
      assert.ok(nodes.length >= 2);
    }
  }
});

test('90° 旋转方向与屏幕上的“不可能通路”规则', () => {
  const first = rotateAround(1, 2, 0, 0, 1);
  assert.ok(Math.abs(first.x - -2) < 1e-6);
  assert.ok(Math.abs(first.y - 1) < 1e-6);
  const second = rotateAround(1, 2, 0, 0, 2);
  assert.ok(Math.abs(second.x - -1) < 1e-6);
  assert.ok(Math.abs(second.y - -2) < 1e-6);

  const nodes = resolveNodes(CHAPTERS[0], initialRotations(CHAPTERS[0]));
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]));
  assert.deepEqual(project(1, 0, 0), { x: 40, y: 20 });

  const graphBefore = buildGraph(CHAPTERS[0], initialRotations(CHAPTERS[0])).graph;
  assert.ok(!graphBefore.get('s3').has('tTip'));
  const rotated = { turnTower: 1 };
  const graphAfter = buildGraph(CHAPTERS[0], rotated).graph;
  assert.ok(graphAfter.get('s3').has('tTip'));
  assert.ok(graphAfter.get('tTip').has('tArm'));
  assert.ok(reachableFrom(CHAPTERS[0], rotated, 's0').has('g0'));
});

test('每章都有收集全部碎片的解法，且初始状态不能直接走到终点', () => {
  for (const chapter of CHAPTERS) {
    const initial = initialRotations(chapter);
    const initialReach = reachableFrom(chapter, initial, chapter.start);
    assert.ok(!initialReach.has(chapter.goal), `${chapter.id} 一开始就能走到终点`);
    const solution = solveChapter(chapter, { collectAll: true });
    assert.ok(solution, `${chapter.id} 找不到收集全部碎片的解法`);
    assert.equal(solution.shards, chapter.shards.length);
    assert.ok(solution.actions.length > 0);

    let rotations = initial;
    let position = chapter.start;
    let collected = new Set();
    for (const action of solution.actions) {
      if (action.type === 'rotate') {
        rotations = rotateState(chapter, rotations, action.mechanism);
      } else {
        const path = findPath(chapter, rotations, position, action.to);
        assert.ok(path, `${chapter.id} 的解法在 ${position} -> ${action.to} 失联`);
        for (const id of path) if (chapter.shards.includes(id)) collected.add(id);
        position = action.to;
      }
    }
    assert.equal(position, chapter.goal);
    assert.equal(collected.size, chapter.shards.length);
  }
});

test('机关旋转状态以 4 为周期，非法机关 id 不改变状态', () => {
  const chapter = CHAPTERS[1];
  let state = initialRotations(chapter);
  state = rotateState(chapter, state, 'turnBridge');
  assert.equal(state.turnBridge, 1);
  state = rotateState(chapter, state, 'turnBridge');
  state = rotateState(chapter, state, 'turnBridge');
  state = rotateState(chapter, state, 'turnBridge');
  assert.equal(state.turnBridge, 0);
  assert.equal(rotateState(chapter, state, 'nope'), state);
});

test('某一章的解法确实依赖机关而不是走捷径', () => {
  const chapter = CHAPTERS[2];
  const noMechChapter = { ...chapter, mechanisms: [] };
  const solution = solveChapter(noMechChapter, { collectAll: false });
  assert.equal(solution, null);
});

test('节点位置、结构和机关都随旋转一起移动', () => {
  const chapter = CHAPTERS[1];
  const before = resolveNodes(chapter, initialRotations(chapter));
  const after = resolveNodes(chapter, { turnBridge: 1 });
  const beforeMap = Object.fromEntries(before.map((node) => [node.id, node]));
  const afterMap = Object.fromEntries(after.map((node) => [node.id, node]));
  assert.ok(beforeMap.pivot.x === afterMap.pivot.x && beforeMap.pivot.y === afterMap.pivot.y);
  assert.notEqual(beforeMap.aTip.screenY, afterMap.aTip.screenY);

  const mechanisms = resolveMechanisms(chapter, { turnBridge: 1 });
  assert.ok(Math.abs(mechanisms[0].handleX - 6) < 1e-6);
  assert.ok(Math.abs(mechanisms[0].handleY - 2) < 1e-6);

  const structures = resolveStructures(chapter, initialRotations(chapter));
  assert.ok(structures.length > 0);
});

test('视图包围盒包含所有旋转状态，并保留合理尺寸', () => {
  for (const chapter of CHAPTERS) {
    const bounds = collectViewBounds(chapter);
    assert.ok(bounds.width > 200 && bounds.height > 150);
    assert.ok(Number.isFinite(bounds.minX) && Number.isFinite(bounds.maxY));
    const nodes = resolveNodes(chapter, initialRotations(chapter));
    for (const node of nodes) {
      const top = project(node.x, node.y, node.z);
      assert.ok(top.x >= bounds.minX - 80 && top.x <= bounds.maxX + 80);
    }
  }
});

test('第二章的示范解确实会回到旋转后的另一侧', () => {
  const chapter = CHAPTERS[1];
  const solution = solveChapter(chapter, { collectAll: true });
  assert.ok(solution.actions.some((a) => a.type === 'rotate'));
  assert.ok(solution.actions.some((a) => a.type === 'move' && a.to === chapter.goal));
  assert.ok(solution.actions.filter((a) => a.type === 'rotate').length >= 2);
});
