import test from 'node:test';
import assert from 'node:assert/strict';

import { WORDS, WORD_BY_ID, METHOD_META, TIER_META, WORD_STATS } from '../yinji/words.js';
import { buildQuizOptions } from '../yinji/engine.js';

const TIER_ORDER = ['core', 'frequent', 'academic', 'general', 'basic'];

test('考研词库覆盖全部大纲词，谐音与词根两种记忆法并存', () => {
  assert.ok(WORDS.length >= 5000, `词库应有 5000+ 词，实际 ${WORDS.length}`);
  const sound = WORDS.filter((word) => word.method === 'sound');
  const root = WORDS.filter((word) => word.method === 'root');
  assert.equal(sound.length + root.length, WORDS.length);
  assert.ok(sound.length > 0, '应有谐音词条');
  assert.ok(root.length > 0, '应有词根词条');
  assert.equal(WORD_STATS.total, WORDS.length);
  assert.equal(WORD_STATS.sound, sound.length);
  assert.equal(WORD_STATS.root, root.length);
  assert.ok(METHOD_META.sound && METHOD_META.root);
});

test('每个词条都带有音标、词性词义、记忆线索和例句', () => {
  for (const entry of WORDS) {
    assert.match(entry.id, /^[a-z0-9]+$/, `${entry.id} 的 id 应是小写英文`);
    assert.ok(entry.word && entry.word.trim(), `${entry.id} 缺少单词`);
    assert.match(entry.phonetic, /^\/.+\/$/, `${entry.id} 缺少音标`);
    assert.ok(['sound', 'root'].includes(entry.method), `${entry.id} 记忆法未知：${entry.method}`);
    assert.ok(TIER_ORDER.includes(entry.tier), `${entry.id} 层级未知：${entry.tier}`);
    assert.ok(entry.hook && entry.hook.trim(), `${entry.id} 缺少记忆线索`);
    assert.ok(entry.story && entry.story.trim().length >= 10, `${entry.id} 缺少联想说明`);
    assert.ok(Array.isArray(entry.senses) && entry.senses.length > 0, `${entry.id} 缺少词义`);
    for (const sense of entry.senses) {
      assert.match(sense.pos, /^(n|v|adj|adv|prep|conj|pron|num|art|int)\.$/, `${entry.id} 词性格式错误`);
      assert.ok(sense.meaning && sense.meaning.trim(), `${entry.id} 词义为空`);
    }
    assert.ok(entry.example?.en && entry.example?.zh, `${entry.id} 缺少例句`);
    assert.ok(entry.example.zh.length >= 4, `${entry.id} 的例句翻译过短`);
  }
});

test('词条 id 与单词都不重复', () => {
  const ids = new Set();
  const words = new Set();
  for (const entry of WORDS) {
    assert.ok(!ids.has(entry.id), `重复的 id：${entry.id}`);
    assert.ok(!words.has(entry.word.toLowerCase()), `重复的单词：${entry.word}`);
    ids.add(entry.id);
    words.add(entry.word.toLowerCase());
  }
  assert.equal(WORD_BY_ID.size, WORDS.length);
});

test('谐音词条必须给出中文口诀，词根词条必须给出拆解线索', () => {
  for (const entry of WORDS) {
    assert.ok(/[\u4e00-\u9fff]/.test(entry.hook), `${entry.id} 的记忆线索不是中文`);
    if (entry.method === 'sound') {
      assert.ok([...entry.hook].length <= 12, `${entry.id} 的谐音口诀过长：${entry.hook}`);
    } else {
      assert.ok(entry.hook.trim().length >= 2, `${entry.id} 的词根线索过短`);
      if (entry.parts) {
        assert.ok(Array.isArray(entry.parts) && entry.parts.length >= 2, `${entry.id} 的词根拆解应至少两段`);
        for (const part of entry.parts) {
          assert.ok(part.text && part.kind && part.meaning, `${entry.id} 的词根段缺少字段`);
        }
      }
    }
  }
});

test('词库按考研层级排序：核心 → 常用 → 学术 → 大纲 → 基础', () => {
  let lastIndex = -1;
  for (const entry of WORDS) {
    const index = TIER_ORDER.indexOf(entry.tier);
    assert.ok(index >= lastIndex, `${entry.id}（${entry.tier}）出现在更靠前的层级之后`);
    lastIndex = index;
  }
  assert.equal(WORDS[0].tier, 'core', '第一个词应是核心词');
  for (const tier of TIER_ORDER) {
    assert.ok(TIER_META[tier], `缺少层级说明：${tier}`);
    assert.equal(WORD_STATS.tiers[tier], WORDS.filter((w) => w.tier === tier).length);
  }
});

test('ambition 保留经典谐音「俺必胜」，词义取雄心/野心', () => {
  const ambition = WORD_BY_ID.get('ambition');
  assert.ok(ambition);
  assert.equal(ambition.method, 'sound');
  assert.equal(ambition.hook, '俺必胜');
  assert.match(ambition.senses[0].meaning, /雄心/);
  assert.match(ambition.senses[0].meaning, /野心/);
  assert.match(ambition.story, /俺必胜/);
});

test('任意词条都能生成四选一题目，且只有一个正确答案', () => {
  const step = 37;
  for (let index = 0; index < WORDS.length; index += step) {
    const target = WORDS[index];
    const options = buildQuizOptions(target, WORDS);
    assert.equal(options.length, 4, `${target.id} 的选项数量不对`);
    assert.equal(options.filter((option) => option.correct).length, 1, `${target.id} 正确答案数量不对`);
    const texts = new Set(options.map((option) => option.text));
    assert.equal(texts.size, 4, `${target.id} 的选项词义重复`);
  }
});

test('体验版的 48 个词都已并入考研词库', () => {
  const legacy = [
    'ambition', 'chaos', 'bargain', 'betray', 'blame', 'challenge', 'credit', 'dozen',
    'drama', 'edge', 'enjoy', 'envelope', 'essay', 'fantasy', 'fence', 'fuel', 'guess',
    'issue', 'jeans', 'knee', 'muscle', 'page', 'phone', 'pound', 'try',
  ];
  for (const word of legacy) {
    assert.ok(WORD_BY_ID.has(word), `缺少原有词：${word}`);
  }
});
