/**
 * 由「大纲词表 + 考研排序 + 人工/协作撰写的记忆线索」生成 yinji/words.js。
 *
 * 输入（工程内的数据暂存目录 .tmp/，不入包）：
 * - base.json          每个词的音标、词性词义、例句、词根拆解、考研层级与学习顺序
 * - hook-out/*.json    每个词的记忆线索（method / hook / story），按批次分片
 *
 * 用法：node scripts/build-vocab.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = path.join(ROOT, '.tmp');

const base = JSON.parse(fs.readFileSync(path.join(TMP, 'base.json'), 'utf8'));

/** 合并所有批次线索，键为小写单词。 */
function loadHooks() {
  const dir = path.join(TMP, 'hook-out');
  const map = new Map();
  if (!fs.existsSync(dir)) return map;
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    let list;
    try {
      list = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch {
      continue;
    }
    if (!Array.isArray(list)) continue;
    for (const entry of list) {
      if (!entry || !entry.w) continue;
      const key = String(entry.w).trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          method: entry.method === 'root' ? 'root' : 'sound',
          hook: String(entry.hook || '').trim(),
          story: String(entry.story || '').trim(),
        });
      }
    }
  }
  // 谐音增强批次：显式覆盖文件最后应用、优先级最高。
  // 由 .tmp/sound-boost/ 下的生成结果合并而来，只覆盖原本用词根法的单词。
  const boost = path.join(TMP, 'sound-boost', 'sound-override.json');
  if (fs.existsSync(boost)) {
    let list;
    try {
      list = JSON.parse(fs.readFileSync(boost, 'utf8'));
    } catch {
      list = null;
    }
    if (Array.isArray(list)) {
      for (const entry of list) {
        if (!entry || !entry.w) continue;
        const key = String(entry.w).trim().toLowerCase();
        map.set(key, {
          method: 'sound',
          hook: String(entry.hook || '').trim(),
          story: String(entry.story || '').trim(),
        });
      }
    }
  }
  return map;
}

/** 兜底：没有线索时，用词根拆解或整体记硬撑一条。 */
function fallbackHook(item) {
  const meaning = item.senses[0]?.meaning?.split(/[；;，,]/)[0] || '';
  if (item.parts.length) {
    const hook = item.parts
      .map((part) => `${part.t}（${part.mn}）`)
      .join(' + ');
    return { method: 'root', hook, story: `把 ${item.word} 拆开看：${hook}，合起来就是「${meaning}」。` };
  }
  return {
    method: 'root',
    hook: `${item.word}（整体记：${meaning}）`,
    story: `这个词拆不出词根，直接和「${meaning}」绑在一起记。`,
  };
}

const hooks = loadHooks();

/** 音标与例句兜底。 */
const EXAMPLE_FIX = {
  a: { en: 'She bought a book and a pen.', zh: '她买了一本书和一支笔。' },
  'according to': { en: 'According to the report, prices will rise.', zh: '报告称价格会上涨。' },
  'air-conditioning': { en: 'The office has air-conditioning in every room.', zh: '办公室每个房间都有空调。' },
  'e-mail': { en: 'Please send me an e-mail before Friday.', zh: '请在周五前给我发一封邮件。' },
  'ice-cream': { en: 'The children asked for ice-cream after lunch.', zh: '孩子们午饭后要冰淇淋。' },
  "o'clock": { en: 'The meeting starts at nine o\u2019clock.', zh: '会议九点开始。' },
  'passer-by': { en: 'A passer-by helped the old man cross the road.', zh: '一位路人扶老人过马路。' },
  'living-room': { en: 'We sat in the living-room and talked.', zh: '我们坐在客厅里聊天。' },
  tv: { en: 'He turned off the tv and went to bed.', zh: '他关掉电视去睡觉了。' },
  i: { en: 'I will call you tomorrow morning.', zh: '我明天早上给你打电话。' },
  goodby: { en: 'She waved goodby at the gate.', zh: '她在门口挥手道别。' },
  maths: { en: 'He is good at maths and physics.', zh: '他擅长数学和物理。' },
  kilo: { en: 'I bought two kilos of apples.', zh: '我买了两公斤苹果。' },
  dorm: { en: 'The students share a dorm on campus.', zh: '学生们在校园里合住一间宿舍。' },
  flu: { en: 'Half the class was off with flu last week.', zh: '上周半个班都因流感缺课。' },
  fridge: { en: 'There is nothing left in the fridge.', zh: '冰箱里什么都没有了。' },
  'x-ray': { en: 'The doctor took an x-ray of his arm.', zh: '医生给他的胳膊拍了 X 光片。' },
  analogue: { en: 'The new device is an analogue of the old one.', zh: '这个新装置是旧装置的类似物。' },
  blackmail: { en: 'He was arrested for blackmail.', zh: '他因敲诈被捕。' },
  capitalism: { en: 'The book examines the rise of capitalism.', zh: '这本书考察资本主义的兴起。' },
  concentration: { en: 'The task requires total concentration.', zh: '这项任务需要全神贯注。' },
  consideration: { en: 'The plan is still under consideration.', zh: '这个计划仍在考虑之中。' },
  daytime: { en: 'The museum is open in the daytime.', zh: '博物馆白天开放。' },
  distill: { en: 'The plant distills water from the air.', zh: '这个装置从空气中蒸馏出水。' },
  fiber: { en: 'Vegetables are rich in fiber.', zh: '蔬菜富含纤维。' },
  gallop: { en: 'The horse began to gallop across the field.', zh: '那匹马开始在田野上飞奔。' },
  gramme: { en: 'Add one gramme of salt to the mixture.', zh: '往混合物里加一克盐。' },
  heading: { en: 'Read the heading before you start.', zh: '开始前先读一下标题。' },
  madame: { en: 'Madame Curie was a great scientist.', zh: '居里夫人是一位伟大的科学家。' },
  millimeter: { en: 'The crack is less than a millimeter wide.', zh: '这条裂缝不到一毫米宽。' },
  negro: { en: 'The word is no longer considered acceptable today.', zh: '这个词如今已不再被认为是可接受的。' },
  owing: { en: 'Ten dollars is still owing on the bill.', zh: '账单上还欠十美元。' },
  physiological: { en: 'Stress has a direct physiological effect on the body.', zh: '压力对身体有直接的生理影响。' },
  shilling: { en: 'The ticket cost two shillings.', zh: '这张票花了两先令。' },
  snowstorm: { en: 'The snowstorm closed the airport for two days.', zh: '暴风雪使机场关闭了两天。' },
  treason: { en: 'He was charged with treason.', zh: '他被控叛国。' },
  tumour: { en: 'The doctor found a small tumour in her lung.', zh: '医生在她的肺部发现了一个小肿瘤。' },
  vapour: { en: 'Water vapour rises from the hot tea.', zh: '水蒸气从热茶里升起。' },
  wreath: { en: 'They laid a wreath at the memorial.', zh: '他们在纪念碑前敬献了花圈。' },
  ought: { en: 'You ought to see a doctor at once.', zh: '你应该马上去看医生。' },
};

const ids = new Map();
function makeId(word) {
  const raw = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  let id = raw || 'word';
  if (ids.has(id)) {
    let n = 2;
    while (ids.has(`${id}${n}`)) n += 1;
    id = `${id}${n}`;
  }
  ids.set(id, true);
  return id;
}

function quote(text) {
  return `'${String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
}

const TIER_LABEL = {
  core: '核心',
  frequent: '常用',
  academic: '学术',
  general: '大纲',
  basic: '基础',
};

const lines = [];
const stats = { sound: 0, root: 0, noExample: 0 };

for (const item of base) {
  const key = item.key;
  const chosen = hooks.get(key) || fallbackHook(item);
  const method = chosen.method;
  stats[method] += 1;

  // 词根卡片逐段展示；没有可靠拆解的（词形拆解写在 hook 里）不放假零件。
  const parts = method === 'root' && item.parts.length ? item.parts : null;

  const example = item.example || EXAMPLE_FIX[key] || null;
  if (!example) stats.noExample += 1;

  const senses = item.senses
    .map((sense) => `{ pos: ${quote(sense.pos)}, meaning: ${quote(sense.meaning)} }`)
    .join(', ');

  const fields = [
    `id: ${quote(makeId(item.word))}`,
    `word: ${quote(item.word)}`,
    `phonetic: ${quote(item.phonetic)}`,
    `tier: ${quote(item.tier)}`,
    `method: ${quote(method)}`,
    `hook: ${quote(chosen.hook)}`,
    `story: ${quote(chosen.story)}`,
  ];
  if (parts) {
    fields.push(
      `parts: [${parts.map((p) => `{ text: ${quote(p.t)}, kind: ${quote(p.k)}, meaning: ${quote(p.mn)} }`).join(', ')}]`,
    );
  }
  fields.push(`senses: [${senses}]`);
  if (example) {
    fields.push(`example: { en: ${quote(example.en)}, zh: ${quote(example.zh)} }`);
  }

  lines.push(`  { ${fields.join(', ')} },`);
}

const header = `/**
 * 《音记》考研词库：${base.length} 个考研大纲词。
 *
 * 编排规则：
 * - 顺序：核心词 → 常用词 → 学术词 → 大纲词 → 基础词；同层按考研真题出现次数、综合词频排序，
 *   先背最常考、最该背的词。
 * - 词义：取考研常见义，词性用 n. / v. / adj. 等简写。
 * - 记忆法：优先谐音（method: 'sound'，hook 是与读音贴近的中文口令）；
 *   谐音拗口或拆解更清楚时用词根（method: 'root'，parts 逐段给出前缀/词根/后缀的含义）。
 * - 谐音只是记忆线索，标准发音请看音标与朗读。
 *
 * 本文件由 scripts/build-vocab.mjs 生成，请勿手工编辑。
 */

export const TIER_META = {
  core: { label: '核心', desc: '考研真题高频，最先背' },
  frequent: { label: '常用', desc: '真题考过，常规高频' },
  academic: { label: '学术', desc: '学术/进阶词汇' },
  general: { label: '大纲', desc: '大纲其余词汇' },
  basic: { label: '基础', desc: '基础与功能词，收尾过一遍' },
};

export const WORDS = [
`;

const footer = `];

export const WORD_BY_ID = new Map(WORDS.map((word) => [word.id, word]));

export const METHOD_META = {
  sound: { label: '谐音', heading: '先记声音', long: '谐音联想' },
  root: { label: '词根', heading: '拆开看', long: '词根拆解' },
};

export const WORD_STATS = {
  total: WORDS.length,
  sound: ${stats.sound},
  root: ${stats.root},
  tiers: WORDS.reduce((acc, word) => {
    acc[word.tier] = (acc[word.tier] || 0) + 1;
    return acc;
  }, {}),
};
`;

const out = path.join(ROOT, 'yinji', 'words.js');
fs.writeFileSync(out, header + lines.join('\n') + '\n' + footer, 'utf8');
console.log(
  `已生成 ${out}：${base.length} 词，谐音 ${stats.sound}，词根 ${stats.root}，缺例句 ${stats.noExample}`,
);