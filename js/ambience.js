// 夜市的声音：全部用程序合成，没有音频文件。旋律是自创的五声音阶小调子
const N = m => 440 * 2 ** ((m - 69) / 12);
// 每格 = 半拍。数字 = 音高（MIDI），0 = 停
const TUNE = [
  [76, 0, 79, 81, 84, 0, 81, 79, 76, 0, 74, 76, 79, 0, 0, 0], [81, 0, 84, 86, 88, 0, 86, 84, 81, 79, 81, 0, 76, 0, 0, 0],
  [79, 79, 0, 81, 84, 0, 88, 0, 86, 84, 81, 84, 79, 0, 0, 0], [76, 79, 81, 79, 76, 74, 72, 0, 74, 76, 79, 76, 72, 0, 0, 0]];
const BASS = [[48, 55, 48, 55], [53, 48, 55, 48], [48, 52, 53, 55], [57, 53, 55, 48]];

export class Ambience {
  constructor(getCtx) { this.getCtx = getCtx; this.on = false; this.inside = false; }
  start() {
    if (this.on) return; const c = this.c = this.getCtx(); this.on = true;
    if (!this.out) {
      this.out = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 14000; this.out.connect(this.lp).connect(c.destination);
      this.music = c.createGain(); this.music.gain.value = .5; this.music.connect(this.out);
      const len = c.sampleRate * 4, b = this.noise = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // 人群：几条滤过的噪音，音量慢慢起伏，听起来像很多人在讲话
      this.crowd = c.createGain(); this.crowd.gain.value = .5; this.crowd.connect(this.out);
      for (const [f, q, v, w] of [[320, 1.6, .05, .23], [620, 2.2, .045, .37], [1150, 2.6, .022, .61], [2300, 2, .008, .9]]) {
        const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = .8 + w * .4; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; g.gain.value = v; lfo.frequency.value = w * 3; lg.gain.value = v * .5; lfo.connect(lg).connect(g.gain); s.connect(bp).connect(g).connect(this.crowd); s.start(0, w * 3); lfo.start();
      }
    }
    this.fade(); this.t = c.currentTime + .15; this.step = 0; this.far = c.currentTime + 3;
    this.timer = setInterval(() => this.tick(), 120);
  }
  stop() { if (!this.on) return; this.on = false; clearInterval(this.timer); this.fade(); }
  setInside(v) { this.inside = v; if (this.on) this.fade(); }
  fade() { const t = this.c.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(!this.on ? 0 : this.inside ? .32 : .8, t, .25); this.lp.frequency.setTargetAtTime(this.inside ? 700 : 14000, t, .25); }
  note(f, t, d, v, type = 'triangle', to = this.music) { const o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(to); o.start(t); o.stop(t + d + .05); return o; }
  hit(t, v, f, d, type = 'highpass', to = this.music) { const s = this.c.createBufferSource(), q = this.c.createBiquadFilter(), g = this.c.createGain(); s.buffer = this.noise; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(q).connect(g).connect(to); s.start(t, Math.random() * 3, d + .05); }
  drum(t, v, f = 130) { const o = this.note(f, t, .22, v, 'sine'); o.frequency.exponentialRampToValueAtTime(f * .4, t + .16); }
  tick() {
    const c = this.c; if (c.state !== 'running') return; if (this.t < c.currentTime) this.t = c.currentTime + .05;
    while (this.t < c.currentTime + .35) { this.play(this.step++, this.t); this.t += .21; }
    if (c.currentTime > this.far) { this.far = c.currentTime + 9 + Math.random() * 14; const t = c.currentTime + .05; if (Math.random() < .6) for (let i = 0, k = 0; i < 26; i++) { k += .03 + Math.random() * .06; this.hit(t + k, .03 + Math.random() * .05, 900, .05, 'bandpass', this.out); } else for (const k of [0, .3, .45, .6]) this.drum(t + k, .12, 95); }
  }
  play(i, t) {
    const bar = (i >> 4) % 8, k = i % 16, sec = [0, 1, 0, 3, 2, 1, 2, 3][bar], n = TUNE[sec][k], rest = (i >> 7) % 4 === 3; // 每三遍休息一遍，只留锣鼓
    if (n && !rest) { this.note(N(n), t, .5, .11); this.note(N(n) * 2, t, .22, .035); if (bar >= 4) { const o = this.note(N(n - 12), t, .42, .022, 'sawtooth'); o.detune.setValueAtTime(-40, t); o.detune.linearRampToValueAtTime(0, t + .07); } }
    if (k % 4 === 0) this.note(N(BASS[sec][k / 4]), t, .55, .1, 'sine');
    if (k % 4 === 2 && !rest) for (const q of [12, 16, 19]) this.note(N(BASS[sec][k >> 2] + q), t, .16, .014, 'square');
    if ([0, 3, 6, 8, 11, 14].includes(k)) this.drum(t, k % 8 ? .13 : .22); if (k % 4 === 2) this.hit(t, .035, 6000, .12); if (k === 0 && bar % 2 === 0) this.hit(t, .05, 3800, .9);
  }
  // 摊主叫卖：滑音加一点鼻音，不是真的话
  call(d = 4) {
    if (!this.on || this.inside) return; const c = this.c, v = .05 / (1 + d * .25), base = 170 + Math.random() * 190; let t = c.currentTime + .02;
    for (let i = 0; i < 3 + Math.random() * 3; i++) { const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), l = .12 + Math.random() * .16, p = base * [1, 1.12, 1.26, 1.5][Math.random() * 4 | 0]; o.type = 'sawtooth'; o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * (.86 + Math.random() * .3), t + l); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(600 + Math.random() * 900, t); f.frequency.linearRampToValueAtTime(600 + Math.random() * 900, t + l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 4, t + .03); g.gain.linearRampToValueAtTime(0, t + l); o.connect(f).connect(g).connect(this.out); o.start(t); o.stop(t + l + .02); t += l + .03; }
  }
}
