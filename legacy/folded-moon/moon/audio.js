/**
 * 《折月》的环境音与反馈音。
 * 全部用 Web Audio 合成，没有外部音频文件。
 */
const MOODS = [
  { root: 261.63, scale: [0, 2, 4, 7, 11, 12, 14, 16], drone: [130.81, 196.0, 261.63] },
  { root: 293.66, scale: [0, 2, 5, 7, 9, 12, 14, 17], drone: [146.83, 220.0, 293.66] },
  { root: 220.0, scale: [0, 3, 5, 7, 10, 12, 15, 17], drone: [110.0, 164.81, 220.0] },
  { root: 196.0, scale: [0, 2, 3, 7, 8, 12, 14, 15], drone: [98.0, 146.83, 196.0] },
];

const ratio = (semitones) => 2 ** (semitones / 12);

export class MoonAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.running = false;
    this.chapterIndex = 0;
    this.output = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.delay = null;
    this.drones = [];
    this.noteTimer = null;
  }

  get supported() {
    return Boolean(globalThis.AudioContext || globalThis.webkitAudioContext);
  }

  ensureContext() {
    if (!this.supported) return false;
    if (this.ctx) return true;
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(ctx.destination);

    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = 0.42;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.delay.connect(feedback);
    feedback.connect(this.delay);
    this.delay.connect(wet);
    wet.connect(this.output);

    this.musicBus = ctx.createGain();
    this.musicBus.connect(this.output);
    this.musicBus.connect(this.delay);

    this.sfxBus = ctx.createGain();
    this.sfxBus.connect(this.output);

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
      } else if (this.enabled && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    });

    return true;
  }

  async enable() {
    this.enabled = true;
    if (!this.ensureContext()) return false;
    try {
      await this.ctx.resume();
    } catch (error) {
      console.warn('环境音未能开始：', error);
    }
    this.startMusic();
    return true;
  }

  disable() {
    this.enabled = false;
    this.stopMusic(true);
  }

  async setEnabled(on) {
    return on ? this.enable() : (this.disable(), true);
  }

  setChapter(index) {
    if (!Number.isInteger(index) || index === this.chapterIndex) return;
    this.chapterIndex = Math.max(0, Math.min(MOODS.length - 1, index));
    if (this.enabled) this.restartMusic();
  }

  startMusic() {
    if (!this.ctx || this.running) return;
    this.running = true;
    const now = this.ctx.currentTime;
    const mood = MOODS[this.chapterIndex];

    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setValueAtTime(Math.max(0.0001, this.output.gain.value), now);
    this.output.gain.exponentialRampToValueAtTime(0.46, now + 1.6);
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(1, now);

    mood.drone.forEach((frequency, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = frequency;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.017 / (1 + i * 0.4);
      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.045 + i * 0.016;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.007;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      lfo.start(now);
      this.drones.push({ osc, lfo, gain });
    });

    this.scheduleNextNote(2800);
  }

  stopMusic(suspend = false) {
    if (!this.ctx) return;
    this.running = false;
    if (this.noteTimer) {
      clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    const now = this.ctx.currentTime;
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
      this.musicBus.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    }
    if (this.output) {
      this.output.gain.cancelScheduledValues(now);
      this.output.gain.setValueAtTime(this.output.gain.value, now);
      this.output.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    }
    const drones = this.drones;
    this.drones = [];
    for (const { osc, lfo, gain } of drones) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
        osc.stop(now + 0.95);
        lfo.stop(now + 0.95);
      } catch {
        // 已经停止的节点无需处理。
      }
    }
    if (suspend) {
      setTimeout(() => {
        if (!this.enabled && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 1300);
    }
  }

  restartMusic() {
    this.stopMusic(false);
    setTimeout(() => {
      if (!this.enabled || this.running) return;
      this.running = false;
      this.startMusic();
    }, 480);
  }

  scheduleNextNote(delay) {
    if (this.noteTimer) clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => {
      if (!this.enabled || !this.ctx) return;
      this.playAmbientNote();
      this.scheduleNextNote(4200 + Math.random() * 5200);
    }, delay);
  }

  playAmbientNote() {
    const mood = MOODS[this.chapterIndex];
    const index = Math.floor(Math.random() * mood.scale.length);
    const octave = Math.random() < 0.25 ? 12 : 0;
    const frequency = mood.root * ratio(mood.scale[index] + octave);
    const now = this.ctx.currentTime + 0.05;
    this.pluck(frequency, now, 5.4, 0.045, this.musicBus);
    if (Math.random() < 0.35) {
      this.pluck(frequency / 2, now + 0.15, 6.2, 0.018, this.musicBus);
    }
  }

  pluck(frequency, when, duration, peak, destination, type = 'sine') {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, when);
    osc.detune.value = (Math.random() - 0.5) * 6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(3400, frequency * 4.4 + 900), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, frequency * 1.5), when + duration);

    osc.connect(gain);
    gain.connect(filter);
    filter.connect(destination);
    osc.start(when);
    osc.stop(when + duration + 0.1);
  }

  chime(kind = 'step') {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + 0.02;
    const mood = MOODS[this.chapterIndex];
    const patterns = {
      step: [7],
      rotate: [4, 2],
      shard: [7, 12, 16],
      chapter: [0, 4, 7, 12, 16],
      back: [7, 4],
      error: [-1],
      start: [0, 7, 12],
    };
    const notes = patterns[kind] ?? patterns.step;
    notes.forEach((semitones, index) => {
      const frequency = mood.root * ratio(semitones + 12);
      this.pluck(
        frequency,
        now + index * (kind === 'rotate' ? 0.11 : 0.09),
        kind === 'rotate' ? 1.1 : 1.6,
        kind === 'step' ? 0.016 : kind === 'chapter' ? 0.038 : 0.025,
        this.sfxBus,
        kind === 'rotate' ? 'triangle' : 'sine',
      );
    });
  }
}

export const audio = new MoonAudio();
