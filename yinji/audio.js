/**
 * 单词发音。
 *
 * 词库里的每一个词都有本地 WAV 发音（assets/audio/<key>.wav），由 SAPI 英文语音
 * 生成后去掉首尾静音、降到 16 kHz。优先播本地文件，断网也能听；万一文件缺失，
 * 再回退到系统语音合成。
 */

import { WORDS } from './words.js';

const AUDIO_BASE_URL = new URL('../assets/audio/', import.meta.url);

/**
 * 把任意词条变成发音文件名（与 scripts/make_audio.ps1 的 Get-AudioKey 一致）。
 * 转小写、把连续的非字母数字压成单个连字符、去掉首尾连字符。
 */
export function toAudioKey(word) {
  return String(word || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** 词库里每个词都有本地 WAV。 */
const AUDIO_WORDS = new Set(WORDS.map((entry) => toAudioKey(entry.word)));

export function hasLocalAudio(word) {
  const key = toAudioKey(word);
  return Boolean(key) && AUDIO_WORDS.has(key);
}

let activeAudio = null;
let requestToken = 0;
let cachedVoice = null;
let voicesListenerAttached = false;

function canUseSpeech() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

function pickEnglishVoice() {
  if (!canUseSpeech()) return null;

  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const englishVoices = voices.filter((voice) => /^en[-_]/i.test(voice.lang));
  if (!englishVoices.length) return null;

  // 优先使用本机离线语音，避免网络语音偶尔静默失败。
  const localVoices = englishVoices.filter((voice) => voice.localService);
  const pool = localVoices.length > 0 ? localVoices : englishVoices;
  const preferredNames = [
    /Microsoft (Aria|Jenny|Guy|Zira|David)/i,
    /Samantha/i,
    /Alex/i,
    /Daniel/i,
    /Google US English/i,
  ];

  return (
    pool.find((voice) => preferredNames.some((pattern) => pattern.test(voice.name))) ||
    pool.find((voice) => /^en[-_]US/i.test(voice.lang)) ||
    pool.find((voice) => /^en[-_]GB/i.test(voice.lang)) ||
    pool[0] ||
    null
  );
}

function refreshVoice() {
  cachedVoice = pickEnglishVoice();
}

function ensureVoices() {
  if (!canUseSpeech()) return;
  if (!voicesListenerAttached) {
    voicesListenerAttached = true;
    window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoice);
  }
  if (!cachedVoice) refreshVoice();
}

function stopPlayback() {
  if (activeAudio) {
    const audio = activeAudio;
    activeAudio = null;
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // 音频可能还没加载完成，忽略即可。
    }
  }

  if (canUseSpeech()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // 忽略取消朗读时的异常。
    }
  }
}

function speakWithSpeech(word) {
  if (!canUseSpeech()) return false;

  try {
    ensureVoices();
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = cachedVoice?.lang || 'en-US';
    if (cachedVoice) utterance.voice = cachedVoice;
    utterance.rate = 0.82;
    utterance.pitch = 1;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function canSpeak() {
  return typeof Audio !== 'undefined' || canUseSpeech();
}

/**
 * 播放一个单词。
 * 本地 WAV 成功开始播放时 resolve(true)；如果本地文件不可用则尝试系统朗读。
 *
 * @param {string} word
 * @returns {Promise<boolean>}
 */
export async function speakWord(word) {
  if (!word) return false;

  const token = ++requestToken;
  stopPlayback();

  if (typeof Audio !== 'undefined' && hasLocalAudio(word)) {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = new URL(`${toAudioKey(word)}.wav`, AUDIO_BASE_URL).href;
    audio.volume = 1;
    activeAudio = audio;

    audio.addEventListener(
      'ended',
      () => {
        if (activeAudio === audio) activeAudio = null;
      },
      { once: true },
    );

    try {
      await audio.play();
      return true;
    } catch {
      if (token !== requestToken) return false;
      if (activeAudio === audio) activeAudio = null;
    }
  }

  if (token !== requestToken) return false;
  return speakWithSpeech(word);
}
