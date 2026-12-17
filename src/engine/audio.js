// Fully procedural audio: original spy-jazz soundtrack with intensity layers,
// slapstick SFX and gibberish character voices. Zero audio files.
// per-contract music: chord progression (root, voicing), comping hits, melody, tempo, colour
const TRACKS = {
  mission: { bpm: 112, comp: [2, 7, 14], prog: [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [36, [52, 55, 59, 62]], [45, [55, 61, 64, 67]]], mel: [74, -1, -1, 77, -1, 76, -1, 74, 72, -1, 69, -1, -1, 72, -1, -1] },
  hq: { bpm: 96, comp: [0, 6, 11], prog: [[41, [53, 57, 60, 64]], [40, [52, 55, 59, 62]], [38, [50, 53, 57, 60]], [43, [55, 59, 62, 65]]], mel: [72, -1, 69, -1, 67, -1, -1, 64, 65, -1, 67, -1, -1, -1, 60, -1] },
  yacht: { bpm: 120, synth: true, comp: [3, 6, 11, 14], prog: [[45, [57, 60, 64, 67]], [41, [53, 57, 60, 64]], [38, [50, 53, 57, 60]], [40, [52, 56, 59, 62]]], mel: [69, -1, 72, -1, 76, -1, 74, 72, -1, 69, -1, 67, 69, -1, -1, -1] },
  chalet: { bpm: 100, bells: true, comp: [0, 4, 8, 12], prog: [[36, [52, 55, 59, 64]], [45, [57, 60, 64, 67]], [41, [53, 57, 60, 64]], [43, [55, 59, 62, 65]]], mel: [76, -1, 79, -1, -1, 76, 74, -1, 72, -1, 74, -1, 76, -1, -1, -1] },
  tower: { bpm: 116, synth: true, comp: [2, 7, 10, 14], prog: [[46, [58, 62, 65, 69]], [48, [55, 60, 64, 67]], [45, [57, 60, 64, 67]], [38, [53, 57, 60, 62]]], mel: [74, -1, -1, 72, 74, -1, 77, -1, 76, -1, 72, -1, 69, -1, 72, -1] },
};

export class Audio {
  constructor() {
    this.ctx = null; this.enabled = true; this.muted = false; this.sdkMuted = false;
    this.musicVol = 0.5; this.sfxVol = 0.8;
    this.intensity = 0; this.targetIntensity = 0;
    this.track = null; this.step = 0; this.nextTime = 0; this.timer = null;
    this.duck = 1;
  }
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.enabled = false; return; }
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.9;
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master.connect(this.comp); this.comp.connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = this.musicVol; this.music.connect(this.master);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);
    // reverb (short room)
    this.rev = c.createConvolver(); this.rev.buffer = this._impulse(1.4, 2.5);
    this.revGain = c.createGain(); this.revGain.gain.value = 0.18; this.rev.connect(this.revGain); this.revGain.connect(this.master);
    this.noiseBuf = this._noise(2);
    const resume = () => { if (c.state !== 'running') c.resume(); };
    ['pointerdown', 'keydown', 'touchend'].forEach(e => window.addEventListener(e, resume, { passive: true }));
    this._applyMute();
  }
  _impulse(dur, decay) {
    const c = this.ctx, len = c.sampleRate * dur, b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  _noise(dur) {
    const c = this.ctx, len = c.sampleRate * dur, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  setMuted(m) { this.muted = m; this._applyMute(); }
  setMusicVolume(v) { this.musicVol = v * 0.7; if (this.music) this.music.gain.setTargetAtTime(this.musicVol, this.ctx.currentTime, 0.1); }
  setSdkMuted(m) { this.sdkMuted = m; this._applyMute(); }
  setAdPlaying(p) { this.adPlaying = p; this._applyMute(); }
  _applyMute() {
    if (!this.ctx) return;
    const off = this.muted || this.sdkMuted || this.adPlaying;
    this.master.gain.setTargetAtTime(off ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }
  get t() { return this.ctx ? this.ctx.currentTime : 0; }

  // ---------------------------------------------------------- primitives
  _env(g, t, a, d, peak = 1, sus = 0, rel = 0.05, hold = 0) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (sus > 0) { g.gain.setTargetAtTime(peak * sus, t + a, d / 3); g.gain.setTargetAtTime(0.0001, t + a + hold, rel / 3); }
    else g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  osc(type, f, t, dur, vol, dest, o = {}) {
    const c = this.ctx; if (!c) return;
    const os = c.createOscillator(); os.type = type; os.frequency.setValueAtTime(f, t);
    if (o.to) os.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + (o.glide ?? dur));
    if (o.detune) os.detune.value = o.detune;
    const g = c.createGain();
    this._env(g, t, o.a ?? 0.005, dur, vol, o.sus || 0, o.rel || 0.05, o.hold || 0);
    let node = os;
    if (o.lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; f2.Q.value = o.q || 0.7; node.connect(f2); node = f2; if (o.lpTo) f2.frequency.exponentialRampToValueAtTime(o.lpTo, t + dur); }
    if (o.hp) { const f2 = c.createBiquadFilter(); f2.type = 'highpass'; f2.frequency.value = o.hp; node.connect(f2); node = f2; }
    if (o.vib) { const l = c.createOscillator(); l.frequency.value = o.vib; const lg = c.createGain(); lg.gain.value = o.vibAmt || 6; l.connect(lg); lg.connect(os.frequency); l.start(t); l.stop(t + dur + 0.3); }
    node.connect(g); g.connect(dest || this.sfx);
    if (o.rev) g.connect(this.rev);
    os.start(t); os.stop(t + dur + (o.rel || 0.05) + (o.hold || 0) + 0.1);
    return os;
  }
  noise(t, dur, vol, dest, o = {}) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    if (o.rate) s.playbackRate.value = o.rate;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f || 1000, t); f.Q.value = o.q || 1;
    if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
    const g = c.createGain(); this._env(g, t, o.a ?? 0.003, dur, vol, o.sus || 0, o.rel || 0.05, o.hold || 0);
    s.connect(f); f.connect(g); g.connect(dest || this.sfx);
    if (o.rev) g.connect(this.rev);
    s.start(t, Math.random()); s.stop(t + dur + (o.hold || 0) + (o.rel || 0) + 0.1);
  }
  pan(x) { const c = this.ctx; const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, x)); p.connect(this.sfx); return p; }

  // ---------------------------------------------------------- SFX
  play(name, o = {}) {
    if (!this.ctx || !this.enabled) return;
    const t = this.t + (o.delay || 0);
    const v = o.vol ?? 1;
    const d = o.pan !== undefined ? this.pan(o.pan) : this.sfx;
    const R = (a, b) => a + Math.random() * (b - a);
    switch (name) {
      case 'step': this.noise(t, 0.06, 0.12 * v, d, { type: 'lowpass', f: R(300, 500), q: 0.5 }); this.osc('sine', R(70, 90), t, 0.05, 0.12 * v, d); break;
      case 'stepHard': this.noise(t, 0.04, 0.12 * v, d, { type: 'bandpass', f: R(1800, 2600), q: 2 }); this.osc('sine', 110, t, 0.03, 0.08 * v, d); break;
      case 'jump': this.osc('square', 220, t, 0.12, 0.06 * v, d, { to: 520, lp: 1800 }); break;
      case 'land': this.noise(t, 0.12, 0.25 * v, d, { type: 'lowpass', f: 400 }); this.osc('sine', 90, t, 0.1, 0.25 * v, d, { to: 50 }); break;
      case 'pickup': this.osc('triangle', 660, t, 0.08, 0.2 * v, d); this.osc('triangle', 990, t + 0.06, 0.12, 0.2 * v, d); break;
      case 'drop': this.osc('triangle', 500, t, 0.1, 0.15 * v, d, { to: 250 }); break;
      case 'click': this.osc('sine', 1200, t, 0.03, 0.12 * v, d); break;
      case 'hover': this.osc('sine', 900, t, 0.02, 0.05 * v, d); break;
      case 'zap':
        for (let i = 0; i < 8; i++) this.osc('sawtooth', R(80, 140), t + i * 0.04, 0.05, 0.12 * v, d, { lp: 3000 });
        this.noise(t, 0.4, 0.25 * v, d, { type: 'highpass', f: 3000, q: 0.5 });
        this.osc('square', 1200, t, 0.35, 0.05 * v, d, { to: 300, vib: 40, vibAmt: 200 });
        break;
      case 'bonk': this.osc('triangle', 520, t, 0.5, 0.35 * v, d, { to: 480 }); this.osc('sine', 1310, t, 0.4, 0.15 * v, d); this.osc('sine', 1870, t, 0.25, 0.1 * v, d); this.noise(t, 0.05, 0.3 * v, d, { f: 2000 }); break;
      case 'whack': this.noise(t, 0.12, 0.45 * v, d, { type: 'lowpass', f: 900 }); this.osc('sine', 160, t, 0.15, 0.4 * v, d, { to: 60 }); break;
      case 'slip': this.osc('sine', 1400, t, 0.6, 0.22 * v, d, { to: 300, glide: 0.6, vib: 12, vibAmt: 20 }); break;
      case 'slideUp': this.osc('sine', 300, t, 0.6, 0.22 * v, d, { to: 1600, glide: 0.6, vib: 10, vibAmt: 15 }); break;
      case 'boing': this.osc('sine', 180, t, 0.5, 0.3 * v, d, { to: 420, glide: 0.08, vib: 18, vibAmt: 60 }); break;
      case 'splash': this.noise(t, 0.9, 0.5 * v, d, { type: 'lowpass', f: 2500, fTo: 300, a: 0.01, rev: true }); this.noise(t + 0.05, 0.4, 0.25 * v, d, { type: 'highpass', f: 2000 }); break;
      case 'whoosh': this.noise(t, 0.35, 0.3 * v, d, { type: 'bandpass', f: 500, fTo: 2500, q: 2, a: 0.1 }); break;
      case 'rocket': this.noise(t, 2.2, 0.5 * v, d, { type: 'bandpass', f: 300, fTo: 3000, q: 0.8, a: 0.2 }); this.osc('sawtooth', 120, t, 2.0, 0.12 * v, d, { to: 900, glide: 2, lp: 1500 }); this.osc('sine', 600, t + 0.3, 1.6, 0.12 * v, d, { to: 2400, glide: 1.6 }); break;
      case 'poof': this.noise(t, 0.5, 0.5 * v, d, { type: 'lowpass', f: 3000, fTo: 200 }); this.osc('sine', 120, t, 0.3, 0.4 * v, d, { to: 40 }); break;
      case 'boom': this.noise(t, 1.4, 0.8 * v, d, { type: 'lowpass', f: 1500, fTo: 80, rev: true }); this.osc('sine', 80, t, 0.8, 0.7 * v, d, { to: 30 }); break;
      case 'crash':
        for (let i = 0; i < 14; i++) this.osc('sine', R(2000, 6000), t + R(0, 0.35), R(0.05, 0.25), 0.08 * v, d);
        this.noise(t, 0.6, 0.5 * v, d, { type: 'highpass', f: 1500, rev: true }); this.osc('sine', 90, t, 0.3, 0.5 * v, d, { to: 40 });
        break;
      case 'thud': this.noise(t, 0.15, 0.35 * v, d, { type: 'lowpass', f: 300 }); this.osc('sine', 70, t, 0.18, 0.4 * v, d, { to: 40 }); break;
      case 'ding': this.osc('sine', 1318, t, 0.8, 0.22 * v, d, { rev: true }); this.osc('sine', 2637, t, 0.5, 0.08 * v, d); break;
      case 'step_done': [784, 988, 1175, 1568].forEach((f, i) => this.osc('triangle', f, t + i * 0.07, 0.35, 0.18 * v, d, { rev: true })); break;
      case 'alert': this.osc('square', 880, t, 0.08, 0.15 * v, d, { lp: 3000 }); this.osc('square', 1320, t + 0.09, 0.2, 0.15 * v, d, { lp: 3000 }); this.osc('sawtooth', 220, t, 0.4, 0.15 * v, d, { lp: 800 }); break;
      case 'suspicious': this.osc('sine', 500, t, 0.25, 0.12 * v, d, { to: 900, glide: 0.25 }); break;
      case 'alarm': for (let i = 0; i < 4; i++) this.osc('sawtooth', 700, t + i * 0.5, 0.45, 0.12 * v, d, { to: 1000, glide: 0.25, lp: 2500 }); break;
      case 'door': this.noise(t, 0.35, 0.12 * v, d, { type: 'bandpass', f: 400, fTo: 700, q: 6 }); this.osc('triangle', 170, t, 0.3, 0.06 * v, d, { to: 120, vib: 30, vibAmt: 10 }); break;
      case 'beep': this.osc('square', 1500, t, 0.06, 0.08 * v, d, { lp: 4000 }); break;
      case 'spark': for (let i = 0; i < 6; i++) this.noise(t + R(0, 0.3), 0.03, 0.3 * v, d, { type: 'highpass', f: 4000 }); this.osc('sawtooth', 60, t, 0.4, 0.15 * v, d, { lp: 600 }); break;
      case 'powerdown': this.osc('sawtooth', 400, t, 0.8, 0.15 * v, d, { to: 40, glide: 0.8, lp: 1200 }); break;
      case 'cash': this.osc('square', 1800, t, 0.05, 0.08 * v, d, { lp: 5000 }); this.osc('sine', 2400, t + 0.06, 0.4, 0.15 * v, d); this.osc('sine', 3200, t + 0.06, 0.3, 0.1 * v, d); this.noise(t + 0.05, 0.2, 0.08 * v, d, { type: 'highpass', f: 6000 }); break;
      case 'coin': this.osc('sine', 2600, t, 0.12, 0.12 * v, d); this.osc('sine', 3400, t + 0.05, 0.2, 0.1 * v, d); break;
      case 'clink': this.osc('sine', R(2800, 3400), t, 0.25, 0.12 * v, d); break;
      case 'meow': {
        const c = this.ctx; const os = c.createOscillator(); os.type = 'sawtooth';
        os.frequency.setValueAtTime(500, t); os.frequency.linearRampToValueAtTime(800, t + 0.15); os.frequency.linearRampToValueAtTime(450, t + 0.5);
        const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 6; f.frequency.setValueAtTime(800, t); f.frequency.linearRampToValueAtTime(1800, t + 0.2); f.frequency.linearRampToValueAtTime(900, t + 0.5);
        const g = c.createGain(); this._env(g, t, 0.05, 0.5, 0.25 * v);
        os.connect(f); f.connect(g); g.connect(d); os.start(t); os.stop(t + 0.7);
        break;
      }
      case 'purr': for (let i = 0; i < 12; i++) this.noise(t + i * 0.09, 0.07, 0.08 * v, d, { type: 'lowpass', f: 250 }); break;
      case 'munch': for (let i = 0; i < 3; i++) this.noise(t + i * 0.15, 0.08, 0.2 * v, d, { type: 'bandpass', f: 1200, q: 2 }); break;
      case 'bubble': for (let i = 0; i < 6; i++) this.osc('sine', R(300, 600), t + i * 0.08, 0.08, 0.12 * v, d, { to: R(800, 1400) }); break;
      case 'pour': this.noise(t, 0.9, 0.18 * v, d, { type: 'bandpass', f: 1500, q: 3, a: 0.05 }); break;
      case 'pop': this.osc('sine', 600, t, 0.08, 0.3 * v, d, { to: 150 }); this.noise(t, 0.03, 0.3 * v, d, { type: 'highpass', f: 3000 }); break;
      case 'fizz': this.noise(t, 1.0, 0.15 * v, d, { type: 'highpass', f: 5000, a: 0.02 }); break;
      case 'gulp': this.osc('sine', 300, t, 0.12, 0.25 * v, d, { to: 120 }); this.osc('sine', 260, t + 0.2, 0.12, 0.2 * v, d, { to: 110 }); break;
      case 'shutter': this.noise(t, 0.04, 0.3 * v, d, { type: 'highpass', f: 3000 }); this.noise(t + 0.08, 0.05, 0.25 * v, d, { type: 'bandpass', f: 2000 }); break;
      case 'kazoo': // sad trombone, original phrasing
        [[392, 0.35], [370, 0.35], [349, 0.35], [330, 1.0]].reduce((tt, [f, du]) => { this.osc('sawtooth', f, tt, du, 0.12 * v, d, { lp: 1400, vib: du > 0.5 ? 6 : 0, vibAmt: 10, sus: 0.8, hold: du * 0.8, rel: 0.1 }); return tt + du; }, t);
        break;
      case 'fanfare':
        [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]].forEach(([f, dt]) => { this.osc('sawtooth', f, t + dt, 0.5, 0.1 * v, d, { lp: 2500, rev: true }); this.osc('triangle', f * 2, t + dt, 0.5, 0.06 * v, d); });
        this.noise(t + 0.32, 1.2, 0.12 * v, d, { type: 'highpass', f: 6000, rev: true });
        break;
      case 'levelup':
        [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.osc('triangle', f, t + i * 0.06, 0.4, 0.15 * v, d, { rev: true }));
        break;
      case 'drumroll': for (let i = 0; i < 28; i++) this.noise(t + i * 0.04, 0.05, (0.05 + i * 0.006) * v, d, { type: 'bandpass', f: 1800, q: 1 }); break;
      case 'cymbal': this.noise(t, 1.6, 0.25 * v, d, { type: 'highpass', f: 5000, rev: true }); break;
      case 'star': this.osc('triangle', 1568, t, 0.2, 0.15 * v, d); this.osc('triangle', 2093, t + 0.08, 0.3, 0.15 * v, d, { rev: true }); break;
      case 'gasp': this.noise(t, 0.35, 0.15 * v, d, { type: 'bandpass', f: 1400, fTo: 2400, q: 3, a: 0.05 }); break;
      case 'hiccup': this.osc('sine', 500, t, 0.08, 0.15 * v, d, { to: 900 }); break;
      case 'sneeze': this.noise(t, 0.4, 0.06 * v, d, { type: 'bandpass', f: 800, fTo: 1600, a: 0.35 }); this.noise(t + 0.45, 0.2, 0.35 * v, d, { type: 'bandpass', f: 3000, q: 1 }); break;
      case 'pigeon': for (let i = 0; i < 3; i++) this.osc('sine', 380, t + i * 0.25, 0.18, 0.12 * v, d, { to: 300, vib: 25, vibAmt: 30 }); break;
      case 'flap': for (let i = 0; i < 6; i++) this.noise(t + i * 0.07, 0.05, 0.12 * v, d, { type: 'lowpass', f: 900 }); break;
      case 'party': for (let i = 0; i < 3; i++) this.osc('square', 520 + i * 260, t + i * 0.06, 0.2, 0.06 * v, d, { lp: 2500 }); break;
      case 'chime': this.osc('sine', 1046, t, 0.6, 0.12 * v, d, { rev: true }); this.osc('sine', 1318, t + 0.12, 0.6, 0.12 * v, d, { rev: true }); break;
      case 'squeak': this.osc('sine', 1600, t, 0.12, 0.15 * v, d, { to: 2400, glide: 0.06 }); break;
      case 'scan': this.osc('sine', 600, t, 0.6, 0.06 * v, d, { to: 1800, glide: 0.6 }); break;
      case 'buzzer': this.osc('square', 140, t, 0.6, 0.15 * v, d, { lp: 900 }); break;
      case 'grind': this.noise(t, 0.6, 0.2 * v, d, { type: 'bandpass', f: 700, q: 4 }); this.osc('sawtooth', 90, t, 0.6, 0.06 * v, d, { lp: 500 }); break;
      case 'creak': this.osc('sawtooth', 120, t, 0.7, 0.1 * v, d, { to: 90, lp: 600, vib: 20, vibAmt: 15 }); break;
      case 'flush': this.noise(t, 1.5, 0.25 * v, d, { type: 'lowpass', f: 1200, fTo: 300, a: 0.1, rev: true }); break;
      case 'engine': this.osc('sawtooth', 50, t, 1.5, 0.15 * v, d, { to: 90, lp: 400 }); break;
      case 'ui_open': this.osc('sine', 500, t, 0.1, 0.1 * v, d, { to: 800 }); break;
      case 'ui_close': this.osc('sine', 800, t, 0.1, 0.1 * v, d, { to: 500 }); break;
      case 'type': this.noise(t, 0.015, 0.06 * v, d, { type: 'highpass', f: 3000 }); break;
      default: break;
    }
  }

  // gibberish speech: syllable blips with formant vowels
  voice(text, pitch = 1, o = {}) {
    if (!this.ctx) return 0;
    const c = this.ctx; const t0 = this.t + (o.delay || 0);
    const syl = Math.min(18, Math.max(2, Math.round(text.length / 3.2)));
    const F = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [570, 840], [440, 1020]];
    const dest = o.pan !== undefined ? this.pan(o.pan) : this.sfx;
    let t = t0;
    for (let i = 0; i < syl; i++) {
      const dur = 0.07 + Math.random() * 0.06;
      const f0 = 150 * pitch * (1 + (Math.random() - 0.5) * 0.25) * (i === syl - 1 && text.endsWith('?') ? 1.3 : 1);
      const os = c.createOscillator(); os.type = 'sawtooth';
      os.frequency.setValueAtTime(f0, t); os.frequency.linearRampToValueAtTime(f0 * (0.9 + Math.random() * 0.25), t + dur);
      const v = F[(Math.random() * F.length) | 0];
      const g = c.createGain(); this._env(g, t, 0.012, dur, 0.13 * (o.vol ?? 1));
      for (const ff of v) {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff * (pitch > 1.3 ? 1.15 : 1); bp.Q.value = 7;
        os.connect(bp); bp.connect(g);
      }
      g.connect(dest);
      os.start(t); os.stop(t + dur + 0.05);
      t += dur + 0.02 + (Math.random() < 0.15 ? 0.08 : 0);
    }
    return t - t0;
  }

  // ---------------------------------------------------------- MUSIC (original)
  startMusic(track = 'mission') {
    if (!this.ctx) return;
    this.track = track; this.step = 0; this.bar = 0;
    this.nextTime = this.t + 0.1;
    if (!this.timer) this.timer = setInterval(() => this._sched(), 25);
  }
  stopMusic() { this.track = null; }
  setIntensity(i) { this.targetIntensity = i; }
  _sched() {
    if (!this.track || !this.ctx) return;
    const bpm = this.track === 'hq' ? 96 : (this.track === 'results' ? 104 : (TRACKS[this.track] || TRACKS.mission).bpm + this.intensity * 14);
    const s16 = 60 / bpm / 4;
    while (this.nextTime < this.t + 0.12) {
      this.intensity += (this.targetIntensity - this.intensity) * 0.02;
      this._note(this.step, this.nextTime, s16);
      const swing = (this.step % 2 === 0) ? 1.18 : 0.82;
      this.nextTime += s16 * swing;
      this.step = (this.step + 1) % 64;
    }
  }
  _note(step, t, s16) {
    const M = this.music; const I = this.intensity; const tr = this.track;
    const bar = Math.floor(step / 16), b16 = step % 16;
    // progression: Dm9 | G13 | Cmaj9 | A7#9  (mission)  /  Fmaj7 | Em7 | Dm7 | G7  (hq)
    const TR = TRACKS[tr] || TRACKS.mission;
    const prog = TR.prog;
    const [root, chord] = prog[bar];
    const mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
    // walking bass on quarter notes
    if (b16 % 4 === 0) {
      const walk = [0, 3, 5, 7, 10, 7, 5, 2];
      const n = root + (b16 === 0 ? 0 : walk[(b16 / 4 + bar * 2) % walk.length]) - 12;
      this.osc('triangle', mf(n), t, s16 * 3.2, 0.32, M, { lp: 700, a: 0.008 });
      this.osc('sine', mf(n), t, s16 * 3.2, 0.25, M, { a: 0.008 });
    }
    // drums
    if (b16 % 4 === 2 || (I > 0.5 && b16 % 2 === 1)) this.noise(t, 0.03, 0.05 + I * 0.03, M, { type: 'highpass', f: 7000 });
    if (b16 % 4 === 0) this.noise(t, 0.08, 0.04, M, { type: 'highpass', f: 6000 });
    if (b16 === 4 || b16 === 12) this.noise(t, 0.16, 0.06 + I * 0.08, M, { type: 'bandpass', f: 1800, q: 0.7 });
    if (b16 === 0 || (I > 0.4 && b16 === 10) || (I > 1.2 && b16 % 4 === 0)) this.osc('sine', 110, t, 0.18, 0.35 + I * 0.1, M, { to: 45 });
    // comping chords (vibraphone / rhodes)
    const comp = TR.comp;
    if (comp.includes(b16)) chord.forEach((n, i) => this.osc('sine', mf(n), t + i * 0.006, s16 * 5, 0.05, M, { a: 0.01, vib: 5, vibAmt: 2, rev: true }));
    // melody: sparse vibes motif, more notes with intensity
    const mel = TR.mel;
    if (TR.bells && b16 % 2 === 0) this.noise(t, 0.05, 0.02 + I * 0.01, M, { type: 'bandpass', f: 9000, q: 3 });
    if (TR.synth && b16 % 2 === 1) this.osc('sawtooth', mf(chord[(b16 >> 1) % 4] + 12), t, s16 * 0.7, 0.018, M, { lp: 1400 + I * 800, a: 0.004 });
    const mn = mel[b16];
    if (mn > 0 && (bar % 2 === 0 || I > 0.3)) {
      const off = bar === 3 ? -1 : (bar === 1 ? 2 : 0);
      this.osc('sine', mf(mn + off), t, s16 * 3, 0.07, M, { a: 0.004, rev: true });
      this.osc('sine', mf(mn + off) * 4, t, s16 * 1, 0.012, M, { a: 0.002 });
    }
    // tension: muted horn stabs + staccato strings
    if (I > 0.8 && (b16 === 3 || b16 === 11)) chord.slice(0, 3).forEach(n => this.osc('sawtooth', mf(n), t, s16 * 1.2, 0.035 * Math.min(1, I - 0.6), M, { lp: 1500, a: 0.01 }));
    if (I > 1.4 && b16 % 2 === 0) this.osc('sawtooth', mf(root + 24 + (b16 % 4 === 0 ? 0 : 7)), t, s16 * 0.8, 0.03, M, { lp: 2200 });
  }
}

export const audio = new Audio();
