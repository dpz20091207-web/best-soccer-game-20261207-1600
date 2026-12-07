// crowd-audio.js — synthesized whistle, kicks, post pings and crowd swells.
// Everything is generated with WebAudio; the game ships no sound files.
export class CrowdAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.crowdGain = null;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    this.startCrowdBed();
  }

  noiseBuffer(seconds) {
    const rate = this.context.sampleRate;
    const buffer = this.context.createBuffer(1, rate * seconds, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  startCrowdBed() {
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer(3);
    source.loop = true;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.45;
    this.crowdGain = this.context.createGain();
    this.crowdGain.gain.value = 0.018;
    source.connect(filter).connect(this.crowdGain).connect(this.master);
    source.start();
  }

  tone(frequency, seconds, type, volume, slideTo) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  kick(power) {
    this.tone(95 + power * 40, 0.14, 'sine', 0.35, 48);
  }

  pass() {
    this.tone(150, 0.09, 'sine', 0.18, 80);
  }

  postPing() {
    this.tone(1180, 0.5, 'triangle', 0.16, 940);
    this.tone(1760, 0.32, 'sine', 0.07, 1500);
  }

  tackle() {
    this.tone(75, 0.16, 'triangle', 0.25, 42);
  }

  uiClick() {
    this.tone(660, 0.07, 'triangle', 0.12, 520);
  }

  whistle(long) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const seconds = long ? 0.85 : 0.32;
    osc.type = 'square';
    osc.frequency.value = 2350;
    const trill = this.context.createOscillator();
    const trillGain = this.context.createGain();
    trill.frequency.value = 38;
    trillGain.gain.value = 260;
    trill.connect(trillGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.03);
    gain.gain.setValueAtTime(0.055, now + seconds - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    trill.start(now);
    osc.stop(now + seconds + 0.02);
    trill.stop(now + seconds + 0.02);
  }

  cheer(big) {
    if (!this.context || this.muted || !this.crowdGain) return;
    const now = this.context.currentTime;
    const peak = big ? 0.16 : 0.08;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
    this.crowdGain.gain.exponentialRampToValueAtTime(peak, now + 0.22);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.02, now + 2.6);
    if (big) {
      [523, 659, 784].forEach((note, index) => {
        window.setTimeout(() => this.tone(note, 0.35, 'triangle', 0.06), index * 110);
      });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
