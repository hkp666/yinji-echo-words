/**
 * 《折月》的章节与色彩。
 *
 * 坐标说明：
 * - x 向屏幕右下走，y 向屏幕左下走，z 向上；
 * - 一个格子是等距投影里的菱形，z 每 +1 在屏幕上抬高 40；
 * - 只要两块石板的顶面在屏幕上共享一条边，哪怕它们在世界里不在同一层，
 *   也可以走过去。这正是这个游戏里“折月”的方式。
 *
 * 旋转组里的可行走节点必须保持同一 z，这样组旋转后节点在画面里仍彼此相邻。
 */

export const THEMES = {
  dawn: {
    name: '晨雾',
    tones: {
      ivory: { top: '#fbf5e9', left: '#d8c7b9', right: '#eadacb' },
      rose: { top: '#edc3bf', left: '#c58d8b', right: '#dbaba5' },
      teal: { top: '#93bbb6', left: '#5f8987', right: '#7ea6a1' },
      plum: { top: '#b6a2cb', left: '#8d78a8', right: '#a18db8' },
      mist: { top: '#e5e0ef', left: '#bdb4d1', right: '#d1c8df' },
      gold: { top: '#f0d6a0', left: '#c7a067', right: '#ddbe87' },
    },
    accent: '#e2b361',
    glow: '#fff2d6',
  },
  sky: {
    name: '晴空',
    tones: {
      ivory: { top: '#fefaf2', left: '#c9cdd8', right: '#e4e6ec' },
      rose: { top: '#f0c0b4', left: '#c88f84', right: '#dfa99d' },
      teal: { top: '#8ec4d2', left: '#5f95a7', right: '#7fabb9' },
      plum: { top: '#aeb5dc', left: '#7e86b6', right: '#949dca' },
      mist: { top: '#e6edf5', left: '#bcc8d6', right: '#d3dde8' },
      gold: { top: '#f1d9a8', left: '#c9aa70', right: '#dfc288' },
    },
    accent: '#e4b56a',
    glow: '#fff7dd',
  },
  dusk: {
    name: '晚霞',
    tones: {
      ivory: { top: '#f5e4d2', left: '#c9a997', right: '#e0c3ad' },
      rose: { top: '#e1a49b', left: '#b8756f', right: '#cf9087' },
      teal: { top: '#6f9ca0', left: '#486f74', right: '#5f888c' },
      plum: { top: '#7a648f', left: '#57476b', right: '#68557c' },
      mist: { top: '#d6c3d4', left: '#a98fa8', right: '#c0aabd' },
      gold: { top: '#ecc790', left: '#bd955d', right: '#d8b17b' },
    },
    accent: '#f0b26b',
    glow: '#ffe7c0',
  },
  night: {
    name: '月夜',
    tones: {
      ivory: { top: '#f2e7d8', left: '#8c85a6', right: '#cfc4cf' },
      rose: { top: '#e3aaa8', left: '#9f788e', right: '#c7939b' },
      teal: { top: '#80b3b9', left: '#4f778a', right: '#6a98a5' },
      plum: { top: '#9d8cc2', left: '#635887', right: '#8173a8' },
      mist: { top: '#dcd7e6', left: '#9891b4', right: '#bbb2cb' },
      gold: { top: '#f2d38f', left: '#b28e5a', right: '#d4b071' },
    },
    accent: '#f3cf8c',
    glow: '#ffeec4',
  },
};

export const CHAPTERS = [
  {
    id: 'awakening',
    number: 1,
    label: '第一章',
    title: '回廊初醒',
    subtitle: 'Turn the wheel, and the bridge wakes.',
    theme: 'dawn',
    baseZ: -0.5,
    start: 's0',
    goal: 'g0',
    shards: ['tTip'],
    groups: {
      plaza: { pivot: [0, 0], tone: 'ivory' },
      tower: { pivot: [6, 2], tone: 'rose' },
    },
    nodes: [
      { id: 's0', x: 0, y: 2, z: 0, group: 'plaza', tone: 'ivory' },
      { id: 's1', x: 1, y: 2, z: 0, group: 'plaza', tone: 'ivory' },
      { id: 's2', x: 2, y: 2, z: 0, group: 'plaza', tone: 'ivory' },
      { id: 's3', x: 3, y: 2, z: 0, group: 'plaza', tone: 'ivory' },
      { id: 'g0', x: 7, y: 2, z: 0, group: 'plaza', tone: 'gold' },
      { id: 'tPivot', x: 6, y: 2, z: 0, group: 'tower', tone: 'rose' },
      { id: 'tArm', x: 6, y: 3, z: 0, group: 'tower', tone: 'rose' },
      { id: 'tTip', x: 6, y: 4, z: 0, group: 'tower', tone: 'rose' },
    ],
    structures: [
      { x: 0, y: 1, z: 1.0, group: 'plaza', tone: 'mist' },
      { x: 1, y: 1, z: 1.6, group: 'plaza', tone: 'plum' },
      { x: 2, y: 1, z: 2.2, group: 'plaza', tone: 'teal' },
      { x: 3, y: 1, z: 1.3, group: 'plaza', tone: 'rose' },
      { x: 7, y: 1, z: 1.7, group: 'plaza', tone: 'mist' },
    ],
    mechanisms: [
      {
        id: 'turnTower',
        group: 'tower',
        handle: [6, 2, 1.35],
        name: '转动塔楼',
      },
    ],
    epigraph: '回廊尽头的灯，又亮了一盏。',
  },
  {
    id: 'foldedTower',
    number: 2,
    label: '第二章',
    title: '折角之塔',
    subtitle: 'Some paths pass through the same moon twice.',
    theme: 'sky',
    baseZ: -0.5,
    start: 's0',
    goal: 'g0',
    shards: ['b0', 'aTip', 'bTip'],
    groups: {
      start: { pivot: [0, 0], tone: 'ivory' },
      bridge: { pivot: [6, 2], tone: 'rose' },
      goal: { pivot: [6, -1], tone: 'ivory' },
    },
    nodes: [
      { id: 's0', x: 0, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 'b0', x: 0, y: 3, z: 0, group: 'start', tone: 'mist' },
      { id: 's1', x: 1, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 's2', x: 2, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 's3', x: 3, y: 2, z: 1, group: 'start', tone: 'ivory' },
      { id: 'pivot', x: 6, y: 2, z: 1, group: 'bridge', tone: 'rose' },
      { id: 'aArm', x: 6, y: 3, z: 1, group: 'bridge', tone: 'rose' },
      { id: 'aTip', x: 6, y: 4, z: 1, group: 'bridge', tone: 'rose' },
      { id: 'bArm', x: 6, y: 1, z: 1, group: 'bridge', tone: 'rose' },
      { id: 'bTip', x: 6, y: 0, z: 1, group: 'bridge', tone: 'rose' },
      { id: 'g0', x: 6, y: -1, z: 1, group: 'goal', tone: 'gold' },
    ],
    structures: [
      { x: 0, y: 1, z: 1.2, group: 'start', tone: 'mist' },
      { x: 1, y: 1, z: 1.8, group: 'start', tone: 'plum' },
      { x: 2, y: 1, z: 2.4, group: 'start', tone: 'teal' },
      { x: 3, y: 1, z: 1.6, group: 'start', tone: 'rose' },
      { x: 8, y: -1, z: 1.8, group: 'goal', tone: 'mist' },
    ],
    mechanisms: [
      {
        id: 'turnBridge',
        group: 'bridge',
        handle: [6, 2, 2.3],
        name: '转动回廊',
      },
    ],
    epigraph: '转过一次身，来路和去路就叠在了一起。',
  },
  {
    id: 'twoSides',
    number: 3,
    label: '第三章',
    title: '两面之阶',
    subtitle: 'A stair has two faces; so does the moon.',
    theme: 'dusk',
    baseZ: -0.5,
    start: 's0',
    goal: 'g0',
    shards: ['b0', 'aTipMinus', 'bTipMinus'],
    groups: {
      start: { pivot: [0, 0], tone: 'ivory' },
      bridgeA: { pivot: [6, 2], tone: 'rose' },
      mid: { pivot: [0, 0], tone: 'ivory' },
      bridgeB: { pivot: [10, -1], tone: 'mist' },
      goal: { pivot: [10, -4], tone: 'ivory' },
    },
    nodes: [
      { id: 's0', x: 0, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 'b0', x: 0, y: 3, z: 0, group: 'start', tone: 'mist' },
      { id: 's1', x: 1, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 's2', x: 2, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 's3', x: 3, y: 2, z: 1, group: 'start', tone: 'ivory' },

      { id: 'aPivot', x: 6, y: 2, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aArmPlus', x: 6, y: 3, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aTipPlus', x: 6, y: 4, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aArmMinus', x: 6, y: 1, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aTipMinus', x: 6, y: 0, z: 1, group: 'bridgeA', tone: 'rose' },

      { id: 'm0', x: 6, y: -1, z: 1, group: 'mid', tone: 'ivory' },
      { id: 'mUp', x: 7, y: -1, z: 2, group: 'mid', tone: 'ivory' },

      { id: 'bPivot', x: 10, y: -1, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bArmPlus', x: 10, y: 0, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bTipPlus', x: 10, y: 1, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bArmMinus', x: 10, y: -2, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bTipMinus', x: 10, y: -3, z: 2, group: 'bridgeB', tone: 'teal' },

      { id: 'g0', x: 10, y: -4, z: 2, group: 'goal', tone: 'gold' },
    ],
    structures: [
      { x: 0, y: 1, z: 1.2, group: 'start', tone: 'mist' },
      { x: 1, y: 1, z: 1.9, group: 'start', tone: 'plum' },
      { x: 2, y: 1, z: 2.5, group: 'start', tone: 'teal' },
      { x: 3, y: 1, z: 1.7, group: 'start', tone: 'rose' },
      { x: 5, y: -1, z: 1.8, group: 'mid', tone: 'mist' },
      { x: 7, y: 0, z: 2.4, group: 'mid', tone: 'teal' },
      { x: 8, y: -2, z: 1.2, group: 'mid', tone: 'rose' },
      { x: 11, y: -4, z: 2.8, group: 'goal', tone: 'plum' },
      { x: 9, y: -4, z: 1.2, group: 'goal', tone: 'mist' },
    ],
    mechanisms: [
      {
        id: 'turnA',
        group: 'bridgeA',
        handle: [6, 2, 2.3],
        name: '转动第一座虹桥',
      },
      {
        id: 'turnB',
        group: 'bridgeB',
        handle: [10, -1, 3.3],
        name: '转动第二座虹桥',
      },
    ],
    epigraph: '台阶的一面通向过去，另一面通向月亮。',
  },
  {
    id: 'moonGate',
    number: 4,
    label: '终章',
    title: '月之门',
    subtitle: 'Gather every lost light before the gate opens.',
    theme: 'night',
    baseZ: -0.5,
    start: 's0',
    goal: 'g0',
    requireAllShards: true,
    shards: ['b0', 'aTipMinus', 'bTipMinus'],
    groups: {
      start: { pivot: [0, 0], tone: 'ivory' },
      bridgeA: { pivot: [6, 2], tone: 'rose' },
      mid: { pivot: [6, 0], tone: 'ivory' },
      bridgeB: { pivot: [9, 0], tone: 'teal' },
      goal: { pivot: [8, -2], tone: 'ivory' },
    },
    nodes: [
      { id: 's0', x: 0, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 'b0', x: 0, y: 3, z: 0, group: 'start', tone: 'mist' },
      { id: 's1', x: 1, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 's2', x: 2, y: 2, z: 0, group: 'start', tone: 'ivory' },
      { id: 's3', x: 3, y: 2, z: 1, group: 'start', tone: 'ivory' },

      { id: 'aPivot', x: 6, y: 2, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aArmPlus', x: 6, y: 3, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aTipPlus', x: 6, y: 4, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aArmMinus', x: 6, y: 1, z: 1, group: 'bridgeA', tone: 'rose' },
      { id: 'aTipMinus', x: 6, y: 0, z: 1, group: 'bridgeA', tone: 'rose' },

      { id: 'm0', x: 6, y: -1, z: 1, group: 'mid', tone: 'ivory' },
      { id: 'mUp', x: 6, y: 0, z: 2, group: 'mid', tone: 'ivory' },

      { id: 'bPivot', x: 9, y: 0, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bArmPlus', x: 9, y: 1, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bTipPlus', x: 9, y: 2, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bArmMinus', x: 9, y: -1, z: 2, group: 'bridgeB', tone: 'teal' },
      { id: 'bTipMinus', x: 9, y: -2, z: 2, group: 'bridgeB', tone: 'teal' },

      { id: 'g0', x: 8, y: -2, z: 2, group: 'goal', tone: 'gold' },
    ],
    structures: [
      { x: 0, y: 1, z: 1.2, group: 'start', tone: 'mist' },
      { x: 1, y: 1, z: 1.9, group: 'start', tone: 'plum' },
      { x: 2, y: 1, z: 2.5, group: 'start', tone: 'teal' },
      { x: 3, y: 1, z: 1.7, group: 'start', tone: 'rose' },
      { x: 5, y: 0, z: 1.8, group: 'mid', tone: 'mist' },
      { x: 7, y: -1, z: 2.4, group: 'mid', tone: 'teal' },
      { x: 5, y: -1, z: 1.2, group: 'mid', tone: 'rose' },
      { x: 8, y: -3, z: 2.8, group: 'goal', tone: 'plum' },
      { x: 10, y: -2, z: 2.5, group: 'goal', tone: 'teal' },
      { x: 7, y: -2, z: 1.2, group: 'goal', tone: 'mist' },
    ],
    mechanisms: [
      {
        id: 'turnA',
        group: 'bridgeA',
        handle: [6, 2, 2.3],
        name: '转动第一座虹桥',
      },
      {
        id: 'turnB',
        group: 'bridgeB',
        handle: [9, 0, 3.3],
        name: '转动第二座虹桥',
      },
    ],
    epigraph: '把所有的月光都找回来，门就会为小灯打开。',
  },
];

/** 只用于封面右侧的小景，不参与章节流程。 */
export const HERO_SCENE = {
  id: 'hero',
  theme: 'night',
  baseZ: -0.5,
  start: 'h0',
  goal: 'h5',
  shards: [],
  groups: {
    main: { pivot: [0, 0], tone: 'ivory' },
  },
  nodes: [
    { id: 'h0', x: 0, y: 2, z: 0, group: 'main', tone: 'ivory' },
    { id: 'h1', x: 1, y: 2, z: 0, group: 'main', tone: 'ivory' },
    { id: 'h2', x: 2, y: 2, z: 0, group: 'main', tone: 'ivory' },
    { id: 'h3', x: 3, y: 2, z: 1, group: 'main', tone: 'ivory' },
    { id: 'h4', x: 4, y: 2, z: 1, group: 'main', tone: 'ivory' },
    { id: 'h5', x: 5, y: 2, z: 1, group: 'main', tone: 'gold' },
  ],
  structures: [
    { x: 0, y: 1, z: 1.3, group: 'main', tone: 'mist' },
    { x: 1, y: 1, z: 2.1, group: 'main', tone: 'plum' },
    { x: 2, y: 1, z: 1.5, group: 'main', tone: 'teal' },
    { x: 3, y: 1, z: 2.6, group: 'main', tone: 'rose' },
    { x: 4, y: 1, z: 1.8, group: 'main', tone: 'mist' },
    { x: 5, y: 1, z: 2.9, group: 'main', tone: 'plum' },
    { x: 6, y: 2, z: 1.7, group: 'main', tone: 'teal' },
    { x: 0, y: 3, z: 0.6, group: 'main', tone: 'rose' },
    { x: 2, y: 3, z: 0.3, group: 'main', tone: 'mist' },
    { x: 6, y: 0, z: 1.0, group: 'main', tone: 'rose' },
  ],
};

export const TOTAL_SHARDS = CHAPTERS.reduce((sum, chapter) => sum + (chapter.shards?.length ?? 0), 0);
