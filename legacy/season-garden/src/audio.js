/**
 * 不使用任何音频文件的环境音：低音铺底 + 五声音阶的轻柔拨弦。
 * 必须在用户手势中调用 enable()，以满足浏览器的自动播放策略。
 */
const SEASON_MOODS = [
  { root: 261.63, scale: [0, 2, 4, 7, 9, 12, 14, 16], drone: [130.81, 196.0, 261.63] }, // 春：C 大调五声
  { root: 293.66, scale: [0, 2, 4, 7, 9, 12, 14, 16], drone: [146.83, 220.0, 293.66] }, // 夏：D 大调五声
  { root: 220.0, scale: [0, 3, 5, 7, 10, 12, 15, 17], drone: [110.0, 164.81, 220.0] }, // 秋：A 小调五声
  { root: 196.0, scale: [0, 2, 4, 7, 9, 12, 14, 16], drone: [98.0, 146.83, 196.0] }, // 冬：G 大调五声
];

function midiRatio(semitones) {
  return 2 ** (semitones / 12);
}

class GardenAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.running = false;
    this.seasonIndex = 0;
    this.output = null;
    this.musicBus = null;
    this.sfxBus = null;
    this.delay = null;
    this.drones = [];
    this.noteTimer = null;
    this.visibilityBound = false;
  }

  get supported() {
    return Boolean(globalThis.AudioContext || globalThis.webkitAudioContext);
  }

  _ensureContext() {
    if (!this.supported) return false;
    if (this.ctx) return true;

    const AudioCtor = globalThis.AudioContext || globalThis.webkitAudioContext;
    const ctx = new AudioCtor();
    this.ctx = ctx;

    this.output = ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(ctx.destination);

    // 一点点延迟混响，让拨弦像落在空旷的院子里。
    this.delay = ctx.createDelay(1.0);
    this.delay.delayTime.value = 0.36;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.26;
    const wet = ctx.createGain();
    wet.gain.value = 0.26;
    this.delay.connect(feedback);
    feedback.connect(this.delay);
    this.delay.connect(wet);
    wet.connect(this.output);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 1;
    this.musicBus.connect(this.output);
    this.musicBus.connect(this.delay);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 1;
    this.sfxBus.connect(this.output);

    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) {
          if (this.ctx.state === 'running') this.ctx.suspend();
        } else if (this.enabled && this.ctx.state === 'suspended') {
          this.ctx.resume();
        }
      });
    }

    return true;
  }

  async enable() {
    if (!this.supported) return false;
    this.enabled = true;
    if (!this._ensureContext()) return false;
    try {
      await this.ctx.resume();
    } catch (error) {
      // 某些浏览器会因为没有手势而拒绝，保持安静即可。
      console.warn('环境音暂时无法开始：', error);
    }
    this._startMusic();
    return true;
  }

  disable() {
    this.enabled = false;
    this._stopMusic(true);
  }

  async setEnabled(on) {
    if (on) return this.enable();
    this.disable();
    return true;
  }

  setSeason(index) {
    if (!Number.isInteger(index) || index === this.seasonIndex) return;
    this.seasonIndex = Math.max(0, Math.min(SEASON_MOODS.length - 1, index));
    if (this.enabled) this._restartMusic();
  }

  _startMusic() {
    if (!this.ctx || this.running) return;
    this.running = true;
    const now = this.ctx.currentTime;
    const mood = SEASON_MOODS[this.seasonIndex];

    this.output.gain.cancelScheduledValues(now);
    this.output.gain.setValueAtTime(Math.max(0.0001, this.output.gain.value), now);
    this.output.gain.exponentialRampToValueAtTime(0.6, now + 1.4);
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(1, now);

    // 三层的低频铺底：根音、五度、八度，音量会缓慢呼吸。
    mood.drone.forEach((frequency, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = frequency;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.018 / (1 + i * 0.35);

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.05 + i * 0.017;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.008;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      osc.connect(gain);
      gain.connect(this.musicBus);
      osc.start(now);
      lfo.start(now);
      this.drones.push({ osc, lfo, gain });
    });

    this._scheduleNextNote(2600);
  }

  _stopMusic(suspend = false) {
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
      this.musicBus.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    }
    if (this.output) {
      this.output.gain.cancelScheduledValues(now);
      this.output.gain.setValueAtTime(this.output.gain.value, now);
      this.output.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
    }
    const drones = this.drones;
    this.drones = [];
    for (const { osc, lfo, gain } of drones) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
        osc.stop(now + 0.85);
        lfo.stop(now + 0.85);
      } catch {
        // 已经停止的节点不需要再处理。
      }
    }
    if (suspend) {
      // 延迟挂起，避免淡出时被截断；同时保证再次开启能恢复。
      setTimeout(() => {
        if (!this.enabled && this.ctx && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 1200);
    }
  }

  _restartMusic() {
    this._stopMusic(false);
    setTimeout(() => {
      if (!this.enabled || this.running) return;
      this.running = false;
      this._startMusic();
    }, 450);
  }

  _scheduleNextNote(delayMs) {
    if (this.noteTimer) clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => {
      if (!this.enabled || !this.ctx) return;
      this._playSeasonNote();
      const pause = 3800 + Math.random() * 4600;
      this._scheduleNextNote(pause);
    }, delayMs);
  }

  _playSeasonNote() {
    const mood = SEASON_MOODS[this.seasonIndex];
    const choices = [0, 2, 3, 4, 5, 6, 7];
    const pick = choices[Math.floor(Math.random() * choices.length)];
    const octave = Math.random() < 0.25 ? 12 : 0;
    const frequency = mood.root * midiRatio(mood.scale[pick] + octave);
    const now = this.ctx.currentTime + 0.05;

    this._pluck(frequency, now, 4.6, 0.055, this.musicBus);
    // 偶尔加入一根比主音低八度的轻音，像远处的回声。
    if (Math.random() < 0.4) {
      this._pluck(frequency / 2, now + 0.12, 5.4, 0.022, this.musicBus);
    }
  }

  _pluck(frequency, when, duration, peak, destination, type = 'sine') {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, when);
    osc.detune.value = (Math.random() - 0.5) * 7;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(peak, when + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4200, frequency * 5 + 900), when);
    filter.frequency.exponentialRampToValueAtTime(Math.max(450, frequency * 1.6), when + duration);

    osc.connect(gain);
    gain.connect(filter);
    filter.connect(destination);
    osc.start(when);
    osc.stop(when + duration + 0.1);
  }

  /** 种植、移栽、完成订单时的轻巧提示音，不依赖环境音开关之外的音量。 */
  chime(kind = 'plant') {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime + 0.02;
    const mood = SEASON_MOODS[this.seasonIndex];
    const patterns = {
      plant: [7, 12],
      move: [4, 7],
      complete: [0, 4, 7, 12],
      reset: [7, 4],
      error: [-2],
      season: [0, 4, 7, 12, 16],
    };
    const offsets = patterns[kind] ?? patterns.plant;
    offsets.forEach((offset, i) => {
      const frequency = mood.root * 1.5 * midiRatio(offset);
      this._pluck(frequency, now + i * 0.09, 1.3, kind === 'complete' ? 0.045 : 0.032, this.sfxBus, 'sine');
    });
  }
}

export const audio = new GardenAudio();
