import type { Rarity } from '../types';

/**
 * Web Audio API 程序化电竞球星卡音效合成器（零外部音频素材依赖）
 * 包含：撕箔音效、Walkout 逐层线索低音鼓点、金转彩反转脉冲、神话降临和弦、翻牌与升级提示
 */
class SoundEngine {
  enabled = true;
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // ignore autoplay resume error
      });
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    endFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  private playNoise(duration: number, volume: number, highpassHz: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / sampleCount, 1.4);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(highpassHz, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
  }

  playTearTick(progress: number): void {
    const pitch = 1400 + progress * 1800;
    this.playNoise(0.045, 0.08, pitch);
    this.playTone(320 + progress * 240, 0.04, 'triangle', 0.04);
  }

  playTear(highTier = false): void {
    this.playNoise(0.22, 0.16, 1200);
    this.playTone(highTier ? 160 : 190, 0.24, 'sawtooth', 0.07, 0, highTier ? 520 : 380);
    if (highTier) {
      this.playTone(440, 0.28, 'triangle', 0.07, 0.05, 880);
    }
  }

  playFlip(): void {
    this.playNoise(0.06, 0.07, 2200);
    this.playTone(480, 0.07, 'sine', 0.05, 0, 760);
  }

  /** FIFA Walkout 逐层线索脉冲鼓点 (step: 1=项目, 2=国籍+位置, 3=代表战队) */
  playWalkoutStep(step: 1 | 2 | 3, mythic = false): void {
    const baseSub = step === 1 ? 72 : step === 2 ? 84 : 98;
    const chime = step === 1 ? 392 : step === 2 ? 493.88 : 587.33;
    // 体育馆低频重击
    this.playTone(baseSub * 1.4, 0.24, 'sine', 0.18, 0, baseSub * 0.65);
    this.playTone(baseSub, 0.16, 'triangle', 0.09, 0.01, baseSub * 0.8);
    // 金属提示音
    this.playTone(chime, 0.22, 'triangle', 0.08, 0.02);
    if (mythic) {
      this.playTone(chime * 1.5, 0.28, 'sine', 0.06, 0.04);
    }
  }

  /** 金转彩 / 异变脉冲 */
  playFakeoutShift(): void {
    this.playTone(220, 0.18, 'sawtooth', 0.1, 0, 880);
    this.playTone(523.25, 0.28, 'triangle', 0.11, 0.07, 1046.5);
    this.playNoise(0.14, 0.12, 3000, 0.04);
  }

  playSuspense(rarity: Rarity): void {
    if (rarity === 'R' || rarity === 'SR') {
      this.playTone(330, 0.2, 'triangle', 0.06, 0, 440);
      return;
    }
    const base = rarity === 'SSR' ? 146.83 : rarity === 'UR' ? 174.61 : 130.81;
    this.playTone(base, 0.42, 'sawtooth', 0.07, 0, base * 1.25);
    this.playTone(base * 2, 0.42, 'triangle', 0.06, 0.04, base * 2.5);
  }

  playReveal(rarity: Rarity): void {
    if (rarity === 'N' || rarity === 'UC') {
      this.playTone(520, 0.09, 'sine', 0.045);
      return;
    }
    if (rarity === 'R') {
      this.playTone(523.25, 0.14, 'triangle', 0.07);
      this.playTone(659.25, 0.18, 'triangle', 0.07, 0.06);
      return;
    }
    if (rarity === 'SR') {
      [523.25, 659.25, 783.99].forEach((f, idx) => {
        this.playTone(f, 0.22, 'triangle', 0.075, idx * 0.055);
      });
      return;
    }
    if (rarity === 'SSR') {
      this.playTone(110, 0.35, 'sine', 0.16, 0, 55);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.playTone(f, 0.38, 'triangle', 0.09, idx * 0.05);
      });
      return;
    }
    // UR / SP / SSP 殿堂级大爆发和弦
    this.playTone(98, 0.48, 'sine', 0.2, 0, 46);
    this.playNoise(0.24, 0.13, 2400);
    const notes =
      rarity === 'SSP'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.55, 'triangle', 0.09, idx * 0.045);
    });
  }

  playCraftUpgrade(): void {
    [587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
      this.playTone(f, 0.26, 'sine', 0.08, idx * 0.05);
    });
  }

  playLevelUp(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.28, 'triangle', 0.085, idx * 0.07);
    });
  }

  playChestOpen(): void {
    this.playNoise(0.14, 0.1, 1800);
    [392, 523.25, 659.25, 783.99].forEach((f, idx) => {
      this.playTone(f, 0.32, 'triangle', 0.09, idx * 0.06);
    });
  }

  /** 领取卡包入库清脆音效 */
  playPackClaim(count = 1): void {
    this.playNoise(0.08, 0.07, 2600);
    const notes = count >= 3 ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((f, idx) => {
      this.playTone(f, 0.19, 'triangle', 0.075, idx * 0.045);
    });
  }
}

export const sound = new SoundEngine();
