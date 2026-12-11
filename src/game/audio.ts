const STORAGE_SFX_KEY = 'waitamin_sfx_v1';
const STORAGE_VOICE_KEY = 'waitamin_voice_v1';

class WaterArcadeAudio {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private voiceEnabled = true;
  private lastVoiceAt = 0;

  constructor() {
    try {
      const savedSfx = localStorage.getItem(STORAGE_SFX_KEY);
      const savedVoice = localStorage.getItem(STORAGE_VOICE_KEY);
      if (savedSfx !== null) this.sfxEnabled = savedSfx === '1';
      if (savedVoice !== null) this.voiceEnabled = savedVoice === '1';
    } catch {
      // Ignore storage access restrictions
    }
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  public toggleSfx(): boolean {
    this.sfxEnabled = !this.sfxEnabled;
    try {
      localStorage.setItem(STORAGE_SFX_KEY, this.sfxEnabled ? '1' : '0');
    } catch {
      // Ignore
    }
    if (this.sfxEnabled) this.playClick();
    return this.sfxEnabled;
  }

  public toggleVoice(): boolean {
    this.voiceEnabled = !this.voiceEnabled;
    try {
      localStorage.setItem(STORAGE_VOICE_KEY, this.voiceEnabled ? '1' : '0');
    } catch {
      // Ignore
    }
    if (!this.voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    } else if (this.voiceEnabled) {
      this.speak('Water gun ready!', { pitch: 1.12, rate: 1.24, force: true });
    }
    return this.voiceEnabled;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public speak(
    text: string,
    opts?: { pitch?: number; rate?: number; cooldownMs?: number; force?: boolean }
  ): void {
    if (!this.voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const now = performance.now();
    const cooldown = opts?.cooldownMs ?? 1200;
    if (!opts?.force && now - this.lastVoiceAt < cooldown) return;
    this.lastVoiceAt = now;

    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/[?!.]+$/g, '');
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'en-US';
      u.pitch = opts?.pitch ?? 1.0 + Math.random() * 0.24;
      u.rate = opts?.rate ?? 1.22 + Math.random() * 0.14;
      u.volume = 0.86;
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore speech synthesis errors
    }
  }

  private getContext(): AudioContext | null {
    if (!this.sfxEnabled) return null;
    this.unlock();
    return this.ctx;
  }

  public playClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(800, t + 0.045);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.15, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public playPop(combo = 1): void {
    this.playStrike(Math.max(1, combo % 7));
  }

  public playJump(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(540, t + 0.11);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  /** Pressurized bubbly water-gun squirt! */
  public playSquirt(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    // Short filtered splash spray noise
    const len = Math.floor(ctx.sampleRate * 0.065);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(1100 * jitter, t);
    bp.frequency.exponentialRampToValueAtTime(2400 * jitter, t + 0.055);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.13, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(t);

    // Quick wet bubble chirp
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(720 * jitter, t + 0.055);
    oGain.gain.setValueAtTime(0.09, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(oGain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  /** Ascending hollow water bloop as enemy inflates into a giant bubble (1..4). */
  public playBubbleSwell(level: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const base = 260 + Math.min(4, level) * 105;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38, t + 0.085);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.19, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.12);

    if (level >= 4) {
      // Crisp celebratory shimmer ping when fully trapped in a kickable ball
      const chime = ctx.createOscillator();
      const cGain = ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(987.77, t + 0.03);
      chime.frequency.setValueAtTime(1318.51, t + 0.085);
      cGain.gain.setValueAtTime(0.001, t + 0.03);
      cGain.gain.linearRampToValueAtTime(0.16, t + 0.04);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      chime.connect(cGain).connect(ctx.destination);
      chime.start(t + 0.03);
      chime.stop(t + 0.24);
    }
  }

  public playKick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.12);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.32, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playBounce(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(185, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.065);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playStrike(chain: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [392, 440, 493.88, 587.33, 659.25, 783.99, 987.77];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, chain - 1))];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.4, t + 0.055);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.15);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.24, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);

    if (chain >= 3) {
      this.playMemeBoom(0.65);
    }
  }

  public playBubbleBurst(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.14);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1900, t);
    lp.frequency.exponentialRampToValueAtTime(420, t + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.145);
    noise.connect(lp).connect(gain).connect(ctx.destination);
    noise.start(t);
  }

  public playMemeBoom(intensity = 0.8): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.28 * intensity, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.29);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.31);
  }

  public playPickup(isUpgrade: boolean): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const seq = isUpgrade ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t + i * 0.045;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.17, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  public playStageClear(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const seq = [523.25, 659.25, 783.99, 659.25, 1046.5];
    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t + i * 0.075;
      const dur = i === seq.length - 1 ? 0.38 : 0.12;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }

  public playHurt(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.linearRampToValueAtTime(88, t + 0.24);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(lp).connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public playGameOver(isNewBest: boolean): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const seq = isNewBest ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13, 261.63];
    seq.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t + i * 0.095;
      const dur = i === seq.length - 1 ? 0.42 : 0.14;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }
}

export const audio = new WaterArcadeAudio();
