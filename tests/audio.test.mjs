import test from 'node:test';
import assert from 'node:assert/strict';
import { openSync, readSync, closeSync, readdirSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { WORDS } from '../yinji/words.js';
import { hasLocalAudio, toAudioKey } from '../yinji/audio.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO_DIR = path.join(ROOT, 'assets', 'audio');
const wordKeys = new Set(WORDS.map((entry) => toAudioKey(entry.word)));

function wavFiles() {
  return readdirSync(AUDIO_DIR).filter((name) => name.endsWith('.wav'));
}

test('本地 WAV 发音文件都是合法音频，且对应词库里的词', () => {
  const files = wavFiles();
  assert.equal(files.length, WORDS.length, '每个词都应该有一个本地发音文件');
  for (const name of files) {
    const word = name.replace(/\.wav$/, '');
    const file = path.join(AUDIO_DIR, name);
    assert.ok(wordKeys.has(word), `${name} 对应的词不在词库里`);
    assert.ok(statSync(file).size > 1000, `${name} 的发音文件过短`);

    const fd = openSync(file, 'r');
    const header = Buffer.alloc(12);
    try {
      readSync(fd, header, 0, 12, 0);
    } finally {
      closeSync(fd);
    }
    assert.equal(header.toString('ascii', 0, 4), 'RIFF', `${name} 不是 RIFF 文件`);
    assert.equal(header.toString('ascii', 8, 12), 'WAVE', `${name} 不是 WAVE 音频`);
  }
});

test('词库里的每个词都登记为本地发音', () => {
  for (const entry of WORDS) {
    assert.equal(hasLocalAudio(entry.word), true, `${entry.word} 有本地音频却未登记`);
  }
});

test('音频键把特殊词条规范化成安全的文件名', () => {
  assert.equal(toAudioKey('TV'), 'tv');
  assert.equal(toAudioKey('according to'), 'according-to');
  assert.equal(toAudioKey("o'clock"), 'o-clock');
  assert.equal(toAudioKey('up-to-date'), 'up-to-date');
});

test('发音文件与词库的音频键一一对应', () => {
  const files = wavFiles().map((name) => name.replace(/\.wav$/, '')).sort();
  const keys = WORDS.map((entry) => toAudioKey(entry.word)).sort();
  assert.deepEqual(files, keys);
});

test('Service Worker 会把发音缓存进离线包', () => {
  const sw = readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  assert.match(sw, /\.wav/, 'Service Worker 没有识别发音文件');
  assert.match(sw, /caches\.match\(request\)/, 'Service Worker 没有缓存优先地复用发音');
  assert.ok(sw.includes('./yinji/audio.js'), 'Service Worker 没有缓存发音模块');
});

test('本地服务器把 WAV 作为音频类型返回', () => {
  const server = readFileSync(path.join(ROOT, 'scripts', 'serve.mjs'), 'utf8');
  assert.match(server, /'\.wav':\s*'audio\/wav'/);
});
