/**
 * Generative sky soundscape (Web Audio, no audio files). A soft drone + filtered "solar wind"
 * noise + occasional star-like chimes, with a mood per Cosmic Journey stop.
 * Nothing plays until the visitor presses the sound button (browsers require a gesture anyway).
 */
type Mood = { root: number; cutoff: number; noise: number; chime: number; detune: number; wobble: number };

// root = drone pitch (Hz) · cutoff = brightness · noise = wind level · chime = chimes per 10 s
export const MOODS: Record<string, Mood> = {
  calm: { root: 110, cutoff: 700, noise: 0.05, chime: 2.5, detune: 4, wobble: 0.05 },
  fire: { root: 98, cutoff: 1400, noise: 0.16, chime: 1, detune: 9, wobble: 0.25 },
  giant: { root: 73.4, cutoff: 600, noise: 0.07, chime: 1.5, detune: 5, wobble: 0.08 },
  ice: { root: 146.8, cutoff: 2600, noise: 0.03, chime: 4, detune: 2, wobble: 0.03 },
  nebula: { root: 87.3, cutoff: 1100, noise: 0.08, chime: 3.5, detune: 6, wobble: 0.12 },
  violent: { root: 82.4, cutoff: 1800, noise: 0.2, chime: 1, detune: 14, wobble: 0.5 },
  core: { root: 65.4, cutoff: 900, noise: 0.1, chime: 2.5, detune: 7, wobble: 0.15 },
  abyss: { root: 41.2, cutoff: 260, noise: 0.12, chime: 0, detune: 3, wobble: 0.35 },
  galaxy: { root: 98, cutoff: 1300, noise: 0.06, chime: 3, detune: 5, wobble: 0.08 },
  deep: { root: 130.8, cutoff: 3200, noise: 0.05, chime: 5, detune: 3, wobble: 0.05 },
};

// a pentatonic set of chime ratios keeps everything consonant
const CHIME_RATIOS = [4, 4.5, 5, 6, 6.75, 8, 9, 10];

export class Soundscape {
  private ctx: AudioContext;
  private master: GainNode;
  private oscs: OscillatorNode[] = [];
  private filter: BiquadFilterNode;
  private noiseGain: GainNode;
  private lfo: OscillatorNode;
  private lfoGain: GainNode;
  private mood: Mood = MOODS.calm;
  private chimeTimer = 0;
  private level = 0.22;

  constructor() {
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    // gentle space-like echo
    const delay = this.ctx.createDelay(2);
    delay.delayTime.value = 0.45;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.35;
    delay.connect(fb).connect(delay);
    this.master.connect(this.ctx.destination);
    delay.connect(this.master);

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.Q.value = 0.7;
    this.filter.connect(this.master);
    this.filter.connect(delay);

    // drone: root, slightly detuned root, fifth, octave
    for (const [ratio, gain, type] of [[1, 0.5, 'sine'], [1, 0.4, 'triangle'], [1.5, 0.22, 'sine'], [2, 0.12, 'sine']] as const) {
      const o = this.ctx.createOscillator();
      o.type = type;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      o.connect(g).connect(this.filter);
      o.start();
      (o as any)._ratio = ratio;
      this.oscs.push(o);
    }
    // slow wobble on the filter
    this.lfo = this.ctx.createOscillator();
    this.lfo.frequency.value = 0.07;
    this.lfoGain = this.ctx.createGain();
    this.lfo.connect(this.lfoGain).connect(this.filter.frequency);
    this.lfo.start();

    // "solar wind": looping brown-ish noise through its own filter
    const len = this.ctx.sampleRate * 4;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 500;
    nf.Q.value = 0.4;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(nf).connect(this.noiseGain).connect(this.master);
    noise.start();

    this.setMood('calm', 0.01);
    this.scheduleChime();
  }

  setMood(name: string, glide = 2.5) {
    const m = MOODS[name] ?? MOODS.calm;
    this.mood = m;
    const t = this.ctx.currentTime;
    this.oscs.forEach((o, i) => {
      o.frequency.setTargetAtTime(m.root * (o as any)._ratio, t, glide / 3);
      o.detune.setTargetAtTime(i === 1 ? m.detune : 0, t, glide / 3);
    });
    this.filter.frequency.setTargetAtTime(m.cutoff, t, glide / 3);
    this.lfoGain.gain.setTargetAtTime(m.cutoff * m.wobble, t, glide / 3);
    this.noiseGain.gain.setTargetAtTime(m.noise, t, glide / 3);
  }

  private scheduleChime() {
    const rate = this.mood.chime;
    const wait = rate > 0 ? (10 / rate) * (0.5 + Math.random()) : 3;
    this.chimeTimer = window.setTimeout(() => {
      if (this.mood.chime > 0 && this.ctx.state === 'running') this.chime();
      this.scheduleChime();
    }, wait * 1000);
  }

  private chime() {
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = this.mood.root * CHIME_RATIOS[(Math.random() * CHIME_RATIOS.length) | 0];
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.06 + Math.random() * 0.05, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    o.connect(g).connect(pan).connect(this.master);
    o.start(t);
    o.stop(t + 3.6);
  }

  async fadeTo(on: boolean, seconds = 1.5) {
    if (on && this.ctx.state !== 'running') await this.ctx.resume();
    // chimes only run while the sound is on; turning it off stops the loop rather than leaving it ticking
    clearTimeout(this.chimeTimer);
    if (on) this.scheduleChime();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(on ? this.level : 0, t + seconds);
    if (!on) window.setTimeout(() => this.ctx.state === 'running' && this.master.gain.value < 0.001 && this.ctx.suspend(), seconds * 1000 + 100);
  }
}
