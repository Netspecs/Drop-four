/* Haunted House sounds, made in the browser like shared/sfx.js, but placed left or right of you
   so you can hear which way to turn. Follows the site's one mute button (SFX.muted). */
let ac = null, out = null, buf = null, wind = null;
function ctx() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  out = ac.createGain(); out.gain.value = 0.8; out.connect(ac.destination);
  buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => ctx(), { capture: true, passive: true }));
const on = () => ac && ac.state === 'running' && !(window.SFX && SFX.muted);
function panned(pan) { if (!ac.createStereoPanner) return out; const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); p.connect(out); return p; }
function tone(f, dur, o = {}) {
  const t = ac.currentTime + (o.at || 0), s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'sine';
  s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + dur * (o.bend || 1)); if (o.back) s.frequency.exponentialRampToValueAtTime(o.back, t + dur);
  if (o.wob) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = o.wob; lg.gain.value = f * 0.035; l.connect(lg).connect(s.frequency); l.start(t); l.stop(t + dur); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(g).connect(o.dest || out); s.start(t); s.stop(t + dur + 0.05);
}
function hiss(dur, o = {}) {
  const t = ac.currentTime + (o.at || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = o.filter || 'bandpass'; f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.f || 900, t); if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.15, t + (o.a || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(o.dest || out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const S = {
  woo(p) { const d = panned(p); tone(310, 1.3, { to: 440, bend: 0.4, back: 280, a: 0.25, wob: 5.5, vol: 0.1, dest: d }); },
  zip(p) { const d = panned(p); tone(620, 0.5, { to: 980, a: 0.05, wob: 11, vol: 0.08, dest: d }); },
  sneak(p) { const d = panned(p); hiss(0.9, { f: 1900, fTo: 1100, q: 4, a: 0.3, vol: 0.14, dest: d }); },
  big(p) { const d = panned(p); tone(120, 2, { to: 170, bend: 0.4, back: 100, a: 0.4, wob: 4, vol: 0.22, type: 'triangle', dest: d }); },
  spark(p) { const d = panned(p); [1320, 1760, 2090].forEach((f, i) => tone(f, 0.35, { at: i * 0.1, vol: 0.05, dest: d })); },
  near(p) { const d = panned(p); tone(230, 0.35, { to: 300, a: 0.06, wob: 9, vol: 0.09, dest: d }); },
  poof(p) { const d = panned(p); tone(520, 0.35, { to: 1500, vol: 0.09, wob: 14, dest: d }); hiss(0.35, { f: 2600, fTo: 600, vol: 0.13, dest: d }); },
  boo(p) { const d = panned(p); tone(330, 0.55, { to: 170, a: 0.04, wob: 7, vol: 0.18, type: 'triangle', dest: d }); hiss(0.5, { f: 900, fTo: 300, vol: 0.2, dest: d }); },
  light() { hiss(0.25, { f: 3000, fTo: 900, vol: 0.12 }); [880, 1320].forEach((f, i) => tone(f, 0.5, { at: 0.1 + i * 0.1, vol: 0.08 })); },
  bell(n) { for (let i = 0; i < n; i++) { tone(392, 1.6, { at: i * 0.75, vol: 0.12 }); tone(784, 0.9, { at: i * 0.75, vol: 0.05 }); tone(1053, 0.5, { at: i * 0.75, vol: 0.03 }); } },
  rooster() { [[520, 0.16, 0], [660, 0.16, 0.2], [820, 0.5, 0.42], [620, 0.4, 0.95]].forEach(([f, d, at]) => tone(f, d, { at, type: 'sawtooth', to: f * 1.12, wob: 18, vol: 0.05, a: 0.03 })); }
};
export function play(n, arg) { try { if (on() && S[n]) S[n](arg); } catch (e) {} }
/* A soft wind behind everything while a night is running. */
export function ambience(run) {
  try {
    if (!ac) return; const want = run && !(window.SFX && SFX.muted);
    if (want && !wind) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); s.buffer = buf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 320; f.Q.value = 2.5; l.frequency.value = 0.11; lg.gain.value = 140; l.connect(lg).connect(f.frequency); g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); l.start(); wind = g; }
    if (wind) wind.gain.setTargetAtTime(want ? 0.09 : 0, ac.currentTime, 0.6);
  } catch (e) {}
}
