/* Clack & Roll sounds, made in the browser: wood, glass and a marimba, because every finished run plays a tune.
   Follows the site's one mute button (SFX.muted). */
let ac = null, out = null, buf = null, roll = null;
function ctx() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  const c = ac.createDynamicsCompressor(); c.connect(ac.destination); out = ac.createGain(); out.gain.value = 0.9; out.connect(c);
  buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => ctx(), { capture: true, passive: true }));
const on = () => ac && ac.state === 'running' && !(window.SFX && SFX.muted) && !document.hidden;
function tone(f, dur, o = {}) {
  const t = ac.currentTime + (o.at || 0), s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(g).connect(out); s.start(t); s.stop(t + dur + 0.05);
}
function hiss(dur, o = {}) {
  const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = o.filter || 'bandpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.f || 900, t); if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const block = (f, vol, at) => { tone(f, 0.09, { to: f * 0.82, vol, at, type: 'triangle' }); hiss(0.035, { f: f * 3.4, q: 1.6, vol: vol * 1.3, at }); };
const bar = (semi, vol = 0.24, at = 0) => { const f = 523.25 * Math.pow(2, semi / 12); tone(f, 0.75, { vol, at }); tone(f * 4, 0.16, { vol: vol * 0.28, at }); tone(f * 9.8, 0.05, { vol: vol * 0.1, at }); hiss(0.02, { f: 2400, vol: vol * 0.3, at }); };
const S = {
  snap(i) { block(430 + Math.min(12, i || 0) * 26, 0.24); block(760 + Math.min(12, i || 0) * 26, 0.12, 0.05); },     // a piece clicks in, a little higher each time
  undo() { block(380, 0.2); block(270, 0.18, 0.06); },
  no() { tone(190, 0.16, { type: 'triangle', vol: 0.14 }); tone(150, 0.2, { at: 0.1, type: 'triangle', vol: 0.14 }); },
  joined() { [0, 4, 7, 12].forEach((n, i) => bar(n, 0.2, i * 0.08)); },
  bar,
  bell() { [1568, 3136, 4390].forEach((f, i) => tone(f, 1.1 - i * 0.3, { vol: 0.13 / (i + 1) })); },
  tick() { block(620, 0.24); },
  go() { hiss(0.12, { f: 700, vol: 0.3 }); block(240, 0.32); block(300, 0.2, 0.07); },
  clink() { tone(2600 + Math.random() * 900, 0.06, { vol: 0.05 }); hiss(0.02, { f: 5200, vol: 0.07 }); },
  bounce(v) { block(210 + Math.random() * 60, 0.3 * Math.max(0.15, Math.min(1, v || 1))); },
  push() { hiss(0.28, { f: 500, fTo: 2600, a: 0.05, vol: 0.2 }); },
  loop() { hiss(0.7, { f: 400, fTo: 1500, q: 1.4, a: 0.25, vol: 0.2 }); },
  fly() { tone(420, 0.45, { to: 980, a: 0.05, vol: 0.08 }); },
  land() { block(330, 0.28); },
  bowl() { block(520, 0.22); hiss(0.9, { f: 1500, fTo: 700, q: 5, a: 0.08, vol: 0.1 }); }
};
export function play(n, ...a) { try { if (on() && S[n]) S[n](...a); } catch (e) {} }
/* a marble on wood: call every frame with 0..1, 0 to stop */
export function rolling(v) {
  try { if (!ac) return; const lv = on() ? Math.max(0, Math.min(1, v || 0)) : 0;
    if (!roll) { if (!lv) return; const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9; const g = ac.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); roll = { f, g }; }
    roll.f.frequency.setTargetAtTime(240 + lv * 620, ac.currentTime, 0.05); roll.g.gain.setTargetAtTime(lv * 0.2, ac.currentTime, 0.05); } catch (e) {}
}
/* Old tunes that belong to everyone, as steps above C. The run plays one note after another as your marble rolls. */
export const TUNES = [
  ['Jingle Bells', [4, 4, 4, 4, 4, 4, 4, 7, 0, 2, 4, 5, 5, 5, 5, 5, 4, 4, 4, 4, 2, 2, 4, 2, 7, 4, 4, 4, 4, 4, 4, 4, 7, 0, 2, 4]],
  ['Twinkle Twinkle', [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0, 7, 7, 5, 5, 4, 4, 2, 7, 7, 5, 5, 4, 4, 2, 0, 0, 7, 7, 9, 9, 7]],
  ['Ode to Joy', [4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 4, 2, 2, 4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 2, 0, 0]],
  ['Frère Jacques', [0, 2, 4, 0, 0, 2, 4, 0, 4, 5, 7, 4, 5, 7, 7, 9, 7, 5, 4, 0, 7, 9, 7, 5, 4, 0, 0, -5, 0, 0, -5, 0]],
  ['Deck the Halls', [7, 5, 4, 2, 0, 2, 4, 0, 2, 4, 5, 2, 4, 2, 0, -1, 0, 7, 5, 4, 2, 0, 2, 4, 0, 2, 4, 5, 2, 4, 2, 0, -1, 0]],
  ['Mary Had a Little Lamb', [4, 2, 0, 2, 4, 4, 4, 2, 2, 2, 4, 7, 7, 4, 2, 0, 2, 4, 4, 4, 4, 2, 2, 4, 2, 0]],
  ['When the Saints', [0, 4, 5, 7, 0, 4, 5, 7, 0, 4, 5, 7, 4, 0, 4, 2, 4, 4, 2, 0, 0, 4, 7, 7, 7, 5, 4, 5, 7, 4, 0, 2, 0]],
  ['Row Your Boat', [0, 0, 0, 2, 4, 4, 2, 4, 5, 7, 12, 12, 12, 7, 7, 7, 4, 4, 4, 0, 0, 0, 7, 5, 4, 2, 0]]
];
export const tuneFor = n => TUNES[(n - 1) % TUNES.length];
