// SHIBUYA DRIFT — synthesized audio: engine hum, tyre skid and boost
// whoosh, all from WebAudio oscillators and noise. No audio files, no
// network. Starts on the first user gesture; silent until then.
export class SynthAudio {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
    this.skidFilter = null;
    this.started = false;
  }

  /** Create the context on a user gesture (browsers require it). */
  start() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      // Engine: two detuned sawtooths through a low-pass filter.
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.value = 91;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.5;
      this.engineOsc.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start();
      osc2.start();
      this.osc2 = osc2;
      // Skid: looped noise through a band-pass filter.
      const len = this.ctx.sampleRate * 1;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = buf;
      this.skidSrc.loop = true;
      this.skidFilter = this.ctx.createBiquadFilter();
      this.skidFilter.type = 'bandpass';
      this.skidFilter.frequency.value = 900;
      this.skidFilter.Q.value = 1.2;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSrc.connect(this.skidFilter);
      this.skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      this.skidSrc.start();
      this.started = true;
    } catch (e) {
      // Audio is a nice-to-have: never let it break the game.
      this.started = false;
    }
  }

  /** Engine pitch and volume follow speed; call every frame. */
  setEngine(speedKmh, throttle) {
    if (!this.started) return;
    const t = Math.min(1, speedKmh / 200);
    const freq = 55 + t * 165 + (throttle ? 12 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.08);
    this.osc2.frequency.setTargetAtTime(freq * 1.5, this.ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + t * 0.06, this.ctx.currentTime, 0.1);
  }

  setSkid(on) {
    if (!this.started) return;
    this.skidGain.gain.setTargetAtTime(on ? 0.12 : 0, this.ctx.currentTime, 0.06);
  }

  /** A short rising whoosh when the boost fires. */
  boost() {
    if (!this.started) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(220, this.ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 0.5);
    g.gain.setValueAtTime(0.14, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.55);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + 0.6);
  }

  /** Countdown beep: low for the lights, high for GO. */
  beep(high = false) {
    if (!this.started) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.value = high ? 880 : 440;
    g.gain.setValueAtTime(0.08, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.18);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start();
    o.stop(this.ctx.currentTime + 0.2);
  }
}
