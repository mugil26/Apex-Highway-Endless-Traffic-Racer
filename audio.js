/**
 * Web Audio API procedural sound engine for Apex Highway.
 * Generates dash boost sweeps, pitch-escalating coin chimes, near-miss whooshes,
 * and impact crash cues directly in the browser, wired to player sound settings.
 */

const COIN_SCALE_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51,// E6
  1567.98,// G6
  1760.0, // A6
  2093.0, // C7
];

export class SoundEngine {
  constructor(getSettings) {
    this.getSettings = getSettings;
    this.ctx = null;
    this.noiseBuffer = null;
    this.lastCurbCueAt = 0;
  }

  #ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => { });
    }
    if (!this.noiseBuffer) {
      this.noiseBuffer = this.#createNoiseBuffer(this.ctx);
    }
    return this.ctx;
  }

  unlock() {
    const settings = this.getSettings();
    if (!settings.soundEnabled) return;
    this.#ensureContext();
  }

  #createNoiseBuffer(ctx) {
    const length = ctx.sampleRate * 1.0;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  #canPlay(toggleKey) {
    const settings = this.getSettings();
    if (!settings || !settings.soundEnabled) return false;
    if (toggleKey && settings[toggleKey] === false) return false;
    return true;
  }

  /**
   * Dash Boost cue: filtered wind whoosh + rising turbine sweep + sub punch.
   */
  playDashBoost() {
    if (!this.#canPlay('boostSfx')) return;
    const ctx = this.#ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Filtered noise whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(1.8, now);
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.16);
    filter.frequency.exponentialRampToValueAtTime(620, now + 0.44);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.001, now);
    noiseGain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.48);

    // 2. Turbine pitch sweep
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.42);

    const oscFilter = ctx.createBiquadFilter();
    oscFilter.type = 'lowpass';
    oscFilter.frequency.setValueAtTime(1400, now);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.43);

    osc.connect(oscFilter);
    oscFilter.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);

    // 3. Sub kick thump
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.18);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.21);
  }

  /**
   * Coin pickup chime with pitch escalation across consecutive coin combos.
   * @param {number} comboIndex 0-based streak count
   */
  playCoinPing(comboIndex = 0) {
    if (!this.#canPlay('coinSfx')) return;
    const ctx = this.#ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clampedIndex = Math.max(0, Math.min(COIN_SCALE_HZ.length - 1, Math.floor(comboIndex)));
    const baseFreq = COIN_SCALE_HZ[clampedIndex];

    // Primary metallic bell tone
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(baseFreq, now);

    const gain1 = ctx.createGain();
    gain1.gain.setValueAtTime(0.001, now);
    gain1.gain.linearRampToValueAtTime(0.18, now + 0.01);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.23);

    // Upper shimmer harmonic delayed slightly for classic coin sparkle
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 1.5, now + 0.035);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.001, now + 0.035);
    gain2.gain.linearRampToValueAtTime(0.12, now + 0.05);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.035);
    osc2.stop(now + 0.25);
  }

  /**
   * Crash impact cue: heavy chassis thud + metallic crunch + descending resonance.
   */
  playImpact() {
    if (!this.#canPlay('impactSfx')) return;
    const ctx = this.#ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Heavy low body impact
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(140, now);
    thud.frequency.exponentialRampToValueAtTime(28, now + 0.36);

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.36, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.4);

    // 2. Crunchy debris noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.42);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.3, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(lp);
    lp.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.46);

    // 3. Metallic scrape clang
    const clang = ctx.createOscillator();
    clang.type = 'square';
    clang.frequency.setValueAtTime(275, now);
    clang.frequency.exponentialRampToValueAtTime(75, now + 0.22);

    const clangGain = ctx.createGain();
    clangGain.gain.setValueAtTime(0.09, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    clang.connect(clangGain);
    clangGain.connect(ctx.destination);
    clang.start(now);
    clang.stop(now + 0.25);
  }

  /**
   * Light curb rumble tick when brushing the red/white shoulder curbs.
   */
  playCurbBump() {
    if (!this.#canPlay('impactSfx')) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCurbCueAt < 110) return;
    this.lastCurbCueAt = nowMs;

    const ctx = this.#ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Subtle high-speed air pass cue for near misses.
   */
  playNearMiss() {
    if (!this.#canPlay('boostSfx')) return;
    const ctx = this.#ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(3.2, now);
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.17);
  }

  /**
   * Crisp UI feedback click.
   */
  playUiClick() {
    if (!this.#canPlay(null)) return;
    const ctx = this.#ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
}
