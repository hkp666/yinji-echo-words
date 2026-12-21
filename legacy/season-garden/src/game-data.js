/**
 * 《四季庭院》的全部内容数据。
 * 这里不依赖浏览器 DOM，便于逻辑测试与后续扩展。
 */

export const SAVE_VERSION = 1;
export const GRID_SIZE = 5;
export const BASE_SUN_BY_ROW = [2, 2, 1, 0, 0];
export const TRANSPLANTS_PER_SEASON = 2;

export const PLANT_ORDER = [
  'mint',
  'daisy',
  'fern',
  'sunflower',
  'lavender',
  'succulent',
  'camellia',
  'narcissus',
];

export const PLANTS = {
  mint: {
    id: 'mint',
    name: '薄荷',
    latin: 'Mentha',
    produceName: '薄荷叶',
    epithet: '夏天的信使',
    blurb: '清清凉凉的小叶子，喜欢湿润的角落，也喜欢和雏菊、水仙挤在一起。',
    sun: 1,
    water: 1,
    likes: ['daisy', 'narcissus'],
    dislikes: ['lavender'],
    unlockSeason: 0,
    tone: '#7b9a72',
  },
  daisy: {
    id: 'daisy',
    name: '雏菊',
    latin: 'Bellis',
    produceName: '雏菊花露',
    epithet: '不计较的小太阳',
    blurb: '白天认真开花，傍晚悄悄合上。和薄荷、向日葵作伴时开得最好。',
    sun: 1,
    water: 1,
    likes: ['mint', 'sunflower'],
    dislikes: ['fern'],
    unlockSeason: 0,
    tone: '#d8b98a',
  },
  fern: {
    id: 'fern',
    name: '蕨',
    latin: 'Pteridium',
    produceName: '蕨叶',
    epithet: '荫凉里的旧时光',
    blurb: '不爱晒太阳，只想要一块湿润的荫凉地。山茶是它最安心的邻居。',
    sun: 0,
    water: 2,
    likes: ['camellia'],
    dislikes: ['sunflower', 'lavender'],
    unlockSeason: 0,
    tone: '#638569',
  },
  sunflower: {
    id: 'sunflower',
    name: '向日葵',
    latin: 'Helianthus',
    produceName: '葵花蜜',
    epithet: '把光存起来',
    blurb: '要站在最亮的地方。和雏菊作伴时，连影子都是金黄色的。',
    sun: 2,
    water: 1,
    likes: ['daisy'],
    dislikes: ['fern'],
    unlockSeason: 0,
    tone: '#dfaa4d',
  },
  lavender: {
    id: 'lavender',
    name: '薰衣草',
    latin: 'Lavandula',
    produceName: '薰衣草',
    epithet: '风里的紫色',
    blurb: '喜欢晒太阳，讨厌脚下湿漉漉的。多肉是它合得来的室友。',
    sun: 2,
    water: 0,
    likes: ['succulent'],
    dislikes: ['mint', 'fern'],
    unlockSeason: 1,
    tone: '#9182b0',
  },
  succulent: {
    id: 'succulent',
    name: '多肉',
    latin: 'Echeveria',
    produceName: '多肉叶',
    epithet: '把雨水藏进心里',
    blurb: '叶片胖乎乎的，越晒越精神。离水远一点，挨着薰衣草就好。',
    sun: 2,
    water: 0,
    likes: ['lavender'],
    dislikes: ['camellia'],
    unlockSeason: 1,
    tone: '#88a28b',
  },
  camellia: {
    id: 'camellia',
    name: '山茶',
    latin: 'Camellia',
    produceName: '山茶花蜜',
    epithet: '雾里的胭脂',
    blurb: '喜欢柔和的阳光和湿润的土壤，在蕨叶旁边会安心地打开花瓣。',
    sun: 1,
    water: 2,
    likes: ['fern'],
    dislikes: ['sunflower', 'succulent'],
    unlockSeason: 2,
    tone: '#c8787f',
  },
  narcissus: {
    id: 'narcissus',
    name: '水仙',
    latin: 'Narcissus',
    produceName: '水仙清露',
    epithet: '窗台上的初雪',
    blurb: '冬天里安安静静地开。喜欢薄荷和雏菊的陪伴，不喜欢薰衣草的气味。',
    sun: 1,
    water: 1,
    likes: ['mint', 'daisy'],
    dislikes: ['lavender'],
    unlockSeason: 3,
    tone: '#cdbf8f',
  },
};

export const SPIRITS = {
  dew: {
    id: 'dew',
    name: '露团',
    role: '春天的露水精灵',
    tone: '#a9cfca',
    ink: '#3f6965',
    line: '露水落在叶尖上，叮咚一声，春天就醒了。',
  },
  bluebird: {
    id: 'bluebird',
    name: '阿蓝',
    role: '衔信的小鸟',
    tone: '#ecd2ac',
    ink: '#7d5b37',
    line: '它把信放在窗台上，又匆匆忙忙去衔下一枝春天。',
  },
  breeze: {
    id: 'breeze',
    name: '晚风',
    role: '夏天的风',
    tone: '#f2dca8',
    ink: '#77602e',
    line: '傍晚的风从山那边来，带着一点晒过太阳的香味。',
  },
  firefly: {
    id: 'firefly',
    name: '小萤',
    role: '提灯的小萤火虫',
    tone: '#d8df9a',
    ink: '#4e5b2e',
    line: '它只在夜里出门，尾巴上提着一盏很小的灯。',
  },
  squirrel: {
    id: 'squirrel',
    name: '阿栗',
    role: '藏坚果的松鼠',
    tone: '#e0ad86',
    ink: '#73462b',
    line: '阿栗把秋天塞满了树洞，也把来信塞满了你的门缝。',
  },
  hedgehog: {
    id: 'hedgehog',
    name: '刺团',
    role: '背着小花园的刺猬',
    tone: '#c9b094',
    ink: '#594433',
    line: '刺团慢慢走过篱笆，背上沾着三片落叶和一颗野果。',
  },
  snow: {
    id: 'snow',
    name: '雪见',
    role: '初雪里的兔子',
    tone: '#d7e0ea',
    ink: '#45576b',
    line: '雪见竖起耳朵听了听，说：别急，雪下面有春天。',
  },
  cat: {
    id: 'cat',
    name: '团团',
    role: '守着炉火的猫',
    tone: '#e7d5bb',
    ink: '#66503c',
    line: '团团蜷在炉火边，尾巴尖轻轻拍着冬天的节拍。',
  },
};

/**
 * 季节数据的字段说明：
 * - bonus.water：所有土壤 +水分；bonus.sun：所有土壤 +光照；need.water：植物需水量修正。
 * - water / stones：坐标数组，每项为 [行, 列]，从 0 开始。
 * - seeds：本季种子篮。
 * - orders[].requirements[]：plant 为植物 id，count 为目标收成数；
 *   near 存在时，只有八格内至少有一株 near 植物的收成才计入。
 */
export const SEASONS = [
  {
    id: 'spring',
    index: 0,
    name: '春',
    eyebrow: '第一季',
    title: '春 · 细雨',
    subTitle: '把土叫醒',
    weatherName: '春雨绵绵',
    weatherDesc: '细雨落下，所有土壤水分 +1。',
    weatherIcon: 'rain',
    quote: '春雨把土叫醒。先种下几株喜欢的香草，让院子有一点颜色。',
    story:
      '外婆留下一把旧钥匙。推开门，院子里只有潮湿的泥土、一眼刚化开的泉水，还有几粒不知道睡了多久的种子。',
    bonus: { sun: 0, water: 1 },
    need: { water: 0 },
    terrain: {
      water: [
        [1, 3],
        [4, 1],
      ],
      stones: [[3, 3]],
    },
    seeds: { mint: 2, daisy: 2, fern: 1, sunflower: 2 },
    starThresholds: [18, 22],
    orders: [
      {
        id: 'spring-dew',
        from: 'dew',
        title: '扎一束春天',
        text: '早上的露水最甜了。帮我收一些薄荷，再配几朵紧挨着薄荷的雏菊，好吗？',
        requirements: [
          { plant: 'mint', count: 3 },
          { plant: 'daisy', count: 2, near: 'mint' },
        ],
      },
      {
        id: 'spring-nest',
        from: 'bluebird',
        title: '蕨叶下的小窝',
        text: '我想把巢藏在最凉快的蕨叶后面，再摆几支向日葵给早晨添点颜色。',
        requirements: [
          { plant: 'fern', count: 2 },
          { plant: 'sunflower', count: 3 },
        ],
      },
    ],
  },
  {
    id: 'summer',
    index: 1,
    name: '夏',
    eyebrow: '第二季',
    title: '夏 · 晴光',
    subTitle: '把光存起来',
    weatherName: '盛夏晴光',
    weatherDesc: '晴光亮起，所有土壤光照 +1（最高 2）。',
    weatherIcon: 'sun',
    quote: '阳光铺满篱笆，风里有薄荷和薰衣草的味道。',
    story:
      '蝉声从槐树里落下来。井边的石头被晒得暖暖的，薰衣草和多肉在窗台上伸了个懒腰。',
    bonus: { sun: 1, water: 0 },
    need: { water: 0 },
    terrain: {
      water: [
        [2, 2],
        [2, 3],
      ],
      stones: [
        [0, 0],
        [4, 4],
      ],
    },
    seeds: { lavender: 2, succulent: 1, daisy: 2, sunflower: 1 },
    starThresholds: [16, 19],
    orders: [
      {
        id: 'summer-herbs',
        from: 'breeze',
        title: '晒过太阳的香草',
        text: '夏天的风要把香味带去山那边。帮我收三份薰衣草，再摘两片和多肉挨在一起的胖叶子。',
        requirements: [
          { plant: 'lavender', count: 3 },
          { plant: 'succulent', count: 2, near: 'lavender' },
        ],
      },
      {
        id: 'summer-garland',
        from: 'firefly',
        title: '给夜晚的花环',
        text: '夜里飞行需要一点亮堂堂的颜色。做一顶有向日葵、也有雏菊的花环送给我吧。',
        requirements: [
          { plant: 'sunflower', count: 2 },
          { plant: 'daisy', count: 2, near: 'sunflower' },
        ],
      },
    ],
  },
  {
    id: 'autumn',
    index: 2,
    name: '秋',
    eyebrow: '第三季',
    title: '秋 · 晨雾',
    subTitle: '把雾收进茶里',
    weatherName: '山间晨雾',
    weatherDesc: '晨雾漫过，所有土壤水分 +1。',
    weatherIcon: 'mist',
    quote: '雾从山那边漫过来，山茶在蕨叶旁悄悄开了。',
    story:
      '雾从山坳里漫上来，石阶上落了一层薄薄的银杏叶。阿栗说，秋天适合把心事泡进热茶里。',
    bonus: { sun: 0, water: 1 },
    need: { water: 0 },
    terrain: {
      water: [
        [3, 1],
        [3, 3],
      ],
      stones: [
        [0, 0],
        [1, 4],
      ],
    },
    seeds: { camellia: 2, fern: 1, daisy: 2, sunflower: 1 },
    starThresholds: [16, 19],
    orders: [
      {
        id: 'autumn-tea',
        from: 'squirrel',
        title: '一壶山茶',
        text: '天气转凉了。我想要一壶山茶，要那种挨着蕨叶长大的、带着雾气的花蜜，再配两份蕨叶垫在壶底。',
        requirements: [
          { plant: 'camellia', count: 3, near: 'fern' },
          { plant: 'fern', count: 2 },
        ],
      },
      {
        id: 'autumn-wreath',
        from: 'hedgehog',
        title: '落叶花环',
        text: '我背着落叶路过你的院子，想讨一个花环。要有向日葵，也要有开在它身边的雏菊。',
        requirements: [
          { plant: 'sunflower', count: 2 },
          { plant: 'daisy', count: 2, near: 'sunflower' },
        ],
      },
    ],
  },
  {
    id: 'winter',
    index: 3,
    name: '冬',
    eyebrow: '第四季',
    title: '冬 · 初雪',
    subTitle: '把春天藏好',
    weatherName: '初雪轻覆',
    weatherDesc: '雪被保暖，所有植物的需水量 -1（最低 0）。',
    weatherIcon: 'snow',
    quote: '雪落得很轻，水仙在窗下替你守着春天。',
    story:
      '第一场雪落下来的时候，小院安静得能听见炉火噼啪作响。水仙在窗下抽出第一支花箭，团团把尾巴收成了一个问号。',
    bonus: { sun: 0, water: 0 },
    need: { water: -1 },
    terrain: {
      water: [[3, 2]],
      stones: [
        [0, 0],
        [4, 4],
      ],
    },
    seeds: { narcissus: 3, mint: 1, camellia: 1, fern: 1 },
    starThresholds: [15, 17],
    orders: [
      {
        id: 'winter-narcissus',
        from: 'snow',
        title: '窗下的水仙',
        text: '雪把院子盖得软软的。我想在窗下摆一瓶水仙，要那种有薄荷陪着的水仙，闻起来像春天。',
        requirements: [
          { plant: 'narcissus', count: 4 },
          { plant: 'narcissus', count: 3, near: 'mint' },
        ],
      },
      {
        id: 'winter-camellia',
        from: 'cat',
        title: '炉火边的山茶',
        text: '炉火边太干燥了。帮我摘一朵靠近蕨叶的山茶，再要两片蕨叶，垫在热茶下面。',
        requirements: [
          { plant: 'camellia', count: 2, near: 'fern' },
          { plant: 'fern', count: 2 },
        ],
      },
    ],
  },
];

export const SEASON_BY_ID = Object.fromEntries(SEASONS.map((season) => [season.id, season]));

export const ENDING_LETTER = {
  title: '小院醒了',
  body: [
    '亲爱的孩子：',
    '等你读到这封信的时候，院子大概已经走过了四季。春天有细雨，夏天有蝉声，秋天有雾，冬天有雪。',
    '我年轻时总想把每一株花都种得最好，后来才明白，院子不是用来赢的。它只是陪着你，把日子一天一天过下去。',
    '薄荷会记得浇水的人，山茶会记得陪它过冬的蕨叶。你不需要把每一寸土地都安排得刚刚好，留一点空，风才进得来。',
    '四季还会再转一圈。慢慢来，也是一种生长。',
    '—— 外婆',
  ],
  signature: '外婆',
};

export const RULES = [
  {
    title: '选种，再选地',
    icon: 'seed',
    text: '先点一粒种子，再点一块空土地。种子牌上的小太阳和水滴，是它喜欢的条件。',
  },
  {
    title: '光照看行，水分看泉',
    icon: 'sun',
    text: '上面两行光照 2，中间 1，下面两行 0。每有一眼上下左右相邻的泉水，水分就 +1；季节天气还会带来额外加成。蕨这类喜阴植物要种在真正的荫凉处，薰衣草、多肉这类喜干植物则不能挨着泉水。',
  },
  {
    title: '收成看满足',
    icon: 'harvest',
    text: '光照和水分每满足一项，收成 +1，最多 +2。喜阴和喜干的植物必须完全避开多余的光或水，才算满足；其余植物达到数字要求即可。花灵来信里的数量，就是按收成来计算的。',
  },
  {
    title: '邻居会带来生机',
    icon: 'heart',
    text: '八格之内，和喜欢的植物作伴会增加生机，不喜欢的邻居会扣生机。收成与邻居合起来，决定单株生机。',
  },
  {
    title: '四季没有倒计时',
    icon: 'leaf',
    text: '慢慢想，随时可以重来。每季有两次移栽机会，可以把植物收回种子篮。完成所有来信，就能收下这一季。',
  },
];

export const SEASON_UNLOCKS = SEASONS.reduce((map, season) => {
  const ids = PLANT_ORDER.filter((id) => PLANTS[id].unlockSeason === season.index);
  map[season.id] = ids;
  return map;
}, {});
