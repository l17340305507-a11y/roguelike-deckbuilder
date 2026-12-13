// Synthesised sound for Tidebound Sigils: every effect is a few
// oscillators and filtered noise shaped in WebAudio. No audio files.
// The context is created on the first user gesture, as browsers require.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
  }

  /** Create/resume the context; call from a click or key press. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startAmbient();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** A slow underwater wash: filtered noise breathing in and out. */
  startAmbient() {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.16;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.07;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    lfo.start();
    this.ambientNodes = { source, lfo };
  }

  /** One shaped oscillator note. */
  tone(freq, dur, { type = 'sine', vol = 0.2, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), at + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(vol, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  /** A burst of filtered noise for hits and splashes. */
  noise(dur, { vol = 0.22, freq = 900, q = 0.8, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const at = ctx.currentTime + delay;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(at);
  }

  /** Named effects the game triggers. */
  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'click': this.tone(660, 0.07, { type: 'triangle', vol: 0.1 }); break;
      case 'card': this.noise(0.14, { vol: 0.12, freq: 2400 }); this.tone(520, 0.1, { type: 'triangle', vol: 0.07, slideTo: 780 }); break;
      case 'hit': this.noise(0.16, { vol: 0.26, freq: 700 }); this.tone(150, 0.16, { type: 'sawtooth', vol: 0.12, slideTo: 70 }); break;
      case 'bigHit': this.noise(0.3, { vol: 0.34, freq: 480 }); this.tone(110, 0.32, { type: 'sawtooth', vol: 0.18, slideTo: 48 }); break;
      case 'block': this.tone(320, 0.14, { type: 'square', vol: 0.06 }); this.noise(0.1, { vol: 0.1, freq: 1600 }); break;
      case 'hurt': this.tone(220, 0.22, { type: 'sawtooth', vol: 0.14, slideTo: 110 }); break;
      case 'poison': this.tone(480, 0.3, { type: 'sine', vol: 0.1, slideTo: 190 }); break;
      case 'power': [392, 523, 659].forEach((f, i) => this.tone(f, 0.34, { type: 'triangle', vol: 0.12, delay: i * 0.09 })); break;
      case 'coin': this.tone(1180, 0.09, { type: 'square', vol: 0.05 }); this.tone(1560, 0.16, { type: 'square', vol: 0.05, delay: 0.07 }); break;
      case 'potion': this.tone(340, 0.24, { type: 'sine', vol: 0.12, slideTo: 720 }); this.noise(0.18, { vol: 0.06, freq: 1100 }); break;
      case 'death': this.tone(300, 0.5, { type: 'triangle', vol: 0.14, slideTo: 60 }); this.noise(0.42, { vol: 0.16, freq: 500 }); break;
      case 'victory': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.5, { type: 'triangle', vol: 0.13, delay: i * 0.13 })); break;
      case 'defeat': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.62, { type: 'triangle', vol: 0.13, delay: i * 0.2 })); break;
      case 'turn': this.noise(0.2, { vol: 0.08, freq: 800 }); break;
      case 'error': this.tone(170, 0.14, { type: 'square', vol: 0.07 }); break;
      default: break;
    }
  }
}
