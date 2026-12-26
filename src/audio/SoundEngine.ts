// ============================================================================
// 纯 Web Audio API 音效与五声音阶校园 Lo-Fi 背景音乐引擎
// 零外部音频资源，无 AudioContext 环境安全降级
// ============================================================================

import type { EngineEvent, SceneId } from '../engine/types';

export type SfxKind = Extract<EngineEvent, { type: 'SFX' }>['sfx'];

interface AudioPrefs {
  bgmVolume: number;
  sfxVolume: number;
  muted: boolean;
}

const STORAGE_KEY = 'chalk-and-years-audio-v1';

// 各场景温柔的五声音阶/Lo-Fi 和弦进行 (MIDI 频率转换)
const SCENE_PALETTES: Record<
  SceneId,
  {
    tempoMs: number;
    chords: number[][];
    melody: number[];
    wave: OscillatorType;
    filterHz: number;
    gainScale: number;
  }
> = {
  // 明亮温暖的 Rhodes 电钢琴（教室）
  classroom: {
    tempoMs: 1120,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
    melody: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0],
    wave: 'triangle',
    filterHz: 1150,
    gainScale: 0.9,
  },
  // 平静的原声吉他感（办公室）
  office: {
    tempoMs: 1320,
    chords: [
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 293.66, 349.23], // G7
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
    ],
    melody: [440.0, 523.25, 587.33, 659.25, 523.25, 440.0, 392.0, 440.0],
    wave: 'sine',
    filterHz: 920,
    gainScale: 0.8,
  },
  // 轻盈清透的风铃与草坪气息（操场）
  courtyard: {
    tempoMs: 980,
    chords: [
      [261.63, 329.63, 392.0, 587.33], // Cadd9
      [196.0, 293.66, 392.0, 493.88],  // Gmaj
      [220.0, 261.63, 329.63, 523.25], // Am7
      [174.61, 261.63, 329.63, 440.0], // Fmaj7
    ],
    melody: [659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 523.25, 659.25],
    wave: 'sine',
    filterHz: 1650,
    gainScale: 0.72,
  },
  // 暮色温馨八音盒（家）
  home: {
    tempoMs: 1480,
    chords: [
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 233.08, 293.66, 349.23], // Gm7
      [174.61, 220.0, 261.63, 349.23], // Fmaj
      [261.63, 329.63, 392.0, 440.0],  // C6
    ],
    melody: [466.16, 523.25, 587.33, 523.25, 440.0, 392.0, 349.23, 440.0],
    wave: 'sine',
    filterHz: 1050,
    gainScale: 0.85,
  },
};

function loadPrefs(): AudioPrefs {
  const defaults: AudioPrefs = { bgmVolume: 0.28, sfxVolume: 0.6, muted: false };
  try {
    if (typeof localStorage === 'undefined') return defaults;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      bgmVolume: typeof parsed.bgmVolume === 'number' ? Math.max(0, Math.min(1, parsed.bgmVolume)) : defaults.bgmVolume,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : defaults.sfxVolume,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return defaults;
  }
}

function savePrefs(prefs: AudioPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // 忽略受限环境写入错误
  }
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private prefs: AudioPrefs = loadPrefs();
  private scene: SceneId = 'classroom';
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private bgmWanted = false;
  private listenersAttached = false;

  constructor() {
    this.attachUnlockListeners();
  }

  private attachUnlockListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined') return;
    this.listenersAttached = true;
    const unlock = () => {
      this.ensureContext();
      if (this.bgmWanted && !this.bgmTimer) {
        this.startBgmLoop();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.bgmGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.bgmGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.applyGains();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private applyGains(): void {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.prefs.muted ? 0 : 1, now, 0.03);
    this.bgmGain.gain.setTargetAtTime(this.prefs.bgmVolume * 0.24, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(this.prefs.sfxVolume * 0.55, now, 0.03);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public get bgmVolume(): number {
    return this.prefs.bgmVolume;
  }

  public get sfxVolume(): number {
    return this.prefs.sfxVolume;
  }

  public get muted(): boolean {
    return this.prefs.muted;
  }

  public setBgmVolume(vol: number): void {
    this.prefs.bgmVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.28));
    savePrefs(this.prefs);
    this.applyGains();
  }

  public setSfxVolume(vol: number): void {
    this.prefs.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.6));
    savePrefs(this.prefs);
    this.applyGains();
  }

  public setMuted(muted: boolean): void {
    this.prefs.muted = muted;
    savePrefs(this.prefs);
    this.applyGains();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.prefs.muted);
    return this.prefs.muted;
  }

  public unlock(): void {
    this.ensureContext();
    if (this.bgmWanted && !this.bgmTimer) {
      this.startBgmLoop();
    }
  }

  public setScene(scene: SceneId): void {
    if (this.scene === scene) return;
    this.scene = scene;
    if (this.bgmTimer) {
      this.stopBgmLoop();
      this.startBgmLoop();
    }
  }

  public startBgm(scene?: SceneId): void {
    if (scene) this.scene = scene;
    this.bgmWanted = true;
    if (!this.ensureContext()) return;
    this.startBgmLoop();
  }

  public stopBgm(): void {
    this.bgmWanted = false;
    this.stopBgmLoop();
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private startBgmLoop(): void {
    this.stopBgmLoop();
    const palette = SCENE_PALETTES[this.scene];
    const playStep = () => {
      if (!this.ctx || !this.bgmGain || this.ctx.state !== 'running' || this.prefs.muted || this.prefs.bgmVolume <= 0.001) {
        return;
      }
      const now = this.ctx.currentTime;
      const chordIdx = Math.floor(this.bgmStep / 2) % palette.chords.length;
      const chord = palette.chords[chordIdx] ?? palette.chords[0];

      // 偶数拍弹奏温暖和弦垫音
      if (this.bgmStep % 2 === 0 && chord) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = palette.filterHz;
        filter.connect(this.bgmGain);

        for (let i = 0; i < chord.length; i++) {
          const freq = chord[i];
          if (!freq) continue;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = palette.wave;
          osc.frequency.setValueAtTime(freq, now + i * 0.03);
          const peak = 0.08 * palette.gainScale;
          gain.gain.setValueAtTime(0.0001, now + i * 0.03);
          gain.gain.exponentialRampToValueAtTime(peak, now + i * 0.03 + 0.09);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + (palette.tempoMs / 1000) * 1.92);
          osc.connect(gain);
          gain.connect(filter);
          osc.start(now + i * 0.03);
          osc.stop(now + (palette.tempoMs / 1000) * 2.0);
        }
      }

      // 偶发五声音阶轻柔旋律音符，留出呼吸感
      if (this.bgmStep % 4 === 1 || this.bgmStep % 4 === 3) {
        const melFreq = palette.melody[(this.bgmStep * 3) % palette.melody.length];
        if (melFreq) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = this.scene === 'home' || this.scene === 'courtyard' ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(melFreq, now);
          const peak = (this.scene === 'home' ? 0.065 : 0.05) * palette.gainScale;
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.exponentialRampToValueAtTime(peak, now + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + (this.scene === 'home' ? 1.5 : 0.95));
          osc.connect(gain);
          gain.connect(this.bgmGain);
          osc.start(now);
          osc.stop(now + 1.6);
        }
      }

      this.bgmStep = (this.bgmStep + 1) % 64;
    };

    playStep();
    this.bgmTimer = setInterval(playStep, palette.tempoMs);
  }

  /** 播放对应事件音效 */
  public play(kind: SfxKind): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.prefs.muted || this.prefs.sfxVolume <= 0.001) return;
    if (ctx.state === 'suspended') return;
    try {
      this.sfx(kind);
    } catch {
      // 安全降级，避免音频异常中断游戏流程
    }
  }

  public sfx(kind: SfxKind): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.prefs.muted || this.prefs.sfxVolume <= 0.001) return;
    const now = ctx.currentTime;

    switch (kind) {
      case 'bell': {
        // 温暖怀旧的校园上课铃：双音铜铃谐波
        const ringAt = (offset: number, baseFreq: number) => {
          [1, 2.0, 3.01].forEach((mult, idx) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = idx === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(baseFreq * mult, now + offset);
            const amp = idx === 0 ? 0.24 : idx === 1 ? 0.08 : 0.04;
            g.gain.setValueAtTime(0.0001, now + offset);
            g.gain.exponentialRampToValueAtTime(amp, now + offset + 0.012);
            g.gain.exponentialRampToValueAtTime(0.0001, now + offset + (idx === 0 ? 1.15 : 0.6));
            osc.connect(g);
            g.connect(this.sfxGain!);
            osc.start(now + offset);
            osc.stop(now + offset + 1.2);
          });
        };
        ringAt(0, 659.25);
        ringAt(0.28, 783.99);
        ringAt(0.56, 1046.5);
        break;
      }
      case 'chalk': {
        // 粉笔书写黑板的细碎沙沙声
        for (let i = 0; i < 3; i++) {
          const src = ctx.createBufferSource();
          src.buffer = this.getNoiseBuffer(ctx);
          const filter = ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.setValueAtTime(2200 + i * 350, now + i * 0.08);
          filter.Q.value = 3.2;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, now + i * 0.08);
          g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.08 + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.075);
          src.connect(filter);
          filter.connect(g);
          g.connect(this.sfxGain);
          src.start(now + i * 0.08);
          src.stop(now + i * 0.08 + 0.09);
        }
        break;
      }
      case 'paper': {
        // 翻阅教案/试卷纸张声
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1400, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.16);
        break;
      }
      case 'wechat': {
        // 清脆双音消息提醒
        this.tone(ctx, 'sine', 880, 0, 0.09, 0.14);
        this.tone(ctx, 'sine', 1318.5, 0.075, 0.16, 0.12);
        break;
      }
      case 'click': {
        this.tone(ctx, 'triangle', 540, 0, 0.055, 0.09, 320);
        break;
      }
      case 'coin': {
        this.tone(ctx, 'sine', 987.77, 0, 0.1, 0.14);
        this.tone(ctx, 'sine', 1318.5, 0.06, 0.24, 0.15);
        break;
      }
      case 'card': {
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1600, now);
        filter.frequency.exponentialRampToValueAtTime(3400, now + 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(0.15, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.1);
        this.tone(ctx, 'triangle', 420, 0, 0.06, 0.07, 680);
        break;
      }
      case 'warn': {
        this.tone(ctx, 'triangle', 320, 0, 0.14, 0.16, 260);
        this.tone(ctx, 'triangle', 260, 0.14, 0.2, 0.15, 220);
        break;
      }
      case 'fanfare': {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(ctx, 'triangle', f, i * 0.085, 0.36, 0.16);
        });
        break;
      }
      case 'promote': {
        [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(ctx, 'triangle', f, i * 0.09, 0.42, 0.17);
          this.tone(ctx, 'sine', f * 1.5, i * 0.09 + 0.02, 0.26, 0.05);
        });
        break;
      }
      case 'graduate': {
        const notes = [523.25, 659.25, 783.99, 659.25, 880.0, 1046.5];
        notes.forEach((f, i) => {
          this.tone(ctx, 'sine', f, i * 0.11, i === notes.length - 1 ? 0.85 : 0.38, 0.18);
          this.tone(ctx, 'triangle', f * 0.5, i * 0.11, 0.34, 0.07);
        });
        break;
      }
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    offsetSec: number,
    durationSec: number,
    volume: number,
    endFreq?: number
  ): void {
    if (!this.sfxGain) return;
    const now = ctx.currentTime + offsetSec;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }
}

export const soundEngine = new SoundEngine();
