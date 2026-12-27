// All sound is played live by the browser: old carols (free of rights) arranged for music box, bells, bass and sleigh bells.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => N[s[0]] + 12 * (+s.at(-1) + 1) + (s.includes('#') ? 1 : 0);
const hz = m => 440 * 2 ** ((m - 69) / 12);
const line = s => s.split(/[\s|]+/).filter(Boolean).map(x => { const [p, d] = x.split(':'); return [p === '-' ? null : midi(p), +d]; });
const CH = { C: [48, 52, 55], F: [53, 57, 60], G: [43, 47, 50], D7: [50, 54, 60], Am: [45, 48, 52], E: [52, 56, 59], Dm: [50, 53, 57] };

const jVerse = 'G4:1 E5:1 D5:1 C5:1|G4:3 G4:.5 G4:.5|G4:1 E5:1 D5:1 C5:1|A4:4|A4:1 F5:1 E5:1 D5:1|B4:4|G5:1 G5:1 F5:1 D5:1|E5:4|' +
  'G4:1 E5:1 D5:1 C5:1|G4:4|G4:1 E5:1 D5:1 C5:1|A4:3 A4:1|A4:1 F5:1 E5:1 D5:1|G5:1 G5:1 G5:1 G5:1|A5:1 G5:1 F5:1 D5:1|C5:2 G5:2';
const jChor = 'E5:1 E5:1 E5:2|E5:1 E5:1 E5:2|E5:1 G5:1 C5:1.5 D5:.5|E5:4|F5:1 F5:1 F5:1.5 F5:.5|F5:1 E5:1 E5:1 E5:.5 E5:.5|E5:1 D5:1 D5:1 E5:1|D5:2 G5:2|' +
  'E5:1 E5:1 E5:2|E5:1 E5:1 E5:2|E5:1 G5:1 C5:1.5 D5:.5|E5:4|F5:1 F5:1 F5:1.5 F5:.5|F5:1 E5:1 E5:1 E5:.5 E5:.5|G5:1 G5:1 F5:1 D5:1|C5:4';
const jvC = 'C C C F F G G C C C C F F G G C', jcC = 'C C C C F C D7 G C C C C F C G C';
const wish = 'C5:1 C5:.5 D5:.5 C5:.5 B4:.5|A4:1 A4:1 A4:1|D5:1 D5:.5 E5:.5 D5:.5 C5:.5|B4:1 G4:1 G4:1|E5:1 E5:.5 F5:.5 E5:.5 D5:.5|C5:1 A4:1 G4:.5 G4:.5|A4:1 D5:1 B4:1|C5:2 G4:1';
const silent = 'G4:1.5 A4:.5 G4:1|E4:3|G4:1.5 A4:.5 G4:1|E4:3|D5:2 D5:1|B4:3|C5:2 C5:1|G4:3|A4:2 A4:1|C5:1.5 B4:.5 A4:1|G4:1.5 A4:.5 G4:1|E4:3|' +
  'A4:2 A4:1|C5:1.5 B4:.5 A4:1|G4:1.5 A4:.5 G4:1|E4:3|D5:2 D5:1|F5:1.5 D5:.5 B4:1|C5:3|E5:3|C5:1 G4:1 E4:1|G4:1.5 F4:.5 D4:1|C4:3|-:3';
const TUNES = {
  main: [
    { mel: jChor, ch: jcC, beats: 4, bpm: 172, key: 5, bells: 1, light: 1 },
    { mel: jVerse, ch: jvC, beats: 4, bpm: 172, key: 5, bells: 1 },
    { mel: jChor, ch: jcC, beats: 4, bpm: 172, key: 5, bells: 1, duo: 1 },
    { mel: wish + '|' + wish, ch: 'C F D7 G E Am G C C F D7 G E Am G C', beats: 3, bpm: 150, key: 3, bells: 1, duo: 1 },
  ],
  silent: [{ mel: silent, ch: 'C C C C G G C C F F C C F F C C G G C C C G C C', beats: 3, bpm: 92, key: 5 }],
};

let ac, out, wet, musicBus, noiseBuf, playing = null, timer, on = true;
export const sound = {
  get on() { return on; },
  unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createDynamicsCompressor(); out.threshold.value = -14; out.connect(ac.destination);
      const len = ac.sampleRate * 2.4, ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
      const rev = ac.createConvolver(); rev.buffer = ir; wet = ac.createGain(); wet.gain.value = .32; wet.connect(rev); rev.connect(out);
      musicBus = ac.createGain(); musicBus.gain.value = .75; musicBus.connect(out); musicBus.connect(wet);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running' && on) ac.resume();
    if (on && !playing) play('main');
  },
  toggle() { on = !on; if (!on) { stop(); ac?.suspend(); } else { ac?.resume(); this.unlock(); } return on; },
  tune(name) { if (ac && on && playing?.name !== name) play(name); },
  duck(v = .3, sec = 1.6) { if (!ac) return; const g = musicBus.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, .05); g.setTargetAtTime(.75, t + sec, .5); },
};
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : on && ac.resume(); });

function env(t, a, peak, dec, dest) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); g.connect(dest); return g; }
function osc(type, f, t, dur, dest) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(t); o.stop(t + dur); return o; }
function box(m, t, v = .2, dest = musicBus) { // a plucked steel tooth
  const f = hz(m); osc('sine', f, t, 1.9, env(t, .003, v, 1.7, dest)); osc('sine', f * 2.01, t, 1, env(t, .002, v * .35, .8, dest));
  osc('sine', f * 5.42, t, .25, env(t, .001, v * .16, .18, dest));
}
function bell(m, t, v = .07) { const f = hz(m); [1, 2.76, 5.4].forEach((k, i) => osc('sine', f * k, t, 2.4, env(t, .004, v / (i * 1.6 + 1), 2.2 / (i + 1), musicBus))); }
function bass(m, t, v = .24) { osc('triangle', hz(m - 12), t, .6, env(t, .008, v, .5, musicBus)); osc('sine', hz(m - 12), t, .7, env(t, .008, v, .6, musicBus)); }
function hiss(t, f, q, v, dec, dest = musicBus, type = 'bandpass') { const s = ac.createBufferSource(); s.buffer = noiseBuf; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(env(t, .002, v, dec, dest)); s.start(t, Math.random() * .5, dec + .1); return b; }
function sleigh(t, v) { hiss(t, 7800, 6, v, .09); hiss(t, 10400, 8, v * .7, .06); }
function pad(ch, t, dur, key) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022, t + dur * .3); g.gain.linearRampToValueAtTime(0, t + dur * 1.15); lp.connect(g); g.connect(musicBus);
  ch.forEach(m => [-4, 4].forEach(c => { osc('sawtooth', hz(m + 12 + key), t, dur * 1.2, lp).detune.value = c; })); }

function events(p) { // one part of a tune as a list of [beat, fn]
  const ev = [], k = p.key; let b = 0;
  for (const [m, d] of line(p.mel)) { if (m) { const at = b; ev.push([at, t => { box(m + 12 + k, t, .2); if (!p.light) box(m + k, t, .07); if (p.duo) box(m + 12 + k - ([0, 2, 5, 7].includes(m % 12) ? 3 : 4), t, .055); if (d >= 2 && p.bells) bell(m + 24 + k, t, .03); }]); } b += d; }
  p.ch.split(' ').forEach((c, i) => { const at = i * p.beats, tri = CH[c]; ev.push([at, t => { pad(tri, t, p.beats * 60 / p.bpm, k); bass(tri[0] + k, t); }]);
    if (p.bells) { for (let j = 1; j < p.beats; j++) if (p.beats === 3 || j % 2) ev.push([at + j, t => tri.forEach((m, q) => box(m + 12 + k, t + q * .012, .05))]); if (p.beats === 4) ev.push([at + 2, t => bass(tri[2] + k - (tri[2] > 52 ? 12 : 0), t, .17)]);
      for (let j = 0; j < p.beats * 2; j++) ev.push([at + j / 2, t => sleigh(t, j % 2 ? .035 : .075)]); }
    else tri.concat(tri[0] + 12).slice(0, 3).forEach((m, j) => ev.push([at + j, t => box(m + 12 + k, t, .06)])); });
  return { ev: ev.sort((x, y) => x[0] - y[0]), len: b * 60 / p.bpm, spb: 60 / p.bpm };
}
function play(name) {
  stop(); if (!ac) return; const parts = TUNES[name].map(events); const me = playing = { name }; let pi = 0, i = 0, t0 = ac.currentTime + .25;
  const tick = () => { if (playing !== me) return; if (ac.state === 'running') { while (true) { const p = parts[pi], e = p.ev[i]; if (!e) { t0 += p.len; pi = (pi + 1) % parts.length; i = 0; if (name === 'silent' && !pi) t0 += .8; continue; }
    const t = t0 + e[0] * p.spb; if (t > ac.currentTime + .35) break; if (t > ac.currentTime - .05) e[1](Math.max(t, ac.currentTime)); i++; } } timer = setTimeout(tick, 90); }; tick();
}
function stop() { playing = null; clearTimeout(timer); }

// ---- short effects
const fx = {
  tick(t) { osc('sine', 1500, t, .06, env(t, .001, .06, .05, out)); },
  whoosh(t) { const b = hiss(t, 500, 1.2, .35, .5, out); b.frequency.setValueAtTime(300, t); b.frequency.exponentialRampToValueAtTime(2600, t + .3); },
  smack(t) { hiss(t, 1800, .6, .9, .12, out); const o = osc('sine', 150, t, .3, env(t, .001, .8, .22, out)); o.frequency.exponentialRampToValueAtTime(50, t + .2); [3100, 4300, 5700].forEach((f, i) => osc('sine', f, t + .02 * i, .3, env(t + .02 * i, .001, .06, .22, wet))); },
  squeak(t) { const g = env(t, .01, .22, .26, out), o = osc('sawtooth', 700, t, .3, g); o.frequency.setValueAtTime(620, t); o.frequency.linearRampToValueAtTime(1050, t + .08); o.frequency.linearRampToValueAtTime(560, t + .26); },
  peel(t) { for (let i = 0; i < 7; i++) hiss(t + i * .03 + Math.random() * .02, 3000 + i * 300, 2, .16, .04, out); },
  puff(t) { hiss(t, 420, .8, .5, .45, out, 'lowpass'); }, fizz(t) { hiss(t, 5200, 1, .14, .9, out); },
  beat(t) { [0, .17].forEach((d, i) => { const o = osc('sine', 74, t + d, .25, env(t + d, .006, i ? .55 : .8, .18, out)); o.frequency.exponentialRampToValueAtTime(42, t + d + .16); }); },
  chime(t) { [72, 76, 79, 84, 88].forEach((m, i) => box(m + 5, t + i * .07, .13, wet)); },
  clink(t) { [2900, 4550, 7100].forEach((f, i) => osc('sine', f, t, .7, env(t, .001, .09 / (i + 1), .5, out))); },
  plop(t) { const o = osc('sine', 300, t, .2, env(t, .004, .35, .13, out)); o.frequency.exponentialRampToValueAtTime(950, t + .1); },
  blow(t) { hiss(t, 800, .5, .4, .5, out); }, match(t) { hiss(t, 3500, .7, .4, .25, out); },
  hug(t) { const o = osc('triangle', 190, t, .5, env(t, .05, .3, .4, out)); o.frequency.linearRampToValueAtTime(120, t + .4); },
  launch(t) { const o = osc('sine', 400, t, 1, env(t, .05, .16, .85, out)); o.frequency.exponentialRampToValueAtTime(2400, t + .85); hiss(t, 1600, .8, .3, .9, out); },
  boom(t) { hiss(t, 260, .5, 1, .9, out, 'lowpass'); hiss(t + .15, 4200, .8, .2, 1.1, wet); },
  thump(t) { const o = osc('sine', 130, t, .3, env(t, .003, .7, .2, out)); o.frequency.exponentialRampToValueAtTime(55, t + .15); hiss(t, 700, .7, .2, .2, out, 'lowpass'); },
  ribbon(t) { const b = hiss(t, 2400, 3, .22, .4, out); b.frequency.exponentialRampToValueAtTime(5200, t + .35); },
  kick(t) { fx.thump(t); hiss(t, 700, .8, .5, .06, out); }, horn(t) { [0, .24].forEach((d, i) => [370, 466].forEach(f => osc('square', f, t + d, i ? .4 : .16, env(t + d, .01, .07, i ? .4 : .16, out)))); }, game(t) { [523, 659, 784, 1047].forEach((f, i) => osc('square', f, t + i * .07, .09, env(t + i * .07, .003, .07, .09, out))); }, over(t) { [494, 466, 440, 330].forEach((f, i) => osc('square', f, t + i * .16, .17, env(t + i * .16, .003, .07, .17, out))); }, skid(t) { hiss(t, 1900, 7, .5, .9, out); }, specs(t) { osc('sine', 2100, t, .1, env(t, .001, .25, .1, out)); osc('sine', 3300, t + .05, .3, env(t + .05, .001, .14, .3, out)); },
  boing(t) { const o = osc('triangle', 170, t, .34, env(t, .004, .34, .28, out)); o.frequency.exponentialRampToValueAtTime(520, t + .1); o.frequency.exponentialRampToValueAtTime(260, t + .28); },
  crunch(t) { for (let i = 0; i < 5; i++) hiss(t + i * .035, 1500 + Math.random() * 1500, 1.5, .5, .035, out); }, lid(t) { fx.clink(t); hiss(t, 900, .8, .25, .4, out); },
  alarm(t) { for (let i = 0; i < 26; i++) [2350, 3120].forEach(f => osc('sine', f * (i % 2 ? 1 : 1.02), t + i * .055, .09, env(t + i * .055, .001, .09, .06, out))); },
  meow(t) { const g = env(t, .05, .2, .5, out), b = ac.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 2.5; b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(2100, t + .2); b.frequency.linearRampToValueAtTime(800, t + .5); b.connect(g); const o = osc('sawtooth', 520, t, .56, b); o.frequency.linearRampToValueAtTime(760, t + .18); o.frequency.linearRampToValueAtTime(430, t + .52); },
  shake(t) { for (let i = 0; i < 6; i++) box(84 + [0, 2, 4, 7, 9, 12][Math.random() * 6 | 0] + 5, t + i * .05, .05, wet); },
};
export function sfx(name) { if (ac && on && ac.state === 'running') fx[name]?.(ac.currentTime + .005); }

// Mustafa's cartoon voice: quick vowels, no words (the words are in his bubble)
export function babble(n) { if (!ac || !on || ac.state !== 'running') return; sound.duck(.35, n * .105); const vow = [[730, 1150], [420, 2000], [450, 900], [600, 1700], [350, 800]]; let t = ac.currentTime + .03; const top = 215;
  for (let i = 0; i < n; i++) { const [a, b] = vow[Math.random() * 5 | 0], f = top * (1 + Math.sin(i / n * 3) * .16 + (Math.random() - .5) * .2) * (i === n - 1 ? 1.25 : 1), d = .085 + Math.random() * .03; const g = env(t, .012, .5, d, out), o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * .88, t + d); [[a, 7, 1], [b, 9, .6]].forEach(([q, w, v]) => { const p = ac.createBiquadFilter(), m = ac.createGain(); p.type = 'bandpass'; p.frequency.value = q * 1.12; p.Q.value = w; m.gain.value = v; o.connect(p); p.connect(m); m.connect(g); }); o.start(t); o.stop(t + d + .05); t += .105; } }
