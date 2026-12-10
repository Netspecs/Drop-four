/* Netspecs Game Night — small sound effects, made in the browser (no audio files).
   SFX.play('name')  ·  SFX.rumble(seconds)  ·  SFX.roll(0..1)  ·  SFX.engine(speed, offRoad)  ·  one mute setting shared by every game.
   Phones only allow sound after the first tap, so the first touch anywhere switches it on. */
window.SFX = (function () {
  let ac = null, master = null, noiseBuf = null;
  let muted = false; try { muted = localStorage.getItem('gn-mute') === '1'; } catch (e) {}
  function ctx() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }
  ['pointerdown', 'keydown'].forEach(ev => addEventListener(ev, () => ctx(), { capture: true, passive: true }));

  function env(g, t, a, peak, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
  function tone(f, dur, o) {
    o = o || {}; const c = ctx(); if (!c || muted) return; const t = c.currentTime + (o.at || 0);
    const osc = c.createOscillator(), g = c.createGain(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    env(g, t, o.a || 0.005, o.vol || 0.2, dur); osc.connect(g).connect(master); osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(dur, o) {
    o = o || {}; const c = ctx(); if (!c || muted) return; const t = c.currentTime + (o.at || 0);
    const src = c.createBufferSource(); src.buffer = noiseBuf; const f = c.createBiquadFilter(); f.type = o.filter || 'lowpass';
    f.frequency.setValueAtTime(o.f || 1200, t); if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur); f.Q.value = o.q || 0.8;
    const g = c.createGain(); env(g, t, o.a || 0.004, o.vol || 0.3, dur);
    src.connect(f).connect(g).connect(master); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }
  const S = {
    click()  { tone(900, 0.04, { type: 'square', vol: 0.05 }); },
    drop()   { tone(140, 0.12, { to: 70, vol: 0.35 }); noise(0.06, { f: 2500, vol: 0.18 }); },          // disc clacks into the frame
    line()   { noise(0.12, { filter: 'bandpass', f: 3200, q: 2, vol: 0.25 }); },                         // pencil stroke
    box()    { tone(660, 0.1, { vol: 0.15 }); tone(990, 0.16, { at: 0.07, vol: 0.13 }); },              // claimed a box
    card()   { noise(0.07, { filter: 'highpass', f: 2500, vol: 0.28 }); tone(180, 0.05, { vol: 0.12 }); }, // card slapped down
    draw()   { noise(0.12, { filter: 'bandpass', f: 1800, fTo: 4000, vol: 0.18 }); },                   // card slides off the pile
    zap()    { tone(300, 0.25, { type: 'sawtooth', to: 1200, vol: 0.09 }); },                            // skip / reverse / +2
    ding()   { tone(1320, 0.4, { vol: 0.14 }); tone(1980, 0.5, { at: 0.04, vol: 0.06 }); },
    buzz()   { tone(110, 0.35, { type: 'square', vol: 0.12 }); },
    whoosh() { noise(0.7, { filter: 'bandpass', f: 400, fTo: 3000, q: 1.5, a: 0.2, vol: 0.35 }); },        // shell in flight
    splash() { noise(0.6, { f: 3000, fTo: 300, vol: 0.4 }); tone(400, 0.15, { to: 150, vol: 0.1 }); },
    boom()   { noise(0.9, { f: 900, fTo: 60, vol: 0.7 }); tone(90, 0.6, { to: 35, vol: 0.5 }); },
    tick()   { tone(1400, 0.025, { type: 'square', vol: 0.06 }); noise(0.03, { filter: 'highpass', f: 4000, vol: 0.12 }); },
    water()  { for (let i = 0; i < 4; i++) tone(300 + Math.random() * 400, 0.08, { at: i * 0.06, to: 600 + Math.random() * 500, vol: 0.06 }); },
    pins()   { for (let i = 0; i < 9; i++) { noise(0.12, { at: i * 0.025 + Math.random() * 0.03, filter: 'bandpass', f: 1500 + Math.random() * 2500, q: 3, vol: 0.35 }); } tone(220, 0.2, { vol: 0.15 }); },
    hit()    { tone(700 + Math.random() * 200, 0.05, { type: 'square', vol: 0.08 }); },
    beep()   { tone(660, 0.12, { vol: 0.12 }); },
    go()     { tone(990, 0.25, { vol: 0.14 }); },
    goal()   { tone(523, 0.18, { type: 'sawtooth', vol: 0.09 }); tone(659, 0.18, { at: 0.14, type: 'sawtooth', vol: 0.09 }); tone(784, 0.35, { at: 0.28, type: 'sawtooth', vol: 0.1 }); },
    win()    { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, { at: i * 0.11, type: 'triangle', vol: 0.18 })); },
    lose()   { [392, 330, 262].forEach((f, i) => tone(f, 0.3, { at: i * 0.16, type: 'triangle', vol: 0.15 })); },
    putt()   { tone(300, 0.06, { to: 180, vol: 0.3 }); noise(0.035, { filter: 'bandpass', f: 1800, q: 1.5, vol: 0.35 }); },          // putter taps the ball
    cup()    { [0, 0.09, 0.15, 0.2].forEach((t, i) => { tone(900 - i * 120, 0.05, { at: t, type: 'triangle', vol: 0.12 - i * 0.02 }); noise(0.03, { at: t, filter: 'highpass', f: 3000, vol: 0.12 }); }); tone(160, 0.12, { at: 0.26, vol: 0.2 }); }, // ball rattles into the cup
    clap()   { for (let i = 0; i < 14; i++) noise(0.05, { at: i * 0.07 + Math.random() * 0.05, filter: 'bandpass', f: 1200 + Math.random() * 1400, q: 1.2, vol: 0.12 + Math.random() * 0.1 }); }, // a little applause
    cheer()  { S.clap(); for (let i = 0; i < 26; i++) noise(0.05, { at: 0.2 + i * 0.045 + Math.random() * 0.04, filter: 'bandpass', f: 1000 + Math.random() * 1800, q: 1.2, vol: 0.1 + Math.random() * 0.12 });
               noise(1.6, { filter: 'bandpass', f: 700, fTo: 1100, q: 0.7, a: 0.25, vol: 0.18 }); [0, 0.25].forEach(at => tone(1500, 0.18, { at: 0.3 + at, to: 2100, vol: 0.05 })); }, // crowd cheer and whistles
    chalk()  { for (let i = 0; i < 3; i++) noise(0.11, { at: i * 0.09, filter: 'bandpass', f: 2600 + Math.random() * 1500, q: 3, a: 0.02, vol: 0.22 }); }, // chalk on the board
    thud()   { tone(95, 0.16, { to: 60, vol: 0.4 }); noise(0.08, { f: 700, vol: 0.25 }); },                                         // bean bag lands on wood
    plop()   { tone(220, 0.08, { to: 110, vol: 0.2 }); noise(0.07, { f: 500, vol: 0.18 }); },                                       // soft landing on grass
    tile()   { tone(1900 + Math.random() * 300, 0.03, { type: 'triangle', vol: 0.1 }); noise(0.04, { filter: 'highpass', f: 3500, vol: 0.2 }); }, // tile clicks down
    stack()  { S.tile(); tone(1400, 0.05, { at: 0.06, type: 'triangle', vol: 0.09 }); noise(0.04, { at: 0.06, filter: 'highpass', f: 3000, vol: 0.16 }); },
    shuffle(){ for (let i = 0; i < 6; i++) noise(0.04, { at: i * 0.05, filter: 'highpass', f: 3000 + Math.random() * 2000, vol: 0.12 }); },
    word()   { [659, 784, 988].forEach((f, i) => tone(f, 0.18, { at: i * 0.07, type: 'triangle', vol: 0.13 })); }
  };
  /* bowling ball rolling down the lane */
  function rumble(sec) { const c = ctx(); if (!c || muted) return; noise(sec, { f: 180, a: 0.15, vol: 0.5 }); tone(55, sec, { a: 0.15, vol: 0.12 }); }

  /* a ball rolling on turf: call SFX.roll(0..1) every frame while it moves, SFX.roll(0) to stop */
  let rollSrc = null, rollGain = null, rollF = null;
  function roll(level) {
    const c = ctx(); if (!c) return; level = muted ? 0 : Math.max(0, Math.min(1, level || 0));
    if (!rollSrc) { if (!level) return; rollSrc = c.createBufferSource(); rollSrc.buffer = noiseBuf; rollSrc.loop = true;
      rollF = c.createBiquadFilter(); rollF.type = 'lowpass'; rollF.Q.value = 0.6; rollGain = c.createGain(); rollGain.gain.value = 0;
      rollSrc.connect(rollF).connect(rollGain).connect(master); rollSrc.start(); }
    rollF.frequency.setTargetAtTime(250 + level * 700, c.currentTime, 0.05); rollGain.gain.setTargetAtTime(level * 0.35, c.currentTime, 0.06);
  }

  /* race car engine: call SFX.engine(speed 0..1, offRoad 0..1) every frame while driving, SFX.engine(-1) to stop */
  let eng = null;
  function engine(level, rough) {
    const c = ctx(); if (!c) return;
    if (level < 0 || muted) { if (eng) { const e = eng; eng = null; e.g.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => { try { e.o1.stop(); e.o2.stop(); e.n.stop(); } catch (x) {} }, 400); } return; }
    if (!eng) {
      const o1 = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
      o1.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.Q.value = 2; g.gain.value = 0;
      const n = c.createBufferSource(); n.buffer = noiseBuf; n.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; const ng = c.createGain(); ng.gain.value = 0;
      o1.connect(f); o2.connect(f); f.connect(g).connect(master); n.connect(nf).connect(ng).connect(master);
      o1.start(); o2.start(); n.start(); eng = { o1, o2, f, g, n, ng };
    }
    const t = c.currentTime, L = Math.max(0, Math.min(1, level || 0)), rpm = 55 + L * 150 + Math.sin(t * 7) * 2;
    eng.o1.frequency.setTargetAtTime(rpm, t, 0.05); eng.o2.frequency.setTargetAtTime(rpm * 0.5, t, 0.05);
    eng.f.frequency.setTargetAtTime(350 + L * 1500, t, 0.05); eng.g.gain.setTargetAtTime(0.05 + L * 0.07, t, 0.05);
    eng.ng.gain.setTargetAtTime(Math.max(0, Math.min(1, rough || 0)) * L * 0.25, t, 0.05);
  }
  S.skid = () => noise(0.35, { filter: 'bandpass', f: 2600, q: 6, a: 0.03, vol: 0.18 });
  S.lap = () => { tone(880, 0.12, { type: 'triangle', vol: 0.15 }); tone(1320, 0.25, { at: 0.1, type: 'triangle', vol: 0.15 }); };

  function setMuted(m) { muted = m; try { localStorage.setItem('gn-mute', m ? '1' : '0'); } catch (e) {} if (master) master.gain.value = m ? 0 : 0.8; if (m) engine(-1); paint(); }
  let btn = null;
  function paint() { if (!btn) return; btn.textContent = muted ? '🔇' : '🔊'; btn.setAttribute('aria-label', muted ? 'Sound off — tap to turn on' : 'Sound on — tap to mute'); }
  /* a small round sound toggle; pos is CSS like {left:'10px', bottom:'10px'} */
  function button(pos) {
    if (btn) return btn; btn = document.createElement('button');
    Object.assign(btn.style, { position: 'fixed', zIndex: 20, width: '40px', height: '40px', borderRadius: '50%', border: '1px solid rgba(255,255,255,.25)',
      background: 'rgba(0,0,0,.45)', color: '#fff', fontSize: '18px', lineHeight: '1', cursor: 'pointer', padding: '0', backdropFilter: 'blur(6px)' }, pos || { left: '10px', bottom: 'calc(env(safe-area-inset-bottom) + 10px)' });
    btn.addEventListener('click', () => { setMuted(!muted); if (!muted) { ctx(); S.click(); } });
    document.body.appendChild(btn); paint(); return btn;
  }
  return { play(name) { try { if (S[name]) S[name](); } catch (e) {} }, roll(l) { try { roll(l); } catch (e) {} }, engine(l, r) { try { engine(l, r); } catch (e) {} }, rumble, button, setMuted, get muted() { return muted; } };
})();
