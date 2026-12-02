/**
 * Procedural 15-second Web Audio API cinematic soundtrack for the Influ brand intro:
 * - Deep cinematic cosmic bass & orchestral fifths pad (0s–15s)
 * - Rising filtered cosmic energy whoosh into logo convergence (3.2s–8.2s)
 * - Emblem emergence sub-drop & harmonic pulse (8.2s)
 * - Light-sweep crystalline chime (12.2s)
 * - Powerful cinematic final impact hit (13.5s)
 */
export class IntroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private startedAt = 0;
  private isMuted = false;
  private isDisposed = false;
  private nodesToStop: Array<{ stop: (when?: number) => void }> = [];

  public get state(): AudioContextState | 'uninitialized' {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  public async startOrResume(offsetSeconds = 0): Promise<boolean> {
    if (this.isDisposed) return false;
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.75;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.25;

      this.masterGain.connect(compressor);
      compressor.connect(this.ctx.destination);

      this.scheduleScore(Math.max(0, Math.min(14.5, offsetSeconds)));
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return false;
      }
    }
    return this.ctx.state === 'running';
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.75, this.ctx.currentTime, 0.05);
    }
  }

  private createImpulseReverb(ctx: AudioContext, seconds = 3.0, decay = 2.6): ConvolverNode {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  private scheduleScore(offset: number) {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.startedAt = now - offset;

    const reverb = this.createImpulseReverb(ctx, 3.2, 2.4);
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.38;
    reverb.connect(wetGain);
    wetGain.connect(this.masterGain);

    const dryBus = this.masterGain;
    const t = (sec: number) => Math.max(now, this.startedAt + sec);

    // 1. Deep Cosmic Sub Bass Drone (A1 = 55Hz) + Octave Warmth (110Hz)
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(160, t(0));
    bassFilter.frequency.exponentialRampToValueAtTime(520, t(8.2));
    bassFilter.frequency.exponentialRampToValueAtTime(980, t(13.5));
    bassFilter.frequency.exponentialRampToValueAtTime(220, t(15.0));

    const bassGain = ctx.createGain();
    bassGain.gain.setValueAtTime(0.001, t(0));
    bassGain.gain.linearRampToValueAtTime(0.32, t(2.2));
    bassGain.gain.linearRampToValueAtTime(0.42, t(13.4));
    bassGain.gain.exponentialRampToValueAtTime(0.001, t(15.0));

    bassFilter.connect(bassGain);
    bassGain.connect(dryBus);
    bassGain.connect(reverb);

    for (const [freq, type, detune] of [
      [55, 'sine', 0],
      [55, 'sawtooth', -5],
      [110, 'triangle', 6],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t(0));
      osc.detune.setValueAtTime(detune, t(0));
      osc.connect(bassFilter);
      osc.start(t(0));
      osc.stop(t(15.1));
      this.nodesToStop.push(osc);
    }

    // 2. Futuristic Orchestral Cosmic Strings Pad (A minor / Asus2 -> A major lift on reveal)
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.setValueAtTime(340, t(0));
    padFilter.frequency.exponentialRampToValueAtTime(2600, t(8.5));
    padFilter.frequency.exponentialRampToValueAtTime(3800, t(13.5));
    padFilter.frequency.exponentialRampToValueAtTime(900, t(15.0));

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.001, t(0));
    padGain.gain.linearRampToValueAtTime(0.16, t(3.0));
    padGain.gain.linearRampToValueAtTime(0.24, t(8.4));
    padGain.gain.linearRampToValueAtTime(0.28, t(13.5));
    padGain.gain.exponentialRampToValueAtTime(0.001, t(15.0));

    padFilter.connect(padGain);
    padGain.connect(dryBus);
    padGain.connect(reverb);

    const chordFreqs = [110, 164.81, 220, 246.94, 329.63, 440]; // A2, E3, A3, B3, E4, A4
    chordFreqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, t(0));
      osc.detune.setValueAtTime((idx - 2.5) * 4.5, t(0));
      osc.connect(padFilter);
      osc.start(t(0));
      osc.stop(t(15.1));
      this.nodesToStop.push(osc);
    });

    // 3. Rising Cosmic Energy Whoosh (3.2s -> 8.2s)
    if (offset < 8.2) {
      const noiseLen = Math.floor(ctx.sampleRate * 5.2);
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const nData = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        nData[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;

      const whooshFilter = ctx.createBiquadFilter();
      whooshFilter.type = 'bandpass';
      whooshFilter.Q.value = 2.8;
      whooshFilter.frequency.setValueAtTime(140, t(3.2));
      whooshFilter.frequency.exponentialRampToValueAtTime(2200, t(8.15));

      const whooshGain = ctx.createGain();
      whooshGain.gain.setValueAtTime(0.001, t(3.2));
      whooshGain.gain.exponentialRampToValueAtTime(0.24, t(7.9));
      whooshGain.gain.exponentialRampToValueAtTime(0.001, t(8.35));

      noiseSrc.connect(whooshFilter);
      whooshFilter.connect(whooshGain);
      whooshGain.connect(dryBus);
      whooshGain.connect(reverb);

      const startDelay = Math.max(0, 3.2 - offset);
      const bufOffset = Math.max(0, offset - 3.2);
      noiseSrc.start(now + startDelay, bufOffset);
      noiseSrc.stop(t(8.4));
      this.nodesToStop.push(noiseSrc);
    }

    // 4. Emblem Reveal Sub Drop + Shimmer (8.2s)
    if (offset < 8.5) {
      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(115, t(8.2));
      subOsc.frequency.exponentialRampToValueAtTime(41, t(9.1));

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, t(8.18));
      subGain.gain.linearRampToValueAtTime(0.45, t(8.23));
      subGain.gain.exponentialRampToValueAtTime(0.001, t(9.8));

      subOsc.connect(subGain);
      subGain.connect(dryBus);
      subOsc.start(t(8.18));
      subOsc.stop(t(9.9));
      this.nodesToStop.push(subOsc);
    }

    // 5. Light Sweep Crystalline Accent (12.2s)
    if (offset < 13.0) {
      for (const [sec, freq] of [
        [12.15, 880],
        [12.35, 1318.5],
        [12.55, 1760],
      ] as const) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t(sec));
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t(sec));
        g.gain.linearRampToValueAtTime(0.09, t(sec + 0.08));
        g.gain.exponentialRampToValueAtTime(0.001, t(sec + 1.4));
        osc.connect(g);
        g.connect(reverb);
        osc.start(t(sec));
        osc.stop(t(sec + 1.5));
        this.nodesToStop.push(osc);
      }
    }

    // 6. Final Cinematic Impact (13.5s)
    if (offset < 14.5) {
      const impSub = ctx.createOscillator();
      impSub.type = 'sine';
      impSub.frequency.setValueAtTime(135, t(13.5));
      impSub.frequency.exponentialRampToValueAtTime(36, t(14.35));

      const impGain = ctx.createGain();
      impGain.gain.setValueAtTime(0.001, t(13.48));
      impGain.gain.linearRampToValueAtTime(0.55, t(13.52));
      impGain.gain.exponentialRampToValueAtTime(0.001, t(15.0));

      impSub.connect(impGain);
      impGain.connect(dryBus);
      impGain.connect(reverb);
      impSub.start(t(13.48));
      impSub.stop(t(15.05));
      this.nodesToStop.push(impSub);

      // Final warm A-major brass/bell resolve (A4 + C#5 + E5)
      for (const freq of [440, 554.37, 659.25]) {
        const bell = ctx.createOscillator();
        bell.type = 'triangle';
        bell.frequency.setValueAtTime(freq, t(13.5));
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.001, t(13.5));
        bg.gain.linearRampToValueAtTime(0.08, t(13.54));
        bg.gain.exponentialRampToValueAtTime(0.001, t(15.0));
        bell.connect(bg);
        bg.connect(reverb);
        bell.start(t(13.5));
        bell.stop(t(15.05));
        this.nodesToStop.push(bell);
      }
    }
  }

  public dispose() {
    this.isDisposed = true;
    for (const node of this.nodesToStop) {
      try {
        node.stop();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.nodesToStop = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.masterGain = null;
  }
}
