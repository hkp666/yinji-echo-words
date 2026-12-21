/**
 * 《折月》的纯逻辑引擎：等距投影、旋转、屏幕上的“不可能通路”、寻路和求解。
 * 不依赖 DOM 或 Canvas，可直接在 Node 里测试。
 */

export const TILE_HALF_W = 40;
export const TILE_HALF_H = 20;
export const TILE_W = TILE_HALF_W * 2;
export const TILE_H = TILE_HALF_H * 2;
export const Z_UNIT = 40;

/** 等距投影：世界坐标 (x, y, z) → 屏幕坐标。 */
export function project(x, y, z = 0) {
  return {
    x: (x - y) * TILE_HALF_W,
    y: (x + y) * TILE_HALF_H - z * Z_UNIT,
  };
}

/** 绕枢轴旋转 90° × turns，返回新的世界坐标（不修改入参）。turns 可以是小数，供旋转动画使用。 */
export function rotateAround(x, y, pivotX, pivotY, turns) {
  const angle = (turns * Math.PI) / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = x - pivotX;
  const dy = y - pivotY;
  return {
    x: pivotX + dx * cos - dy * sin,
    y: pivotY + dx * sin + dy * cos,
  };
}

export function getMechanism(level, groupId) {
  return (level.mechanisms ?? []).find((mechanism) => mechanism.group === groupId) ?? null;
}

export function getGroup(level, groupId) {
  return level.groups?.[groupId] ?? null;
}

export function initialRotations(level) {
  return Object.fromEntries((level.mechanisms ?? []).map((mechanism) => [mechanism.id, 0]));
}

function rotationTurns(level, rotations, groupId) {
  const mechanism = getMechanism(level, groupId);
  if (!mechanism) return 0;
  return rotations?.[mechanism.id] ?? 0;
}

function placeItem(level, rotations, item) {
  const group = getGroup(level, item.group);
  const turns = rotationTurns(level, rotations, item.group);
  if (group && turns) {
    const rotated = rotateAround(item.x, item.y, group.pivot[0], group.pivot[1], turns);
    return { ...item, x: rotated.x, y: rotated.y, turns };
  }
  return { ...item, turns };
}

/** 当前旋转状态下，所有可行走节点及其屏幕位置。 */
export function resolveNodes(level, rotations) {
  return level.nodes.map((node, index) => {
    const placed = placeItem(level, rotations, node);
    const screen = project(placed.x, placed.y, placed.z);
    return {
      ...placed,
      index,
      screenX: screen.x,
      screenY: screen.y,
    };
  });
}

export function resolveStructures(level, rotations) {
  return (level.structures ?? []).map((structure) => {
    const placed = placeItem(level, rotations, structure);
    const screen = project(placed.x, placed.y, placed.z);
    return {
      ...placed,
      screenX: screen.x,
      screenY: screen.y,
    };
  });
}

export function resolveMechanisms(level, rotations) {
  return (level.mechanisms ?? []).map((mechanism) => {
    const group = getGroup(level, mechanism.group);
    const turns = rotationTurns(level, rotations, mechanism.group);
    const placed = group && turns
      ? rotateAround(mechanism.handle[0], mechanism.handle[1], group.pivot[0], group.pivot[1], turns)
      : { x: mechanism.handle[0], y: mechanism.handle[1] };
    const screen = project(placed.x, placed.y, mechanism.handle[2]);
    return {
      ...mechanism,
      handleX: placed.x,
      handleY: placed.y,
      screenX: screen.x,
      screenY: screen.y,
      turns,
    };
  });
}

const ADJACENCY_DELTAS = [
  [TILE_HALF_W, TILE_HALF_H],
  [TILE_HALF_W, -TILE_HALF_H],
  [-TILE_HALF_W, TILE_HALF_H],
  [-TILE_HALF_W, -TILE_HALF_H],
];

/**
 * 判断两块石板在画面上是否共享一条边。
 * 这里只看屏幕投影，不看真实三维距离：只要画面上边缘对齐，就能走过去。
 */
export function areScreenNeighbors(a, b) {
  const dx = b.screenX - a.screenX;
  const dy = b.screenY - a.screenY;
  return ADJACENCY_DELTAS.some(
    ([ax, ay]) => Math.abs(dx - ax) < 0.75 && Math.abs(dy - ay) < 0.75,
  );
}

/** 根据当前旋转状态构建可行走图。 */
export function buildGraph(level, rotations) {
  const nodes = resolveNodes(level, rotations);
  const graph = new Map(nodes.map((node) => [node.id, new Set()]));
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      if (areScreenNeighbors(nodes[i], nodes[j])) {
        graph.get(nodes[i].id).add(nodes[j].id);
        graph.get(nodes[j].id).add(nodes[i].id);
      }
    }
  }
  return { nodes, graph };
}

/** 从起点出发实际能够到达的节点集合。 */
export function reachableFrom(level, rotations, startId) {
  const { graph } = buildGraph(level, rotations);
  const visited = new Set([startId]);
  const queue = [startId];
  while (queue.length) {
    const current = queue.shift();
    for (const neighbor of graph.get(current) ?? []) {
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return visited;
}

/** 寻找到某个落脚点的最短路径（含起终点）；不可达时返回 null。 */
export function findPath(level, rotations, startId, targetId) {
  const { graph } = buildGraph(level, rotations);
  if (startId === targetId) return [startId];
  const previous = new Map([[startId, null]]);
  const queue = [startId];
  while (queue.length) {
    const current = queue.shift();
    for (const neighbor of graph.get(current) ?? []) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, current);
      if (neighbor === targetId) {
        const path = [neighbor];
        let cursor = current;
        while (cursor !== null) {
          path.push(cursor);
          cursor = previous.get(cursor);
        }
        return path.reverse();
      }
      queue.push(neighbor);
    }
  }
  return null;
}

export function rotateState(level, rotations, mechanismId) {
  const mechanism = (level.mechanisms ?? []).find((item) => item.id === mechanismId);
  if (!mechanism) return rotations;
  return {
    ...rotations,
    [mechanismId]: (((rotations?.[mechanismId] ?? 0) + 1) % 4 + 4) % 4,
  };
}

export function getNodeById(level, id) {
  return level.nodes.find((node) => node.id === id) ?? null;
}

export function shardsOnPath(level, path) {
  const shardNodes = new Set(level.shards ?? []);
  return path.filter((nodeId) => shardNodes.has(nodeId));
}

function shardIndexMap(level) {
  return Object.fromEntries((level.shards ?? []).map((nodeId, index) => [nodeId, index]));
}

function stateKey(nodeId, rotations, mask) {
  const rotationKey = Object.keys(rotations)
    .sort()
    .map((id) => rotations[id])
    .join('');
  return `${nodeId}|${rotationKey}|${mask}`;
}

/**
 * 搜索一章的解法。
 * collectAll=true 时会要求顺路收集全部月光碎片（找不到就返回 null）。
 * 返回值里的 actions 是给测试/演示用的：{type:'rotate'|'move', ...}。
 */
export function solveChapter(level, { collectAll = false, maxStates = 100000 } = {}) {
  const mechanisms = level.mechanisms ?? [];
  const shardIndex = shardIndexMap(level);
  const allShardsMask = (1 << (level.shards?.length ?? 0)) - 1;
  const startRotations = initialRotations(level);
  const startMask = shardIndex[level.start] !== undefined ? 1 << shardIndex[level.start] : 0;

  const startState = {
    nodeId: level.start,
    rotations: startRotations,
    mask: startMask,
    actions: [],
  };

  const queue = [startState];
  const seen = new Set([stateKey(level.start, startRotations, startMask)]);
  let examined = 0;

  while (queue.length) {
    if (examined >= maxStates) return null;
    const state = queue.shift();
    examined += 1;

    if (state.nodeId === level.goal && (!collectAll || state.mask === allShardsMask)) {
      return {
        actions: state.actions,
        mask: state.mask,
        shards: popcount(state.mask),
        rotations: state.rotations,
        examined,
      };
    }

    // 转动机关：每次 90°。
    for (const mechanism of mechanisms) {
      const nextRotations = rotateState(level, state.rotations, mechanism.id);
      const key = stateKey(state.nodeId, nextRotations, state.mask);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({
          nodeId: state.nodeId,
          rotations: nextRotations,
          mask: state.mask,
          actions: [...state.actions, { type: 'rotate', mechanism: mechanism.id }],
        });
      }
    }

    // 走到任意可达节点：按实际路径收集沿路碎片。
    const reachable = reachableFrom(level, state.rotations, state.nodeId);
    for (const destination of reachable) {
      if (destination === state.nodeId) continue;
      const path = findPath(level, state.rotations, state.nodeId, destination);
      if (!path) continue;
      let mask = state.mask;
      for (const nodeId of path) {
        const index = shardIndex[nodeId];
        if (index !== undefined) mask |= 1 << index;
      }
      const key = stateKey(destination, state.rotations, mask);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({
          nodeId: destination,
          rotations: state.rotations,
          mask,
          actions: [...state.actions, { type: 'move', to: destination, path }],
        });
        if (destination === level.goal && (!collectAll || mask === allShardsMask)) {
          return {
            actions: [...state.actions, { type: 'move', to: destination, path }],
            mask,
            shards: popcount(mask),
            rotations: state.rotations,
            examined,
          };
        }
      }
    }
  }

  return null;
}

function popcount(value) {
  let count = 0;
  let v = value;
  while (v) {
    count += v & 1;
    v >>>= 1;
  }
  return count;
}

/**
 * 收集所有旋转状态下的包围盒，供渲染器计算镜头缩放。
 * 返回等距投影后的屏幕坐标（未包含 UI 边距）。
 */
export function collectViewBounds(level) {
  const mechanisms = level.mechanisms ?? [];
  const rotationStates = 1 << (2 * Math.min(mechanisms.length, 4));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const considerBox = (item, baseZ) => {
    const x = item.x;
    const y = item.y;
    const topZ = item.z;
    const bottomZ = baseZ;
    for (const z of [topZ, bottomZ]) {
      const center = project(x, y, z);
      // 顶面/isometric 柱体的四个最远角（包含顶面菱形角点与底面角点）
      for (const [dx, dy] of [
        [0, -TILE_HALF_H],
        [TILE_HALF_W, 0],
        [0, TILE_HALF_H],
        [-TILE_HALF_W, 0],
      ]) {
        minX = Math.min(minX, center.x + dx);
        maxX = Math.max(maxX, center.x + dx);
        minY = Math.min(minY, center.y + dy);
        maxY = Math.max(maxY, center.y + dy);
      }
    }
  };

  const enumerateRotations = () => {
    if (!mechanisms.length) return [initialRotations(level)];
    const states = [];
    const total = 4 ** mechanisms.length;
    for (let code = 0; code < total; code += 1) {
      let rest = code;
      const rotations = {};
      for (const mechanism of mechanisms) {
        rotations[mechanism.id] = rest % 4;
        rest = Math.floor(rest / 4);
      }
      states.push(rotations);
    }
    return states;
  };

  for (const rotations of enumerateRotations()) {
    for (const node of resolveNodes(level, rotations)) considerBox(node, level.baseZ);
    for (const structure of resolveStructures(level, rotations)) considerBox(structure, level.baseZ);
    for (const mechanism of resolveMechanisms(level, rotations)) {
      const { screenX, screenY } = mechanism;
      minX = Math.min(minX, screenX - 28);
      maxX = Math.max(maxX, screenX + 28);
      minY = Math.min(minY, screenY - 28);
      maxY = Math.max(maxY, screenY + 28);
    }
  }

  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function validateChapter(level) {
  const errors = [];
  if (!level.id) errors.push('缺少章节 id');
  if (!Array.isArray(level.nodes) || !level.nodes.length) errors.push('缺少节点');
  const nodeIds = new Set();
  for (const node of level.nodes ?? []) {
    if (!node.id) errors.push('节点缺少 id');
    if (nodeIds.has(node.id)) errors.push(`节点 id 重复：${node.id}`);
    nodeIds.add(node.id);
    if (!Number.isInteger(node.x) || !Number.isInteger(node.y) || !Number.isInteger(node.z)) {
      errors.push(`节点 ${node.id} 的坐标必须是整数`);
    }
    if (!getGroup(level, node.group)) {
      errors.push(`节点 ${node.id} 引用了不存在的组 ${node.group}`);
    }
  }
  if (!nodeIds.has(level.start)) errors.push('start 节点不存在');
  if (!nodeIds.has(level.goal)) errors.push('goal 节点不存在');
  for (const shard of level.shards ?? []) {
    if (!nodeIds.has(shard)) errors.push(`碎片节点不存在：${shard}`);
  }
  const mechanismIds = new Set();
  const mechanismGroups = new Set();
  for (const mechanism of level.mechanisms ?? []) {
    if (mechanismIds.has(mechanism.id)) errors.push(`机关 id 重复：${mechanism.id}`);
    mechanismIds.add(mechanism.id);
    if (mechanismGroups.has(mechanism.group)) errors.push(`一个组只能有一个旋转机关：${mechanism.group}`);
    mechanismGroups.add(mechanism.group);
    if (!getGroup(level, mechanism.group)) errors.push(`机关 ${mechanism.id} 引用了不存在的组`);
    if (!Array.isArray(mechanism.handle) || mechanism.handle.length !== 3) {
      errors.push(`机关 ${mechanism.id} 的 handle 必须是 [x, y, z]`);
    }
  }
  for (const structure of level.structures ?? []) {
    if (!getGroup(level, structure.group)) {
      errors.push(`结构 (${structure.x},${structure.y}) 引用了不存在的组 ${structure.group}`);
    }
  }
  return errors;
}
